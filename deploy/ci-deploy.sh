#!/bin/bash
# Runs on the Lightsail box, called by .github/workflows/deploy.yml.
# Leaves .env.local, data/ and Caddy (shared with serpal.xyz) untouched.
set -euo pipefail

APP=/opt/forextradingconsultants
TAR=/tmp/ftc-ci.tgz

cd "$APP"
[[ -f .env.local ]] || { echo "No .env.local: run the first deploy from the PC" >&2; exit 1; }

# Drop old source so files deleted in git do not linger.
rm -rf src
tar -xzf "$TAR"
rm -f "$TAR"

npm ci
NODE_OPTIONS=--max-old-space-size=1536 npm run build
npm prune --omit=dev
pm2 restart forextradingconsultants --update-env

for i in $(seq 1 12); do
  sleep 5
  if curl -fsS -o /dev/null --max-time 8 http://127.0.0.1:3000/; then
    echo "Deploy OK"
    exit 0
  fi
done
echo "Site did not answer after restart" >&2
pm2 logs forextradingconsultants --lines 40 --nostream || true
exit 1

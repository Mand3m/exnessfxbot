#!/bin/bash
# Runs on the Lightsail box, called by .github/workflows/deploy.yml.
# Leaves .env.local, data/ and Caddy (shared with serpal.xyz) untouched.
set -euo pipefail

APP=/opt/forextradingconsultants
TAR=/tmp/ftc-ci.tgz

cd "$APP"
[[ -f .env.local ]] || { echo "No .env.local: run the first deploy from the PC" >&2; exit 1; }

# Replace the old source and build with the ones made on GitHub.
rm -rf src .next
tar -xzf "$TAR"
rm -f "$TAR"
tar -xzf /tmp/ftc-next.tgz
rm -f /tmp/ftc-next.tgz

npm ci --omit=dev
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

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Generic callback / webhook receiver: https://forextradingconsultants.com/api/callback
// It only verifies and RECORDS incoming events (data/callbacks.jsonl). It does not
// confirm payments, grant premium or change anything else.
//
// Set CALLBACK_SECRET in the server's .env. Sender must provide it as either:
//   - header  x-callback-secret: <secret>
//   - header  x-signature: <hex HMAC-SHA256 of the raw body, keyed with the secret>
// Adjust the header names to whatever the sending service documents.

const DATA_DIR = process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "data");
const LOG_PATH = path.join(DATA_DIR, "callbacks.jsonl");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function verified(req: Request, raw: string): boolean {
  const secret = process.env.CALLBACK_SECRET;
  if (!secret) return false; // refuse everything until a secret is configured
  const plain = req.headers.get("x-callback-secret");
  if (plain && safeEqual(plain, secret)) return true;
  const sig = req.headers.get("x-signature");
  if (sig) {
    const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    return safeEqual(sig.replace(/^sha256=/, ""), expected);
  }
  return false;
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 100_000) return NextResponse.json({ error: "Too large." }, { status: 413 });
  if (!verified(req, raw)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(LOG_PATH, JSON.stringify({ at: new Date().toISOString(), body: raw }) + "\n");
  } catch {
    return NextResponse.json({ error: "Could not store event." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// Some services ping the URL with GET to check it is reachable.
export async function GET() {
  return NextResponse.json({ ok: true });
}

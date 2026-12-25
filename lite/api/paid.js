import { config, verifyLink, hmac } from '../lib/common.js';

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 5000) throw new Error('too large'); }
  return JSON.parse(raw);
}

export default async function handler(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
  if (req.method !== 'POST') return send(405, { error: 'POST only' });
  const c = config();
  if (!c) return send(503, { error: 'not configured' });
  let d = null;
  try { d = verifyLink(c, await readJson(req)); } catch {}
  if (!d) return send(400, { error: 'invalid or expired link' });

  // A claim only. The admin must check the bank before confirming.
  const body = JSON.stringify({ event: 'PAYMENT_CLAIMED', orderId: d.order, amountPaise: Number(d.amt), sentAt: Date.now() });
  try {
    const r = await fetch(c.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Gateway-Signature': `sha256=${hmac(c.webhookSecret, body)}` },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error(`status ${r.status}`);
  } catch (e) {
    console.error('webhook failed', d.order, e.message);
    return send(502, { error: 'could not reach booking system' });
  }
  send(200, { status: 'PENDING_VERIFICATION' });
}

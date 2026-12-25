import crypto from 'node:crypto';

export const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

export function config() {
  const c = {
    upiId: process.env.MERCHANT_UPI_ID,
    payee: process.env.PAYEE_NAME || 'Ayurveez',
    linkSecret: process.env.LINK_SECRET,
    webhookSecret: process.env.WEBHOOK_SECRET,
    webhookUrl: process.env.APP_WEBHOOK_URL,
    returnUrl: process.env.RETURN_URL || ''
  };
  const ok = c.upiId && c.linkSecret?.length >= 32 && c.webhookSecret?.length >= 32 && c.webhookUrl;
  return ok ? c : null;
}

// The link is signed by the main website, so a patient cannot change the amount or booking.
export function verifyLink(c, p) {
  const order = String(p.order || ''), amt = String(p.amt || ''), exp = String(p.exp || ''), sig = String(p.sig || '');
  if (!/^[A-Za-z0-9-]{4,35}$/.test(order) || !/^[1-9]\d{2,7}$/.test(amt) || !/^\d{10}$/.test(exp)) return null;
  const want = hmac(c.linkSecret, `${order}.${amt}.${exp}`);
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  return { order, amt, exp, sig, rupees: (Number(amt) / 100).toFixed(2) };
}

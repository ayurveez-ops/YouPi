import qrcode from '../lib/qr-lib.js';
import { config, verifyLink } from '../lib/common.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

function page(body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Ayurveez Payment</title>
<style>body{margin:0;background:#faf6ea;color:#1d3b2a;font:16px system-ui,sans-serif}
main{max-width:380px;margin:auto;padding:20px;text-align:center}h1{font-size:2rem;margin:8px}
a.b,button{display:block;width:100%;box-sizing:border-box;margin:10px 0;padding:14px;border:0;border-radius:10px;background:#1f5c3a;color:#fff;font-size:1rem;text-decoration:none}
button.s{background:#e9dfc0;color:#1d3b2a}svg{width:240px;height:240px}</style></head><body><main>${body}</main></body></html>`;
}

export default function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const send = (code, body) => { res.statusCode = code; res.end(page(body)); };

  const c = config();
  if (!c) return send(503, '<p>Payment is not set up yet.</p>');
  const q = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const d = verifyLink(c, q);
  if (!d) return send(400, '<p>This payment link is invalid or has expired. Please book again.</p>');

  // Keep "@" readable: some UPI apps reject an encoded payee address.
  const query = `pa=${encodeURIComponent(c.upiId).replace('%40', '@')}&pn=${encodeURIComponent(c.payee)}&am=${d.rupees}&cu=INR&tn=${encodeURIComponent(d.order)}`;
  const qr = qrcode(0, 'M');
  qr.addData(`upi://pay?${query}`);
  qr.make();
  const data = JSON.stringify({ query, order: d.order, amt: d.amt, exp: d.exp, sig: d.sig, back: c.returnUrl, copy: `${c.upiId}` }).replace(/</g, '\\u003c');

  send(200, `<p>${esc(c.payee)} · Booking ${esc(d.order)}</p><h1>₹${d.rupees}</h1>
<p>Pay this exact amount.</p>
<div id="apps" hidden></div>
<div id="qr">${qr.createSvgTag({ scalable: true })}<p>Scan with any UPI app</p></div>
<button class="s" id="show" hidden>Show QR</button>
<button class="s" id="copy">Copy UPI ID</button>
<button id="paid">I have paid</button>
<p id="msg" role="status"></p>
<script>
const D=${data}, $=(i)=>document.getElementById(i);
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(ios||/Android/.test(navigator.userAgent)){
  [['Google Pay',ios?'gpay://upi/pay?':'tez://upi/pay?'],['PhonePe','phonepe://pay?'],['Paytm','paytmmp://pay?'],['Other UPI app','upi://pay?']]
    .forEach(([n,p])=>{const a=document.createElement('a');a.className='b';a.textContent=n;a.href=p+D.query;$('apps').append(a)});
  $('apps').hidden=false;$('qr').hidden=true;$('show').hidden=false;
}
$('show').onclick=()=>{$('qr').hidden=!$('qr').hidden};
$('copy').onclick=()=>navigator.clipboard.writeText(D.copy).then(()=>{$('msg').textContent='UPI ID copied'},()=>{$('msg').textContent=D.copy});
$('paid').onclick=async()=>{
  $('paid').disabled=true;$('msg').textContent='Please wait...';
  try{
    const r=await fetch('/paid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(D)});
    if(!r.ok)throw 0;
    $('msg').textContent='We are verifying your payment. This generally takes 3-4 hours. Your booking ID and meeting link will be sent to your email and WhatsApp.';
    $('paid').hidden=true;
    if(D.back)setTimeout(()=>location.assign(D.back),6000);
  }catch(e){$('paid').disabled=false;$('msg').textContent='Could not submit. Do not pay again. Please tap "I have paid" once more.'}
};
</script>`);
}

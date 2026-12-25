# YouPI Lite (Vercel)
UPI app buttons + QR, no database, no login, no UTR. Payment is only a claim until the admin checks the bank.

Vercel: import this repo, set **Root Directory** to `lite`.

Environment variables: `MERCHANT_UPI_ID`, `PAYEE_NAME`, `LINK_SECRET` (32+ chars), `WEBHOOK_SECRET` (32+ chars),
`APP_WEBHOOK_URL`, `RETURN_URL` (optional).

Main site link (server side): `/pay?order=ID&amt=PAISE&exp=UNIX_SECONDS&sig=HEX`
where `sig = HMAC-SHA256(LINK_SECRET, "ID.PAISE.UNIX_SECONDS")`.

Webhook: `{event:"PAYMENT_CLAIMED",orderId,amountPaise,sentAt}` with `X-Gateway-Signature: sha256=HMAC(WEBHOOK_SECRET, rawBody)`.
The same order can arrive more than once; handle it once.

# Custom payment adapters

NapThe does not lock a server owner to a specific card gateway. Each self-hosted
backend can load one trusted adapter module written for the provider the owner
chooses.

## Adapter contract

A module must export a default object with:

- `id`: lowercase provider identifier, 2-40 characters.
- `createPayment({ transactionId, playerName, nominalAmount, currency, returnUrl })`
  returns `{ checkoutUrl, providerReference? }`. Checkout URL must use HTTPS.
- `verifyWebhook({ rawBody, headers, query })` returns `true` only after
  cryptographically verifying the provider's documented signature.
- `parseWebhook({ rawBody, headers, query })` maps the verified event to
  `{ transactionId, providerTransactionId, status, creditedAmount }`.

Copy `example.adapter.js` and implement it against the provider's official
API and webhook documentation. Configure the backend environment variable:

```env
PAYMENT_ADAPTER_MODULE=./providers/my-provider.adapter.js
POINTS_PER_VND=0.01
MAX_TOPUP_AMOUNT=5000000
PAYMENT_RETURN_URL=https://your-domain.example/payment/return
```

Restart the backend after changing the adapter. If no adapter is configured,
the website reports payments as unavailable and the top-up endpoint returns 503.

## Security and compatibility

- Adapter code runs with the backend's privileges. Install only code you trust.
- Never put provider secrets in the website, plugin config, or Git.
- Verify signatures over the exact raw body. Follow provider timestamp/replay
  rules and compare the event's NapThe transaction ID with the pending row.
- Use unique provider transaction IDs and idempotent event handling.
- Do not mark a payment confirmed based only on a browser redirect or a client
  request. Only a verified provider webhook can confirm it.
- A provider without an API and verifiable server-to-server callback cannot be
  safely integrated automatically. It needs a separately reviewed adapter or
  must remain unsupported.
- The example adapter is a template, not a working payment integration.

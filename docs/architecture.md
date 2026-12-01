# Architecture

WorkBit is a monorepo with a Next.js browser client and a versioned FastAPI service. Browser authentication uses a signed HTTP-only cookie; no browser token storage is required. PostgreSQL owns durable state, Redis is reserved for rate limiting, caching, and worker coordination, and workers must not mutate balances without transactional ledger logic.

External display ads, affiliate catalogs, offerwalls, and provider callbacks have been removed from the application. The legacy `offer_networks`, `ad_networks`, offer, conversion, and reward-decision tables remain in the database model for historical records; no destructive database migration is part of this removal. The application no longer seeds provider registries or demo offers, serves provider offer routes, or accepts provider callbacks.

Manual withdrawals are available only when the encryption key is configured: requests reserve funds through the wallet ledger, and authorized reviewers approve or reject them with audit records. After the reviewer has sent the payout, approval marks the request paid and updates lifetime withdrawals; rejection releases the reserved funds. Historical processing requests can still be completed with a payment transaction ID. Referral rewards credit the inviter 20% of a referred user's first package and 5% of each later package only after admin approval; commissions are recorded in the wallet ledger.

Historical reward decisions and wallet transactions remain available for account history and support. This removal does not delete or rewrite wallet data.

Support tickets and their message history are user-scoped; the admin queue requires the dedicated `support.manage` permission. Public trust metrics contain aggregate payout totals only and omit recipients and payment references.

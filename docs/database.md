# Database foundation

Initial tables: `users`, `profiles`, `roles`, `permissions`, `user_roles`, `role_permissions`, `wallets`, `wallet_transactions`, `auth_tokens`, and `admin_logs`.

Each user has exactly one wallet. Monetary values use `NUMERIC(18,8)` and Python `Decimal`; no floating point columns are used. Wallet transactions and historical reward records are retained for account history, reconciliation, and audit.

Legacy `offer_networks`, `ad_networks`, offer, conversion, and reward-decision tables may still exist in databases created by earlier releases. The application no longer seeds or uses provider integrations. This removal intentionally does not drop historical tables or delete existing financial records.

# WorkBit

WorkBit is an account and wallet management platform with package payments, referral tracking, support, and manually reviewed withdrawals.

## Current features

- Next.js user and admin interfaces with FastAPI APIs, cookie sessions, and role-based access.
- PostgreSQL persistence managed with SQLAlchemy and Alembic.
- Account verification, password recovery, profile management, and fraud review.
- Package catalog and manually reviewed bKash/Nagad payments.
- Wallet history, referral records, account activity, and encrypted payout destinations.
- Withdrawal requests with email verification and manual admin review.
- Admin-managed dashboard announcements and support tickets.

External display advertising, affiliate-store catalogs, offerwalls, and provider callbacks have been removed. No new provider-based rewards can be created through those integrations. Existing wallet transactions and reward history are retained; this change does not delete or rewrite financial records.

## Run locally

1. Create a Python virtual environment and install backend dependencies:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   Set-Location backend
   python -m pip install -r requirements.txt
   ```

2. Copy the root `.env.example` to `.env`. Configure `DATABASE_URL`, application secrets, and any email, Cloudinary, or withdrawal settings needed for local testing.
3. From `backend/`, migrate and seed the database, then start the API:

   ```powershell
   python -m alembic upgrade head
   python -m app.services.seed
   python -m uvicorn app.main:app --reload
   ```

4. In `frontend/`, set `NEXT_PUBLIC_API_URL=http://localhost:8000`, install dependencies, and start Next.js:

   ```powershell
   npm install
   npm run dev
   ```

Development seed accounts are documented in the seed module and must never be used in production.

## Deployment

The frontend and backend can be deployed separately. Set `FRONTEND_ORIGIN` and `NEXT_PUBLIC_API_URL` to the corresponding production origins, configure database and application secrets only in the backend environment, and run Alembic migrations against the intended database before routing traffic. The frontend no longer needs ad-network or offer-provider build variables.

Docker Compose is available for containerized development. Redis is optional for the current API.

## Documentation

- [API](./docs/api.md)
- [Authentication](./docs/authentication.md)
- [Architecture](./docs/architecture.md)
- [Database](./docs/database.md)
- [Fraud prevention audit](./docs/fraud-prevention-audit.md)

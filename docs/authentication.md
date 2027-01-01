# Authentication

Registration validates terms acceptance, email uniqueness, and optional referral-code existence. The account password is chosen after the email verification code is entered, so an unverified registration cannot preselect credentials for the email owner. New referral codes are sequential (`WB01`, `WB02`, and so on), skipping existing codes. Existing codes remain valid after the short-code migration, so links already shared by users continue to work. Passwords are Argon2 hashes. Successful login sends a signed, HTTP-only, SameSite=Lax cookie. Logout removes that cookie.

Email verification codes and password-reset values are stored as hashes with expiration and attempt/single-use limits. Expired pending registrations are removed before a verification code can be resent. The mock email provider never logs raw codes or tokens. Password-reset responses do not reveal account existence.

Privileged endpoints use permission dependencies, not a broad implicit admin bypass.

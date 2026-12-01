"""Development seed. Never run these credentials in a production environment."""
from sqlalchemy import select
from app.database.session import SessionLocal
from decimal import Decimal
from app.core.config import settings
from app.models import PayoutSettings, Permission, RankTier, Role, User, Wallet
from app.services.packages import seed_earning_packages
from app.security.passwords import hash_password
PERMISSIONS = ["users.view", "users.edit", "users.suspend", "wallets.view", "withdrawals.view", "withdrawals.review", "support.manage", "settings.manage", "marketplace.manage", "admins.manage"]
RANK_TIERS = (
    ("Starter", Decimal("0"), 0),
    ("Bronze", Decimal("50"), 1),
    ("Silver", Decimal("200"), 2),
    ("Gold", Decimal("500"), 3),
)
def seed() -> None:
    db = SessionLocal()
    try:
        permissions = {}
        for name in PERMISSIONS:
            item = db.scalar(select(Permission).where(Permission.name == name)) or Permission(name=name)
            db.add(item); permissions[name] = item
        roles = {}
        for name in ("USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"):
            item = db.scalar(select(Role).where(Role.name == name)) or Role(name=name, description=f"{name.title()} role")
            db.add(item); roles[name] = item
        db.flush(); roles["ADMIN"].permissions = list(permissions.values()); roles["SUPER_ADMIN"].permissions = list(permissions.values())
        seed_earning_packages(db)
        if db.get(PayoutSettings, "default") is None:
            db.add(
                PayoutSettings(
                    id="default",
                    minimum_withdrawal_usd=settings.withdrawal_minimum_amount,
                )
            )
        if not db.scalar(select(RankTier.id).limit(1)):
            db.add_all(
                RankTier(name=name, threshold=threshold, sort_order=sort_order)
                for name, threshold, sort_order in RANK_TIERS
            )
        for email, role in (("workbit-admin@example.com", roles["ADMIN"]), ("workbit-user@example.com", roles["USER"])):
            if not db.scalar(select(User).where(User.email == email)):
                user = User(email=email, password_hash=hash_password("WorkBitDev123!"), full_name="Development " + role.name.title(), country="US", referral_code=("WBADMIN01" if role.name == "ADMIN" else "WBUSER001"), status="ACTIVE", email_verified=True)
                user.roles.append(role); user.wallet = Wallet(); db.add(user)
        db.commit()
    finally: db.close()
if __name__ == "__main__": seed()

from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
from uuid import uuid4
from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Index, Integer, Numeric, String, Table, Column, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import event
from app.database.base import Base

def now() -> datetime: return datetime.now(timezone.utc)
def uuid() -> str: return str(uuid4())

class UserStatus(str, Enum):
    ACTIVE = "ACTIVE"
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    SUSPENDED = "SUSPENDED"
    BANNED = "BANNED"
    PENDING_REVIEW = "PENDING_REVIEW"

user_roles = Table("user_roles", Base.metadata,
    Column("user_id", String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)
role_permissions = Table("role_permissions", Base.metadata,
    Column("role_id", String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", String(36), ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)

class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(120))
    country: Mapped[str] = mapped_column(String(2))
    phone_number: Mapped[str | None] = mapped_column(String(16), nullable=True)
    referral_code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    legacy_referral_code: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, nullable=True)
    referred_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default=UserStatus.PENDING_VERIFICATION.value)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    terms_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    terms_version: Mapped[str | None] = mapped_column(String(32), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    profile: Mapped[Profile] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    wallet: Mapped[Wallet] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    roles: Mapped[list[Role]] = relationship(secondary=user_roles, back_populates="users")


class PendingRegistration(Base):
    __tablename__ = "pending_registrations"
    __table_args__ = (
        Index("ix_pending_registrations_expires_at", "expires_at"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    full_name: Mapped[str] = mapped_column(String(120))
    country: Mapped[str] = mapped_column(String(2))
    phone_number: Mapped[str | None] = mapped_column(String(16), nullable=True)
    referral_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    terms_accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    terms_version: Mapped[str] = mapped_column(String(32))
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempt_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    avatar_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    timezone: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship(back_populates="profile")


class DashboardBanner(Base):
    __tablename__ = "dashboard_banners"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    title: Mapped[str] = mapped_column(String(120))
    content: Mapped[str] = mapped_column(String(500), default="")
    image_url: Mapped[str] = mapped_column(String(1024))
    link_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    sort_order: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class TutorialVideo(Base):
    __tablename__ = "tutorial_videos"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(500), default="")
    video_url: Mapped[str] = mapped_column(String(1024))
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class SiteContent(Base):
    __tablename__ = "site_content"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default="default")
    content: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class Role(Base):
    __tablename__ = "roles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(32), unique=True)
    description: Mapped[str] = mapped_column(String(255), default="")
    users: Mapped[list[User]] = relationship(secondary=user_roles, back_populates="roles")
    permissions: Mapped[list[Permission]] = relationship(secondary=role_permissions, back_populates="roles")

class Permission(Base):
    __tablename__ = "permissions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(64), unique=True)
    roles: Mapped[list[Role]] = relationship(secondary=role_permissions, back_populates="permissions")


class RankTier(Base):
    __tablename__ = "rank_tiers"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(32), unique=True)
    threshold: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    sort_order: Mapped[int] = mapped_column(Integer, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class Wallet(Base):
    __tablename__ = "wallets"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    available_balance: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    deposit_balance: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    pending_balance: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    lifetime_earned: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    lifetime_withdrawn: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship(back_populates="wallet")
    transactions: Mapped[list[WalletTransaction]] = relationship(back_populates="wallet")

    @property
    def available_balance_projection(self) -> Decimal:
        return self.available_balance

    @property
    def pending_balance_projection(self) -> Decimal:
        return self.pending_balance

    @property
    def lifetime_earned_projection(self) -> Decimal:
        return self.lifetime_earned

    @property
    def lifetime_withdrawn_projection(self) -> Decimal:
        return self.lifetime_withdrawn

class WalletTransaction(Base):
    __tablename__ = "wallet_transactions"
    __table_args__ = (
        UniqueConstraint("reference_type", "reference_id", "type", name="uq_wallet_tx_reference_type"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    wallet_id: Mapped[str] = mapped_column(String(36), ForeignKey("wallets.id"))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"))
    type: Mapped[str] = mapped_column(String(64))
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    status: Mapped[str] = mapped_column(String(32))
    reference_type: Mapped[str | None] = mapped_column(String(64))
    reference_id: Mapped[str | None] = mapped_column(String(64))
    description: Mapped[str] = mapped_column(String(255), default="")
    metadata_json: Mapped[str] = mapped_column(Text, default="{}")
    balance_before: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    balance_after: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    wallet: Mapped[Wallet] = relationship(back_populates="transactions")
    user: Mapped[User] = relationship()

    @property
    def balance_state(self) -> str:
        return self.status


class WithdrawalRequest(Base):
    __tablename__ = "withdrawal_requests"
    __table_args__ = (
        UniqueConstraint(
            "method",
            "payment_transaction_id",
            name="uq_withdrawal_method_payment_transaction",
        ),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    payout_amount: Mapped[Decimal | None] = mapped_column(Numeric(18, 8), nullable=True)
    payout_currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    exchange_rate: Mapped[Decimal | None] = mapped_column(Numeric(18, 8), nullable=True)
    method: Mapped[str] = mapped_column(String(32), default="MANUAL")
    destination_ciphertext: Mapped[str] = mapped_column(Text)
    destination_hint: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(32), default="PENDING", index=True)
    payment_transaction_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    admin_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship(foreign_keys=[user_id])
    reviewer: Mapped[User | None] = relationship(foreign_keys=[reviewed_by])


class UserPayoutAccount(Base):
    __tablename__ = "user_payout_accounts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    method: Mapped[str] = mapped_column(String(16))
    destination_ciphertext: Mapped[str] = mapped_column(Text)
    destination_hint: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship()


class PayoutSettings(Base):
    __tablename__ = "payout_settings"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default="default")
    usd_bdt_rate: Mapped[Decimal | None] = mapped_column(Numeric(18, 8), nullable=True)
    minimum_withdrawal_usd: Mapped[Decimal] = mapped_column(
        Numeric(18, 8),
        default=Decimal("5.00"),
        server_default="5.00",
    )
    updated_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class EarningPackage(Base):
    __tablename__ = "earning_packages"
    code: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text, default="")
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    duration_days: Mapped[int] = mapped_column(Integer)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class PackagePurchase(Base):
    __tablename__ = "package_purchases"
    __table_args__ = (
        UniqueConstraint("payment_method", "payment_reference", name="uq_package_payment_reference"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    package_code: Mapped[str] = mapped_column(String(32))
    package_name: Mapped[str] = mapped_column(String(80))
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    duration_days: Mapped[int] = mapped_column(Integer, default=30)
    deposit_amount: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    earning_amount: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    payment_amount_bdt: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    usd_bdt_rate: Mapped[Decimal | None] = mapped_column(Numeric(18, 8), nullable=True)
    payment_method: Mapped[str] = mapped_column(String(16))
    payment_reference: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(32), default="PENDING", index=True)
    admin_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship(foreign_keys=[user_id])
    reviewer: Mapped[User | None] = relationship(foreign_keys=[reviewed_by])


class DepositRequest(Base):
    __tablename__ = "deposit_requests"
    __table_args__ = (
        UniqueConstraint("payment_method", "payment_reference", name="uq_deposit_payment_reference"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    amount_bdt: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    exchange_rate: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    payment_method: Mapped[str] = mapped_column(String(16))
    payment_reference: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(32), default="PENDING", index=True)
    admin_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship(foreign_keys=[user_id])
    reviewer: Mapped[User | None] = relationship(foreign_keys=[reviewed_by])


class MarketplaceCategory(Base):
    __tablename__ = "marketplace_categories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    slug: Mapped[str] = mapped_column(String(96), unique=True, index=True)
    description: Mapped[str] = mapped_column(String(500), default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    products: Mapped[list[MarketplaceProduct]] = relationship(back_populates="category")


class MarketplaceProduct(Base):
    __tablename__ = "marketplace_products"
    __table_args__ = (
        UniqueConstraint("category_id", "sku", name="uq_marketplace_product_category_sku"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    category_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("marketplace_categories.id", ondelete="RESTRICT"), index=True
    )
    sku: Mapped[str] = mapped_column(String(64), index=True)
    name: Mapped[str] = mapped_column(String(160))
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    image_url_2: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    image_url_3: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    video_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    price: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    currency: Mapped[str] = mapped_column(String(3), default="BDT")
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    category: Mapped[MarketplaceCategory] = relationship(back_populates="products")


class MarketplaceCart(Base):
    __tablename__ = "marketplace_carts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship()
    items: Mapped[list[MarketplaceCartItem]] = relationship(
        back_populates="cart", cascade="all, delete-orphan"
    )


class MarketplaceCartItem(Base):
    __tablename__ = "marketplace_cart_items"
    __table_args__ = (UniqueConstraint("cart_id", "product_id", name="uq_marketplace_cart_product"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    cart_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("marketplace_carts.id", ondelete="CASCADE"), index=True
    )
    product_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("marketplace_products.id", ondelete="RESTRICT"), index=True
    )
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    cart: Mapped[MarketplaceCart] = relationship(back_populates="items")
    product: Mapped[MarketplaceProduct] = relationship()


class MarketplaceOrder(Base):
    __tablename__ = "marketplace_orders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    affiliate_referrer_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    affiliate_rate: Mapped[Decimal] = mapped_column(Numeric(5, 4), default=Decimal("0.0500"))
    affiliate_commission_bdt: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    affiliate_reward_amount: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0"))
    affiliate_exchange_rate: Mapped[Decimal | None] = mapped_column(Numeric(18, 8), nullable=True)
    affiliate_reward_status: Mapped[str] = mapped_column(String(24), default="NOT_ELIGIBLE")
    status: Mapped[str] = mapped_column(String(32), default="PENDING", index=True)
    payment_method: Mapped[str] = mapped_column(String(32), default="COD")
    payment_reference: Mapped[str | None] = mapped_column(String(120), nullable=True)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    delivery_fee: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=Decimal("0"))
    total: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    currency: Mapped[str] = mapped_column(String(3), default="BDT")
    shipping_name: Mapped[str] = mapped_column(String(120))
    shipping_phone: Mapped[str] = mapped_column(String(32))
    shipping_address: Mapped[str] = mapped_column(String(500))
    shipping_city: Mapped[str] = mapped_column(String(80))
    customer_note: Mapped[str] = mapped_column(String(500), default="")
    admin_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship(foreign_keys=[user_id])
    affiliate_referrer: Mapped[User | None] = relationship(foreign_keys=[affiliate_referrer_id])
    items: Mapped[list[MarketplaceOrderItem]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )


class MarketplaceOrderItem(Base):
    __tablename__ = "marketplace_order_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    order_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("marketplace_orders.id", ondelete="CASCADE"), index=True
    )
    product_id: Mapped[str] = mapped_column(String(36), index=True)
    product_name: Mapped[str] = mapped_column(String(160))
    sku: Mapped[str] = mapped_column(String(64))
    unit_price: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    quantity: Mapped[int] = mapped_column(Integer)
    line_total: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    order: Mapped[MarketplaceOrder] = relationship(back_populates="items")


class PaymentReference(Base):
    __tablename__ = "payment_references"
    __table_args__ = (
        UniqueConstraint("payment_method", "payment_reference", name="uq_payment_reference_method"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    payment_method: Mapped[str] = mapped_column(String(16))
    payment_reference: Mapped[str] = mapped_column(String(120))
    request_type: Mapped[str] = mapped_column(String(32))
    request_id: Mapped[str] = mapped_column(String(36))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


@event.listens_for(WalletTransaction, "before_update")
def prevent_wallet_transaction_update(_mapper, _connection, _target) -> None:
    raise ValueError("Wallet transactions are immutable; append a compensating transaction.")


@event.listens_for(WalletTransaction, "before_delete")
def prevent_wallet_transaction_delete(_mapper, _connection, _target) -> None:
    raise ValueError("Wallet transactions are immutable and cannot be deleted.")

class AuthToken(Base):
    __tablename__ = "auth_tokens"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(32), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempt_count: Mapped[int] = mapped_column(Integer, default=0)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class AdminLog(Base):
    __tablename__ = "admin_logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    admin_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(80))
    target_type: Mapped[str] = mapped_column(String(64))
    target_id: Mapped[str | None] = mapped_column(String(64))
    metadata_json: Mapped[str] = mapped_column(Text, default="{}")
    ip_address: Mapped[str | None] = mapped_column(String(64))
    user_agent: Mapped[str | None] = mapped_column(String(512))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"
    __table_args__ = (
        Index("ix_analytics_events_type_created", "event_type", "created_at"),
        Index("ix_analytics_events_visitor_created", "visitor_hash", "created_at"),
        Index("ix_analytics_events_created", "created_at"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)
    visitor_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    path: Mapped[str | None] = mapped_column(String(256), nullable=True)
    login_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    email_masked: Mapped[str | None] = mapped_column(String(320), nullable=True)
    ip_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, nullable=False)


class FraudEvent(Base):
    __tablename__ = "fraud_events"
    __table_args__ = (
        Index("ix_fraud_events_status_created", "status", "created_at"),
        Index("ix_fraud_events_risk_created", "risk_level", "created_at"),
        Index("ix_fraud_events_ip_created", "ip_hash", "created_at"),
        Index("ix_fraud_events_created", "created_at"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    event_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="OPEN", index=True)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    evidence_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    ip_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    review_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, nullable=False)


class OfferNetwork(Base):
    __tablename__ = "offer_networks"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    provider: Mapped[str] = mapped_column(String(64))
    slug: Mapped[str] = mapped_column(String(64), unique=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    api_base_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    api_key_env: Mapped[str | None] = mapped_column(String(128), nullable=True)
    publisher_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    placement_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    secret_key_env: Mapped[str | None] = mapped_column(String(128), nullable=True)
    postback_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    integration_type: Mapped[str] = mapped_column(String(32), default="OFFERWALL")
    country_support: Mapped[str] = mapped_column(Text, default="[]")
    device_support: Mapped[str] = mapped_column(Text, default="[]")
    priority: Mapped[int] = mapped_column(default=100)
    status: Mapped[str] = mapped_column(String(32), default="NOT_CONFIGURED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class AdNetwork(Base):
    __tablename__ = "ad_networks"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    integration_type: Mapped[str] = mapped_column(String(32), default="DISPLAY")
    api_base_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    api_key_env: Mapped[str | None] = mapped_column(String(128), nullable=True)
    secret_key_env: Mapped[str | None] = mapped_column(String(128), nullable=True)
    publisher_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    placement_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    country_support: Mapped[str] = mapped_column(Text, default="[]")
    device_support: Mapped[str] = mapped_column(Text, default="[]")
    priority: Mapped[int] = mapped_column(default=100)
    status: Mapped[str] = mapped_column(String(32), default="NOT_CONFIGURED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)

class Offer(Base):
    __tablename__ = "offers"
    __table_args__ = (UniqueConstraint("network_id", "external_offer_id", name="uq_offer_network_external"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    network_id: Mapped[str] = mapped_column(String(36), ForeignKey("offer_networks.id"), index=True)
    external_offer_id: Mapped[str] = mapped_column(String(128))
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    short_description: Mapped[str] = mapped_column(String(255))
    category: Mapped[str] = mapped_column(String(32), index=True)
    image_url: Mapped[str | None] = mapped_column(String(1024))
    tracking_url: Mapped[str | None] = mapped_column(String(2048))
    country: Mapped[str] = mapped_column(String(2), default="US")
    device_type: Mapped[str] = mapped_column(String(32), default="WEB")
    payout: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    user_reward: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    requirements: Mapped[str] = mapped_column(Text, default="")
    estimated_time_minutes: Mapped[int] = mapped_column(default=0)
    difficulty: Mapped[str] = mapped_column(String(32), default="Easy")
    status: Mapped[str] = mapped_column(String(32), default="DRAFT")
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    priority: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)

class OfferClick(Base):
    __tablename__ = "offer_clicks"
    __table_args__ = (UniqueConstraint("click_id", name="uq_offer_click_id"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    offer_id: Mapped[str] = mapped_column(String(128), index=True)
    network_id: Mapped[str] = mapped_column(String(128))
    external_offer_id: Mapped[str] = mapped_column(String(128))
    click_id: Mapped[str] = mapped_column(String(64))
    sub_id: Mapped[str] = mapped_column(String(64))
    ip_address: Mapped[str | None] = mapped_column(String(64))
    user_agent: Mapped[str | None] = mapped_column(String(512))
    device_type: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class OfferConversion(Base):
    __tablename__ = "offer_conversions"
    __table_args__ = (UniqueConstraint("network_id", "external_transaction_id", name="uq_conversion_network_transaction"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    network_id: Mapped[str] = mapped_column(String(128), index=True)
    external_transaction_id: Mapped[str] = mapped_column(String(128))
    click_id: Mapped[str] = mapped_column(String(64), index=True)
    offer_id: Mapped[str] = mapped_column(String(128))
    external_offer_id: Mapped[str] = mapped_column(String(128))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True)
    provider_payout: Mapped[Decimal] = mapped_column(Numeric(18, 8))
    currency: Mapped[str] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(32), index=True)
    raw_metadata: Mapped[str] = mapped_column(Text, default="{}")
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)

class RewardPolicy(Base):
    __tablename__ = "reward_policies"
    __table_args__ = (UniqueConstraint("name", name="uq_reward_policy_name"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    name: Mapped[str] = mapped_column(String(120), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    user_reward_percentage: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    platform_share_percentage: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    minimum_reward: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    maximum_reward: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    pending_period_days: Mapped[int] = mapped_column(default=0)
    rounding_precision: Mapped[int] = mapped_column(default=8)
    country_code: Mapped[str | None] = mapped_column(String(2), nullable=True, index=True)
    network_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    offer_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    effective_from: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    effective_to: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    decisions: Mapped[list[RewardDecision]] = relationship(back_populates="policy")

class RewardDecision(Base):
    __tablename__ = "reward_decisions"
    __table_args__ = (UniqueConstraint("conversion_id", name="uq_reward_decision_conversion"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    conversion_id: Mapped[str] = mapped_column(String(36), ForeignKey("offer_conversions.id", ondelete="CASCADE"), unique=True, index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    reward_policy_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("reward_policies.id", ondelete="SET NULL"), nullable=True, index=True)
    provider_payout: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    user_reward: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    platform_share: Mapped[Decimal] = mapped_column(Numeric(18, 8), default=Decimal("0.00"))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    status: Mapped[str] = mapped_column(String(32), default="PENDING", index=True)
    reason: Mapped[str] = mapped_column(Text, default="")
    rule_version: Mapped[str] = mapped_column(String(64), default="v1")
    metadata_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    conversion: Mapped[OfferConversion] = relationship()
    user: Mapped[User] = relationship()
    policy: Mapped[RewardPolicy | None] = relationship(back_populates="decisions")


class RewardNotification(Base):
    __tablename__ = "reward_notifications"
    __table_args__ = (
        UniqueConstraint("reward_decision_id", "status", name="uq_reward_notification_decision_status"),
        Index("ix_reward_notifications_user_created", "user_id", "created_at"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    reward_decision_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("reward_decisions.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[str] = mapped_column(String(32))
    title: Mapped[str] = mapped_column(String(120))
    message: Mapped[str] = mapped_column(Text)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class SupportTicket(Base):
    __tablename__ = "support_tickets"
    __table_args__ = (Index("ix_support_tickets_user_updated", "user_id", "updated_at"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    subject: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(24), default="OPEN", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    user: Mapped[User] = relationship()
    messages: Mapped[list[SupportTicketMessage]] = relationship(
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="SupportTicketMessage.created_at",
    )


class SupportTicketMessage(Base):
    __tablename__ = "support_ticket_messages"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid)
    ticket_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("support_tickets.id", ondelete="CASCADE"), index=True
    )
    sender_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    sender_role: Mapped[str] = mapped_column(String(16))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    ticket: Mapped[SupportTicket] = relationship(back_populates="messages")
    sender: Mapped[User] = relationship()

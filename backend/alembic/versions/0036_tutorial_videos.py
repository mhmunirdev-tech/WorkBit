"""Add admin-managed landing page tutorial videos."""

from alembic import op
import sqlalchemy as sa


revision = "0036_tutorial_videos"
down_revision = "0035_product_media"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "tutorial_videos",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=False),
        sa.Column("video_url", sa.String(length=1024), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_tutorial_videos_is_active",
        "tutorial_videos",
        ["is_active"],
        unique=False,
    )


def downgrade():
    op.drop_index("ix_tutorial_videos_is_active", table_name="tutorial_videos")
    op.drop_table("tutorial_videos")

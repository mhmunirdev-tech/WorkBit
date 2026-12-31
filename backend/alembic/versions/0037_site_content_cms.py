"""Add site content CMS and branding settings."""

from alembic import op
import sqlalchemy as sa


revision = "0037_site_content_cms"
down_revision = "0036_tutorial_videos"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "site_content",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("content", sa.JSON(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade():
    op.drop_table("site_content")

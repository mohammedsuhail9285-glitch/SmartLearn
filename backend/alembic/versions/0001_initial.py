"""Initial persistent application schema."""

from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None


def upgrade():
    op.create_table(
        "users",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password", sa.String(255), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(30), nullable=False),
        sa.Column("profile", sa.JSON(), nullable=False),
        sa.Column("target", sa.String(36)),
    )
    op.create_table(
        "records",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("kind", sa.String(40), nullable=False, index=True),
        sa.Column("owner", sa.String(36), sa.ForeignKey("users.id"), index=True),
        sa.Column("data", sa.JSON(), nullable=False),
        sa.Column("created", sa.String(40), nullable=False),
    )
    op.create_table(
        "skill_evidence",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "owner",
            sa.String(36),
            sa.ForeignKey("users.id"),
            nullable=False,
            index=True,
        ),
        sa.Column("skill", sa.String(80), nullable=False),
        sa.Column("score", sa.Float(), nullable=False),
        sa.Column("source", sa.String(36), nullable=False),
        sa.Column("feedback", sa.String(2000), nullable=False),
        sa.Column("created", sa.String(40), nullable=False),
        sa.UniqueConstraint("source", "skill", "owner"),
    )
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("owner", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("expires", sa.Float(), nullable=False),
    )


def downgrade():
    for name in ["refresh_tokens", "skill_evidence", "records", "users"]:
        op.drop_table(name)

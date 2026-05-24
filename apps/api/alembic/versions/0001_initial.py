from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute('CREATE EXTENSION IF NOT EXISTS "pgcrypto"')
    op.execute('CREATE EXTENSION IF NOT EXISTS "citext"')

    capture_source = postgresql.ENUM(
        "upload", "live", name="capture_source", create_type=False
    )
    capture_status = postgresql.ENUM(
        "pending", "analyzing", "ready", "failed", name="capture_status", create_type=False
    )
    capture_source.create(op.get_bind(), checkfirst=True)
    capture_status.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "users",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("email", postgresql.CITEXT(), nullable=False),
        sa.Column("hashed_password", sa.String(length=256), nullable=False),
        sa.Column("display_name", sa.String(length=120), nullable=True),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.Column(
            "is_superuser",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("char_length(email) >= 3", name="ck_users_email_min_length"),
        sa.CheckConstraint(
            "char_length(hashed_password) >= 32",
            name="ck_users_hashed_password_min_length",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_active_created_at", "users", ["is_active", "created_at"])

    op.create_table(
        "captures",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("storage_path", sa.String(length=1024), nullable=False),
        sa.Column("csv_storage_path", sa.String(length=1024), nullable=True),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column(
            "source",
            capture_source,
            nullable=False,
            server_default=sa.text("'upload'::capture_source"),
        ),
        sa.Column(
            "status",
            capture_status,
            nullable=False,
            server_default=sa.text("'pending'::capture_status"),
        ),
        sa.Column("error_message", sa.String(length=1024), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("size_bytes > 0", name="ck_captures_size_bytes_positive"),
        sa.CheckConstraint(
            "char_length(original_filename) > 0",
            name="ck_captures_filename_not_empty",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_captures_user_id_users", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_captures"),
        sa.UniqueConstraint("storage_path", name="uq_captures_storage_path"),
    )
    op.create_index(
        "ix_captures_user_id_created_at",
        "captures",
        ["user_id", sa.text("created_at DESC")],
    )
    op.create_index("ix_captures_user_id_status", "captures", ["user_id", "status"])
    op.create_index("ix_captures_status", "captures", ["status"])

    op.create_table(
        "analyses",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("capture_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("packet_count", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("node_count", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("edge_count", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("component_count", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column(
            "mesh_component_count", sa.Integer(), nullable=False, server_default=sa.text("0")
        ),
        sa.Column("analysis_ms", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column(
            "result",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("packet_count >= 0", name="ck_analyses_packet_count_nonneg"),
        sa.CheckConstraint("node_count >= 0", name="ck_analyses_node_count_nonneg"),
        sa.CheckConstraint("edge_count >= 0", name="ck_analyses_edge_count_nonneg"),
        sa.CheckConstraint("component_count >= 0", name="ck_analyses_component_count_nonneg"),
        sa.CheckConstraint(
            "mesh_component_count >= 0 AND mesh_component_count <= component_count",
            name="ck_analyses_mesh_le_component_count",
        ),
        sa.CheckConstraint("analysis_ms >= 0", name="ck_analyses_analysis_ms_nonneg"),
        sa.ForeignKeyConstraint(
            ["capture_id"],
            ["captures.id"],
            name="fk_analyses_capture_id_captures",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_analyses"),
        sa.UniqueConstraint("capture_id", name="uq_analyses_capture_id"),
    )
    op.create_index("ix_analyses_mesh_component_count", "analyses", ["mesh_component_count"])
    op.create_index(
        "ix_analyses_result_gin",
        "analyses",
        ["result"],
        postgresql_using="gin",
    )

    op.create_table(
        "mac_vendors",
        sa.Column("oui", sa.String(length=6), nullable=False),
        sa.Column("vendor", sa.String(length=255), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("oui ~ '^[0-9a-f]{6}$'", name="ck_mac_vendors_oui_hex_format"),
        sa.PrimaryKeyConstraint("oui", name="pk_mac_vendors"),
    )


def downgrade() -> None:
    op.drop_table("mac_vendors")
    op.drop_index("ix_analyses_result_gin", table_name="analyses")
    op.drop_index("ix_analyses_mesh_component_count", table_name="analyses")
    op.drop_table("analyses")
    op.drop_index("ix_captures_status", table_name="captures")
    op.drop_index("ix_captures_user_id_status", table_name="captures")
    op.drop_index("ix_captures_user_id_created_at", table_name="captures")
    op.drop_table("captures")
    op.drop_index("ix_users_active_created_at", table_name="users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
    op.execute("DROP TYPE IF EXISTS capture_status")
    op.execute("DROP TYPE IF EXISTS capture_source")

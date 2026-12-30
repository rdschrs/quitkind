"""Initial Puffless schema.

Revision ID: 20260516_0001
Revises:
Create Date: 2026-05-16
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "20260516_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False, unique=True, index=True),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("display_name", sa.String(length=80), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("timezone", sa.String(length=64), nullable=False),
        sa.Column("onboarding_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_table(
        "user_profiles",
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("habit_type", sa.String(length=24), nullable=False),
        sa.Column("cigarettes_baseline_per_day", sa.Float(), nullable=True),
        sa.Column("vape_sessions_baseline_per_day", sa.Float(), nullable=True),
        sa.Column("reduction_style", sa.String(length=32), nullable=False),
        sa.Column("has_breathing_concern", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("triggers", sa.JSON(), nullable=False),
    )
    op.create_table(
        "circles",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("invite_code", sa.String(length=16), nullable=False, unique=True, index=True),
        sa.Column("created_by", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "circle_members",
        sa.Column("circle_id", sa.String(length=36), sa.ForeignKey("circles.id"), nullable=False),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("role", sa.String(length=24), nullable=False, server_default="member"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("circle_id", "user_id"),
    )
    op.create_table(
        "daily_quests",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("quest_date", sa.Date(), nullable=False),
        sa.Column("quest_type", sa.String(length=40), nullable=False),
        sa.Column("target_value", sa.Float(), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="active"),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("user_id", "quest_date", name="uq_daily_quest_user_date"),
    )
    op.create_table(
        "habit_logs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("circle_id", sa.String(length=36), sa.ForeignKey("circles.id"), nullable=True),
        sa.Column("log_type", sa.String(length=24), nullable=False),
        sa.Column("quantity", sa.Float(), nullable=False, server_default="1"),
        sa.Column("trigger", sa.String(length=40), nullable=True),
        sa.Column("mood", sa.String(length=40), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("logged_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "craving_events",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("circle_id", sa.String(length=36), sa.ForeignKey("circles.id"), nullable=True),
        sa.Column("trigger", sa.String(length=40), nullable=True),
        sa.Column("rescue_action", sa.String(length=160), nullable=True),
        sa.Column("outcome", sa.String(length=24), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "gamification_states",
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("character_type", sa.String(length=32), nullable=False),
        sa.Column("health_score", sa.Integer(), nullable=False, server_default="50"),
        sa.Column("damage_level", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("streak_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("xp", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("level", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "support_reactions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("from_user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("to_user_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("circle_id", sa.String(length=36), sa.ForeignKey("circles.id"), nullable=False),
        sa.Column("reaction_type", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("support_reactions")
    op.drop_table("gamification_states")
    op.drop_table("craving_events")
    op.drop_table("habit_logs")
    op.drop_table("daily_quests")
    op.drop_table("circle_members")
    op.drop_table("circles")
    op.drop_table("user_profiles")
    op.drop_table("users")

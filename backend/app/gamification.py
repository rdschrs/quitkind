from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import GamificationState, utc_now


def state_label(state: GamificationState) -> str:
    if state.damage_level >= 4:
        return "recovering"
    if state.damage_level >= 2:
        return "wobbly"
    if state.health_score >= 80:
        return "glowing"
    if state.health_score >= 65:
        return "proud"
    if state.xp > 0:
        return "steady"
    return "neutral"


async def ensure_gamification(
    session: AsyncSession,
    user_id: str,
    character_type: str = "aero",
) -> GamificationState:
    state = await session.get(GamificationState, user_id)
    if state is None:
        state = GamificationState(user_id=user_id, character_type=character_type)
        session.add(state)
        await session.flush()
    return state


def apply_log_to_state(state: GamificationState, log_type: str) -> str:
    if log_type == "resisted":
        state.xp += 20
        state.health_score = min(100, state.health_score + 3)
        state.damage_level = max(0, state.damage_level - 1)
        state.streak_days = max(1, state.streak_days + 1)
        message = "Nice resist. Your buddy looks steadier already."
    elif log_type == "craving":
        state.xp += 5
        message = "Craving logged. Asking for help counts as progress."
    elif log_type in {"cigarette", "vape", "slip"}:
        state.xp += 2
        state.health_score = max(0, state.health_score - 1)
        state.damage_level = min(5, state.damage_level + 1)
        message = "Logged. Still in the run."
    else:
        state.xp += 1
        message = "Logged."

    state.level = max(1, state.xp // 100 + 1)
    state.updated_at = utc_now()
    return message


def apply_craving_outcome_to_state(state: GamificationState, outcome: str) -> str:
    if outcome == "resisted":
        state.xp += 25
        state.health_score = min(100, state.health_score + 4)
        state.damage_level = max(0, state.damage_level - 2)
        state.streak_days = max(1, state.streak_days + 1)
        message = "Craving cleared. That was a real win."
    elif outcome == "delayed":
        state.xp += 15
        state.health_score = min(100, state.health_score + 2)
        state.damage_level = max(0, state.damage_level - 1)
        message = "Delay counts. Your buddy caught their breath."
    elif outcome in {"smoked", "vaped"}:
        state.xp += 3
        state.health_score = max(0, state.health_score - 1)
        state.damage_level = min(5, state.damage_level + 1)
        message = "Tiny setback, still progress."
    else:
        state.xp += 4
        message = "Still craving, still supported."

    state.level = max(1, state.xp // 100 + 1)
    state.updated_at = utc_now()
    return message

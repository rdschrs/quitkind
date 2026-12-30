from __future__ import annotations

from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import DailyQuest, UserProfile, utc_now


QUEST_COPY = {
    "delay_first_smoke": (
        "Delay the first one",
        "Wait {target:.0f} minutes before your first smoke or vape. No drama, just a pause.",
    ),
    "skip_vape_break": (
        "Skip one vape break",
        "Choose one automatic vape break and replace it with water, gum, or a quick walk.",
    ),
    "reduce_cigarettes_today": (
        "Keep one off the board",
        "Aim for {target:.0f} or fewer cigarettes today. A small drop still counts.",
    ),
    "social_trigger_check": (
        "Beat one trigger",
        "When the usual trigger appears, pause for 10 minutes before deciding.",
    ),
}


def choose_quest(profile: UserProfile | None) -> tuple[str, float | None]:
    if profile is None:
        return "social_trigger_check", 10

    if profile.habit_type == "social":
        return "social_trigger_check", 10

    if profile.habit_type == "vaping":
        return "skip_vape_break", 1

    cigarette_baseline = profile.cigarettes_baseline_per_day or 0
    if cigarette_baseline >= 3:
        return "reduce_cigarettes_today", max(0, round(cigarette_baseline * 0.9))

    return "delay_first_smoke", 20


def describe_quest(quest: DailyQuest) -> tuple[str, str]:
    title, template = QUEST_COPY.get(quest.quest_type, QUEST_COPY["social_trigger_check"])
    target = quest.target_value or 0
    return title, template.format(target=target)


async def get_or_create_today_quest(
    session: AsyncSession,
    user_id: str,
    profile: UserProfile | None,
) -> DailyQuest:
    today = date.today()
    result = await session.execute(
        select(DailyQuest).where(DailyQuest.user_id == user_id, DailyQuest.quest_date == today)
    )
    quest = result.scalar_one_or_none()
    if quest is not None:
        return quest

    quest_type, target_value = choose_quest(profile)
    quest = DailyQuest(
        user_id=user_id,
        quest_date=today,
        quest_type=quest_type,
        target_value=target_value,
    )
    session.add(quest)
    await session.flush()
    return quest


def complete_quest_if_positive(quest: DailyQuest | None, log_type: str) -> None:
    if quest is None or quest.status == "completed":
        return
    if log_type == "resisted":
        quest.status = "completed"
        quest.completed_at = utc_now()

from __future__ import annotations

import asyncio

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.auth import hash_password
from app.database import AsyncSessionLocal, init_models
from app.gamification import ensure_gamification
from app.models import Circle, CircleMember, User, UserProfile


PERSONAS = [
    ("mika@puffless.test", "Mika", "cigarettes", 8, 0, ["stress", "after food"], "sprig"),
    ("jules@puffless.test", "Jules", "vaping", 0, 12, ["boredom", "habit"], "zest"),
    ("sol@puffless.test", "Sol", "both", 4, 8, ["social pressure", "alcohol"], "pip"),
    ("nina@puffless.test", "Nina", "social", 0.4, 1, ["weekends"], "relay"),
]


async def create_persona(session: AsyncSession, persona: tuple[str, str, str, float, float, list[str], str]) -> User:
    email, name, habit_type, cigarettes, vapes, triggers, character = persona
    user = User(
        email=email,
        display_name=name,
        password_hash=hash_password("password123"),
        timezone="America/Vancouver",
        onboarding_completed=True,
    )
    session.add(user)
    await session.flush()
    session.add(
        UserProfile(
            user_id=user.id,
            habit_type=habit_type,
            cigarettes_baseline_per_day=cigarettes,
            vape_sessions_baseline_per_day=vapes,
            reduction_style="gradual" if habit_type != "social" else "social_control",
            triggers=triggers,
            has_breathing_concern=name == "Mika",
        )
    )
    state = await ensure_gamification(session, user.id, character)
    state.character_type = character
    return user


async def main() -> None:
    # Demo credentials must never be provisioned in a deployed environment.
    if not settings.is_local_env:
        raise RuntimeError("Demo seeding is restricted to local development and tests.")
    await init_models()
    async with AsyncSessionLocal() as session:
        users = [await create_persona(session, persona) for persona in PERSONAS]
        circle = Circle(name="Weekend Quit Crew", invite_code="PUFF01", created_by=users[0].id)
        session.add(circle)
        await session.flush()
        for index, user in enumerate(users):
            session.add(
                CircleMember(
                    circle_id=circle.id,
                    user_id=user.id,
                    role="owner" if index == 0 else "member",
                )
            )
        await session.commit()
        print("Seeded Puffless demo. Invite code: PUFF01. Password for all users: password123")


if __name__ == "__main__":
    asyncio.run(main())

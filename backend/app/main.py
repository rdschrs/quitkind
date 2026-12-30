from __future__ import annotations

import hashlib
import secrets
import string
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from time import monotonic

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import and_, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import (
    authenticate_user,
    create_access_token,
    get_current_access_session,
    get_current_user,
    hash_password,
)
from app.config import settings
from app.database import get_session, init_models
from app.gamification import (
    apply_craving_outcome_to_state,
    apply_log_to_state,
    ensure_gamification,
    state_label,
)
from app.models import (
    Circle,
    CircleMember,
    CravingEvent,
    DailyQuest,
    GamificationState,
    HabitLog,
    SupportReaction,
    User,
    UserSession,
    UserProfile,
    utc_now,
)
from app.quests import complete_quest_if_positive, describe_quest, get_or_create_today_quest
from app.schemas import (
    CircleCreateRequest,
    CircleJoinRequest,
    CircleMemberResponse,
    CircleResponse,
    CravingResolveRequest,
    CravingResponse,
    CravingStartRequest,
    FeedItem,
    GamificationResponse,
    LogCreateRequest,
    LogCreateResponse,
    LogResponse,
    LoginRequest,
    MeResponse,
    ProfileRequest,
    ProfileResponse,
    QuestResponse,
    RegisterRequest,
    SummaryResponse,
    TimelinePointResponse,
    SupportReactionRequest,
    SupportReactionResponse,
    TokenResponse,
    UserResponse,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.auto_create_tables:
        await init_models()
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

rate_limit_windows: dict[str, deque[float]] = defaultdict(deque)
SUMMARY_WINDOWS = {"day": 1, "week": 7, "month": 30}


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "quitkind-api"}


def clean_email(email: str) -> str:
    return email.lower().strip()


def random_invite_code() -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(8))


async def unique_invite_code(session: AsyncSession) -> str:
    invite_code = random_invite_code()
    while (await session.execute(select(Circle).where(Circle.invite_code == invite_code))).scalar_one_or_none():
        invite_code = random_invite_code()
    return invite_code


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",", 1)[0].strip()
    return request.client.host if request.client else "unknown"


def hashed_identifier(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:16]


def summary_window_days(range_value: str) -> int:
    return SUMMARY_WINDOWS[range_value]


def enforce_rate_limit(
    request: Request,
    scope: str,
    *,
    identifier: str,
    limit: int,
    window_seconds: int,
    key_mode: str = "ip_and_identifier",
) -> None:
    now = monotonic()
    ip = client_ip(request)
    if key_mode == "ip":
        bucket_key = f"{scope}:ip:{ip}"
    elif key_mode == "identifier":
        bucket_key = f"{scope}:id:{identifier}"
    else:
        bucket_key = f"{scope}:both:{identifier}:{ip}"

    bucket = rate_limit_windows[bucket_key]
    while bucket and now - bucket[0] >= window_seconds:
        bucket.popleft()

    if len(bucket) >= limit:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many requests. Try again soon.")

    bucket.append(now)


def serialize_craving(event: CravingEvent) -> CravingResponse:
    return CravingResponse(
        id=event.id,
        user_id=event.user_id,
        circle_id=event.circle_id,
        trigger=event.trigger,
        rescue_action=event.rescue_action,
        outcome=event.outcome,
        started_at=event.started_at,
        resolved_at=event.resolved_at,
        suggested_action=suggested_action_for_trigger(event.trigger),
    )


def summarize_totals(
    *,
    range_value: str,
    totals: dict[str, float],
    baseline_cigs: float,
    baseline_vapes: float,
) -> SummaryResponse:
    cigarettes = totals.get("cigarette", 0)
    vapes = totals.get("vape", 0)
    return SummaryResponse(
        range=range_value,
        cigarettes_logged=cigarettes,
        vape_sessions_logged=vapes,
        resisted_count=int(totals.get("resisted", 0)),
        craving_count=int(totals.get("craving", 0)),
        estimated_cigarettes_avoided=max(0, baseline_cigs - cigarettes),
        estimated_vape_sessions_avoided=max(0, baseline_vapes - vapes),
    )


def empty_timeline_bucket() -> dict[str, float]:
    return {
        "cigarette": 0.0,
        "vape": 0.0,
        "resisted": 0.0,
        "craving": 0.0,
    }


async def first_circle_id(session: AsyncSession, user_id: str) -> str | None:
    result = await session.execute(
        select(CircleMember.circle_id)
        .where(CircleMember.user_id == user_id)
        .order_by(desc(CircleMember.joined_at))
    )
    return result.scalar_one_or_none()


async def create_owned_circle(session: AsyncSession, owner: User, name: str) -> Circle:
    circle = Circle(name=name.strip(), invite_code=await unique_invite_code(session), created_by=owner.id)
    session.add(circle)
    await session.flush()
    session.add(CircleMember(circle_id=circle.id, user_id=owner.id, role="owner"))
    await session.flush()
    return circle


async def ensure_primary_circle(session: AsyncSession, owner: User) -> str:
    circle_id = await first_circle_id(session, owner.id)
    if circle_id:
        return circle_id

    default_name = f"{owner.display_name}'s circle"
    circle = await create_owned_circle(session, owner, default_name)
    return circle.id


async def require_circle_member(session: AsyncSession, circle_id: str, user_id: str) -> None:
    member = await session.get(CircleMember, {"circle_id": circle_id, "user_id": user_id})
    if member is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a circle member")


async def build_circle_response(session: AsyncSession, circle: Circle) -> CircleResponse:
    rows = await session.execute(
        select(User, GamificationState, HabitLog.log_type)
        .join(CircleMember, CircleMember.user_id == User.id)
        .outerjoin(GamificationState, GamificationState.user_id == User.id)
        .outerjoin(
            HabitLog,
            and_(
                HabitLog.user_id == User.id,
                HabitLog.circle_id == circle.id,
                HabitLog.logged_at >= datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0),
            ),
        )
        .where(CircleMember.circle_id == circle.id)
        .order_by(User.display_name)
    )

    member_map: dict[str, CircleMemberResponse] = {}
    for user, state, today_log_type in rows.all():
        if user.id in member_map:
            if today_log_type == "resisted":
                member_map[user.id].today_status = "steady"
            continue

        member_map[user.id] = CircleMemberResponse(
            user_id=user.id,
            display_name=user.display_name,
            character_type=state.character_type if state else "aero",
            health_score=state.health_score if state else 50,
            damage_level=state.damage_level if state else 0,
            today_status="steady" if today_log_type == "resisted" else "checking-in",
        )

    return CircleResponse(
        id=circle.id,
        name=circle.name,
        invite_code=circle.invite_code,
        created_by=circle.created_by,
        created_at=circle.created_at,
        members=list(member_map.values()),
    )


def serialize_gamification(state: GamificationState) -> GamificationResponse:
    return GamificationResponse(
        user_id=state.user_id,
        character_type=state.character_type,
        health_score=state.health_score,
        damage_level=state.damage_level,
        streak_days=state.streak_days,
        xp=state.xp,
        level=state.level,
        updated_at=state.updated_at,
        state_label=state_label(state),
    )


def serialize_quest(quest: DailyQuest) -> QuestResponse:
    title, description = describe_quest(quest)
    return QuestResponse(
        id=quest.id,
        quest_date=quest.quest_date,
        quest_type=quest.quest_type,
        target_value=quest.target_value,
        status=quest.status,
        title=title,
        description=description,
        completed_at=quest.completed_at,
    )


@app.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
) -> TokenResponse:
    email = clean_email(payload.email)
    email_key = hashed_identifier(email)
    enforce_rate_limit(request, "auth-register-ip-hour", identifier="public", limit=5, window_seconds=3600, key_mode="ip")
    enforce_rate_limit(request, "auth-register-ip-day", identifier="public", limit=20, window_seconds=86400, key_mode="ip")
    enforce_rate_limit(request, "auth-register-email-hour", identifier=email_key, limit=3, window_seconds=3600, key_mode="identifier")
    existing = await session.execute(select(User).where(User.email == email))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Could not create account with those details.")

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name.strip(),
        timezone=payload.timezone,
    )
    session.add(user)
    await session.flush()
    await ensure_gamification(session, user.id)
    token = await create_access_token(session, user.id)
    await session.commit()
    await session.refresh(user)

    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@app.post("/auth/login", response_model=TokenResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    session: AsyncSession = Depends(get_session),
) -> TokenResponse:
    email_key = hashed_identifier(clean_email(payload.email))
    enforce_rate_limit(request, "auth-login-ip-quarter-hour", identifier="public", limit=10, window_seconds=900, key_mode="ip")
    enforce_rate_limit(request, "auth-login-email-quarter-hour", identifier=email_key, limit=5, window_seconds=900, key_mode="identifier")
    user = await authenticate_user(session, payload.email, payload.password)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    token = await create_access_token(session, user.id)
    await session.commit()
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@app.post("/auth/logout")
async def logout(
    current_session: UserSession = Depends(get_current_access_session),
    session: AsyncSession = Depends(get_session),
) -> dict[str, str]:
    current_session.revoked_at = utc_now()
    await session.commit()
    return {"status": "ok"}


@app.get("/me", response_model=MeResponse)
async def me(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> MeResponse:
    profile = await session.get(UserProfile, current_user.id)
    state = await ensure_gamification(session, current_user.id)
    circle_id = await ensure_primary_circle(session, current_user)
    await session.commit()
    return MeResponse(
        user=UserResponse.model_validate(current_user),
        profile=ProfileResponse.model_validate(profile) if profile else None,
        gamification=serialize_gamification(state),
        primary_circle_id=circle_id,
    )


@app.patch("/me/profile", response_model=ProfileResponse)
async def update_profile(
    payload: ProfileRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ProfileResponse:
    profile = await session.get(UserProfile, current_user.id)
    if profile is None:
        profile = UserProfile(user_id=current_user.id, habit_type=payload.habit_type)
        session.add(profile)

    profile.habit_type = payload.habit_type
    profile.cigarettes_baseline_per_day = payload.cigarettes_baseline_per_day
    profile.vape_sessions_baseline_per_day = payload.vape_sessions_baseline_per_day
    profile.reduction_style = payload.reduction_style
    profile.has_breathing_concern = payload.has_breathing_concern
    profile.triggers = payload.triggers
    current_user.onboarding_completed = True

    state = await ensure_gamification(session, current_user.id, payload.character_type)
    state.character_type = payload.character_type
    state.updated_at = utc_now()

    await session.commit()
    await session.refresh(profile)
    return ProfileResponse.model_validate(profile)


@app.post("/circles", response_model=CircleResponse, status_code=status.HTTP_201_CREATED)
async def create_circle(
    payload: CircleCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CircleResponse:
    enforce_rate_limit(request, "circle-create", identifier=current_user.id, limit=6, window_seconds=3600)
    circle = await create_owned_circle(session, current_user, payload.name)
    await session.commit()
    await session.refresh(circle)
    return await build_circle_response(session, circle)


@app.post("/circles/join", response_model=CircleResponse)
async def join_circle(
    payload: CircleJoinRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CircleResponse:
    enforce_rate_limit(request, "circle-join-user-hour", identifier=current_user.id, limit=10, window_seconds=3600)
    enforce_rate_limit(request, "circle-join-ip-hour", identifier="public", limit=20, window_seconds=3600, key_mode="ip")
    result = await session.execute(
        select(Circle).where(Circle.invite_code == payload.invite_code.upper().strip())
    )
    circle = result.scalar_one_or_none()
    if circle is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invite code not found")

    member = await session.get(CircleMember, {"circle_id": circle.id, "user_id": current_user.id})
    if member is None:
        session.add(CircleMember(circle_id=circle.id, user_id=current_user.id))
        await session.commit()

    return await build_circle_response(session, circle)


@app.get("/circles/{circle_id}", response_model=CircleResponse)
async def get_circle(
    circle_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CircleResponse:
    await require_circle_member(session, circle_id, current_user.id)
    circle = await session.get(Circle, circle_id)
    if circle is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Circle not found")
    return await build_circle_response(session, circle)


@app.get("/circles/{circle_id}/feed", response_model=list[FeedItem])
async def circle_feed(
    circle_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[FeedItem]:
    await require_circle_member(session, circle_id, current_user.id)
    log_rows = await session.execute(
        select(HabitLog, User.display_name)
        .join(User, User.id == HabitLog.user_id)
        .where(HabitLog.circle_id == circle_id)
        .order_by(desc(HabitLog.logged_at))
        .limit(20)
    )
    reaction_rows = await session.execute(
        select(SupportReaction, User.display_name)
        .join(User, User.id == SupportReaction.from_user_id)
        .where(SupportReaction.circle_id == circle_id)
        .order_by(desc(SupportReaction.created_at))
        .limit(20)
    )

    items: list[FeedItem] = []
    for log, name in log_rows.all():
        copy = {
            "resisted": "resisted a craving",
            "craving": "asked the circle for support",
            "cigarette": "logged honestly and stayed in the run",
            "vape": "logged honestly and stayed in the run",
            "slip": "logged a slip and kept going",
        }.get(log.log_type, "checked in")
        items.append(
            FeedItem(
                id=log.id,
                kind="log",
                actor_user_id=log.user_id,
                actor_name=name,
                message=f"{name} {copy}.",
                created_at=log.logged_at,
            )
        )

    for reaction, name in reaction_rows.all():
        items.append(
            FeedItem(
                id=reaction.id,
                kind="support",
                actor_user_id=reaction.from_user_id,
                actor_name=name,
                message=f"{name} sent {reaction.reaction_type.replace('_', ' ')} support.",
                created_at=reaction.created_at,
            )
        )

    return sorted(items, key=lambda item: item.created_at, reverse=True)[:20]


@app.get("/quests/today", response_model=QuestResponse)
async def today_quest(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> QuestResponse:
    profile = await session.get(UserProfile, current_user.id)
    quest = await get_or_create_today_quest(session, current_user.id, profile)
    await session.commit()
    await session.refresh(quest)
    return serialize_quest(quest)


@app.post("/logs", response_model=LogCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_log(
    payload: LogCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> LogCreateResponse:
    enforce_rate_limit(request, "logs-create", identifier=current_user.id, limit=60, window_seconds=3600)
    circle_id = payload.circle_id or await first_circle_id(session, current_user.id)
    if circle_id:
        await require_circle_member(session, circle_id, current_user.id)

    log = HabitLog(
        user_id=current_user.id,
        circle_id=circle_id,
        log_type=payload.log_type,
        quantity=payload.quantity,
        trigger=payload.trigger,
        mood=payload.mood,
        note=payload.note,
    )
    session.add(log)

    profile = await session.get(UserProfile, current_user.id)
    quest = await get_or_create_today_quest(session, current_user.id, profile)
    complete_quest_if_positive(quest, payload.log_type)
    state = await ensure_gamification(session, current_user.id)
    message = apply_log_to_state(state, payload.log_type)

    await session.commit()
    await session.refresh(log)
    await session.refresh(state)
    return LogCreateResponse(
        log=LogResponse.model_validate(log),
        gamification=serialize_gamification(state),
        message=message,
    )


@app.get("/logs/summary", response_model=SummaryResponse)
async def log_summary(
    window: str = Query(default="week", alias="range", pattern="^(day|week|month)$"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> SummaryResponse:
    days = summary_window_days(window)
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = await session.execute(
        select(HabitLog.log_type, func.coalesce(func.sum(HabitLog.quantity), 0))
        .where(HabitLog.user_id == current_user.id, HabitLog.logged_at >= since)
        .group_by(HabitLog.log_type)
    )
    totals = {log_type: float(total) for log_type, total in rows.all()}
    profile = await session.get(UserProfile, current_user.id)
    baseline_cigs = (profile.cigarettes_baseline_per_day or 0) * days if profile else 0
    baseline_vapes = (profile.vape_sessions_baseline_per_day or 0) * days if profile else 0
    return summarize_totals(
        range_value=window,
        totals=totals,
        baseline_cigs=baseline_cigs,
        baseline_vapes=baseline_vapes,
    )


@app.get("/logs/timeline", response_model=list[TimelinePointResponse])
async def log_timeline(
    window: str = Query(default="week", alias="range", pattern="^(week|month)$"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[TimelinePointResponse]:
    days = summary_window_days(window)
    today = datetime.now(timezone.utc).date()
    since = datetime.now(timezone.utc) - timedelta(days=days - 1)
    rows = await session.execute(
        select(HabitLog.log_type, HabitLog.quantity, HabitLog.logged_at)
        .where(HabitLog.user_id == current_user.id, HabitLog.logged_at >= since)
        .order_by(HabitLog.logged_at.asc())
    )

    buckets: dict[date, dict[str, float]] = {
        today - timedelta(days=offset): empty_timeline_bucket()
        for offset in range(days)
    }
    for log_type, quantity, logged_at in rows.all():
        bucket_date = logged_at.date()
        if bucket_date not in buckets or log_type not in buckets[bucket_date]:
            continue
        buckets[bucket_date][log_type] += float(quantity)

    points: list[TimelinePointResponse] = []
    for offset in reversed(range(days)):
        bucket_date = today - timedelta(days=offset)
        bucket = buckets[bucket_date]
        points.append(
            TimelinePointResponse(
                date=bucket_date,
                cigarettes_logged=bucket["cigarette"],
                vape_sessions_logged=bucket["vape"],
                resisted_count=int(bucket["resisted"]),
                craving_count=int(bucket["craving"]),
            )
        )
    return points


def suggested_action_for_trigger(trigger: str | None) -> str:
    mapping = {
        "stress": "Sway says: feet down, six slow breaths.",
        "boredom": "Zest says: do a 2 minute room reset.",
        "alcohol": "Zest says: switch drinks and step outside smoke-free.",
        "social pressure": "Relay says: send the circle a quiet signal.",
        "after food": "Zest says: gum, water, then a 5 minute walk.",
        "anxiety": "Sway says: breathe for 60 seconds before deciding.",
        "habit": "Pip says: plant a 10 minute pause and change rooms.",
    }
    return mapping.get((trigger or "").lower(), "Flick says: interrupt autopilot and choose one next move.")


@app.post("/cravings/start", response_model=CravingResponse, status_code=status.HTTP_201_CREATED)
async def start_craving(
    payload: CravingStartRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CravingResponse:
    enforce_rate_limit(request, "craving-start", identifier=current_user.id, limit=20, window_seconds=3600)
    circle_id = payload.circle_id or await first_circle_id(session, current_user.id)
    if circle_id:
        await require_circle_member(session, circle_id, current_user.id)

    event = CravingEvent(
        user_id=current_user.id,
        circle_id=circle_id,
        trigger=payload.trigger,
        rescue_action=payload.rescue_action,
    )
    session.add(event)
    session.add(HabitLog(user_id=current_user.id, circle_id=circle_id, log_type="craving", trigger=payload.trigger))
    state = await ensure_gamification(session, current_user.id)
    apply_log_to_state(state, "craving")
    await session.commit()
    await session.refresh(event)
    return serialize_craving(event)


@app.patch("/cravings/{craving_id}/resolve", response_model=CravingResponse)
async def resolve_craving(
    craving_id: str,
    payload: CravingResolveRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CravingResponse:
    enforce_rate_limit(request, "craving-resolve", identifier=current_user.id, limit=60, window_seconds=3600)
    event = await session.get(CravingEvent, craving_id)
    if event is None or event.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Craving event not found")

    if event.resolved_at is not None:
        if event.outcome == payload.outcome:
            return serialize_craving(event)
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Craving event already resolved")

    event.outcome = payload.outcome
    event.resolved_at = utc_now()

    state = await ensure_gamification(session, current_user.id)
    apply_craving_outcome_to_state(state, payload.outcome)

    if payload.outcome in {"resisted", "smoked", "vaped"}:
        log_type = "resisted" if payload.outcome == "resisted" else payload.outcome.rstrip("d")
        session.add(
            HabitLog(
                user_id=current_user.id,
                circle_id=event.circle_id,
                log_type=log_type,
                trigger=event.trigger,
            )
        )
        profile = await session.get(UserProfile, current_user.id)
        quest = await get_or_create_today_quest(session, current_user.id, profile)
        complete_quest_if_positive(quest, log_type)

    await session.commit()
    await session.refresh(event)
    return serialize_craving(event)


@app.get("/gamification/me", response_model=GamificationResponse)
async def my_gamification(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> GamificationResponse:
    state = await ensure_gamification(session, current_user.id)
    await session.commit()
    return serialize_gamification(state)


@app.get("/circles/{circle_id}/gamification", response_model=list[GamificationResponse])
async def circle_gamification(
    circle_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[GamificationResponse]:
    await require_circle_member(session, circle_id, current_user.id)
    rows = await session.execute(
        select(GamificationState)
        .join(CircleMember, CircleMember.user_id == GamificationState.user_id)
        .where(CircleMember.circle_id == circle_id)
    )
    return [serialize_gamification(state) for state in rows.scalars().all()]


@app.post("/support-reactions", response_model=SupportReactionResponse, status_code=status.HTTP_201_CREATED)
async def support_reaction(
    payload: SupportReactionRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> SupportReactionResponse:
    enforce_rate_limit(request, "support-reaction-user-hour", identifier=current_user.id, limit=20, window_seconds=3600)
    enforce_rate_limit(
        request,
        "support-reaction-recipient-hour",
        identifier=f"{current_user.id}:{payload.to_user_id}",
        limit=5,
        window_seconds=3600,
        key_mode="identifier",
    )
    await require_circle_member(session, payload.circle_id, current_user.id)
    await require_circle_member(session, payload.circle_id, payload.to_user_id)
    if payload.to_user_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Support reactions must target another member")

    recent_window = utc_now() - timedelta(hours=12)
    existing = await session.execute(
        select(SupportReaction).where(
            SupportReaction.from_user_id == current_user.id,
            SupportReaction.to_user_id == payload.to_user_id,
            SupportReaction.circle_id == payload.circle_id,
            SupportReaction.reaction_type == payload.reaction_type,
            SupportReaction.created_at >= recent_window,
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Support already sent recently")

    reaction = SupportReaction(
        from_user_id=current_user.id,
        to_user_id=payload.to_user_id,
        circle_id=payload.circle_id,
        reaction_type=payload.reaction_type,
    )
    session.add(reaction)
    recipient_state = await ensure_gamification(session, payload.to_user_id)
    recipient_state.damage_level = max(0, recipient_state.damage_level - 1)
    recipient_state.xp += 5
    recipient_state.updated_at = utc_now()
    await session.commit()
    await session.refresh(reaction)
    return SupportReactionResponse(
        id=reaction.id,
        from_user_id=reaction.from_user_id,
        to_user_id=reaction.to_user_id,
        circle_id=reaction.circle_id,
        reaction_type=reaction.reaction_type,
        created_at=reaction.created_at,
    )

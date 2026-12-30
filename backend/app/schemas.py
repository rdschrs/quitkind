from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


HabitType = Literal["cigarettes", "vaping", "both", "social"]
ReductionStyle = Literal["gradual", "quit_date", "social_control"]
LogType = Literal["cigarette", "vape", "resisted", "craving", "slip"]
CravingOutcome = Literal["resisted", "delayed", "smoked", "vaped", "unresolved"]
SummaryRange = Literal["day", "week", "month"]


class RegisterRequest(BaseModel):
    email: str
    password: str = Field(min_length=8)
    display_name: str = Field(min_length=1, max_length=80)
    timezone: str = "America/Vancouver"


class LoginRequest(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    display_name: str
    timezone: str
    onboarding_completed: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ProfileRequest(BaseModel):
    habit_type: HabitType
    cigarettes_baseline_per_day: float | None = Field(default=None, ge=0)
    vape_sessions_baseline_per_day: float | None = Field(default=None, ge=0)
    reduction_style: ReductionStyle = "gradual"
    has_breathing_concern: bool = False
    triggers: list[str] = Field(default_factory=list)
    character_type: str = "aero"


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: str
    habit_type: str
    cigarettes_baseline_per_day: float | None
    vape_sessions_baseline_per_day: float | None
    reduction_style: str
    has_breathing_concern: bool
    triggers: list[str]


class MeResponse(BaseModel):
    user: UserResponse
    profile: ProfileResponse | None = None
    gamification: "GamificationResponse | None" = None
    primary_circle_id: str | None = None


class CircleCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class CircleJoinRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=16)


class CircleMemberResponse(BaseModel):
    user_id: str
    display_name: str
    character_type: str
    health_score: int
    damage_level: int
    today_status: str


class CircleResponse(BaseModel):
    id: str
    name: str
    invite_code: str
    created_by: str
    created_at: datetime
    members: list[CircleMemberResponse] = Field(default_factory=list)


class QuestResponse(BaseModel):
    id: str
    quest_date: date
    quest_type: str
    target_value: float | None
    status: str
    title: str
    description: str
    completed_at: datetime | None


class LogCreateRequest(BaseModel):
    log_type: LogType
    quantity: float = Field(default=1, gt=0, le=100)
    circle_id: str | None = None
    trigger: str | None = None
    mood: str | None = None
    note: str | None = Field(default=None, max_length=500)


class LogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    circle_id: str | None
    log_type: str
    quantity: float
    trigger: str | None
    mood: str | None
    note: str | None
    logged_at: datetime


class LogCreateResponse(BaseModel):
    log: LogResponse
    gamification: "GamificationResponse"
    message: str


class SummaryResponse(BaseModel):
    range: SummaryRange
    cigarettes_logged: float
    vape_sessions_logged: float
    resisted_count: int
    craving_count: int
    estimated_cigarettes_avoided: float
    estimated_vape_sessions_avoided: float


class TimelinePointResponse(BaseModel):
    date: date
    cigarettes_logged: float
    vape_sessions_logged: float
    resisted_count: int
    craving_count: int


class CravingStartRequest(BaseModel):
    circle_id: str | None = None
    trigger: str | None = None
    rescue_action: str | None = None


class CravingResponse(BaseModel):
    id: str
    user_id: str
    circle_id: str | None
    trigger: str | None
    rescue_action: str | None
    outcome: str | None
    started_at: datetime
    resolved_at: datetime | None
    suggested_action: str | None = None


class CravingResolveRequest(BaseModel):
    outcome: CravingOutcome


class GamificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: str
    character_type: str
    health_score: int
    damage_level: int
    streak_days: int
    xp: int
    level: int
    updated_at: datetime
    state_label: str


class SupportReactionRequest(BaseModel):
    to_user_id: str
    circle_id: str
    reaction_type: Literal["cheer", "distract", "breathe", "call_me", "stay_strong"]


class SupportReactionResponse(BaseModel):
    id: str
    from_user_id: str
    to_user_id: str
    circle_id: str
    reaction_type: str
    created_at: datetime


class FeedItem(BaseModel):
    id: str
    kind: str
    actor_user_id: str
    actor_name: str
    message: str
    created_at: datetime


MeResponse.model_rebuild()
LogCreateResponse.model_rebuild()

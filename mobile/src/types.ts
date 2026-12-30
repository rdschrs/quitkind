import type { CharacterType } from "./characters";

export type HabitType = "cigarettes" | "vaping" | "both" | "social";
export type ReductionStyle = "gradual" | "quit_date" | "social_control";
export type LogType = "cigarette" | "vape" | "resisted" | "craving" | "slip";
export type { CharacterType };

export type User = {
  id: string;
  email: string;
  display_name: string;
  timezone: string;
  onboarding_completed: boolean;
  created_at: string;
};

export type Quest = {
  id: string;
  quest_date: string;
  quest_type: string;
  target_value: number | null;
  status: string;
  title: string;
  description: string;
  completed_at: string | null;
};

export type Profile = {
  user_id: string;
  habit_type: string;
  cigarettes_baseline_per_day: number | null;
  vape_sessions_baseline_per_day: number | null;
  reduction_style: string;
  has_breathing_concern: boolean;
  triggers: string[];
};

export type Gamification = {
  user_id: string;
  character_type: CharacterType | string;
  health_score: number;
  damage_level: number;
  streak_days: number;
  xp: number;
  level: number;
  updated_at: string;
  state_label: string;
};

export type CircleMember = {
  user_id: string;
  display_name: string;
  character_type: string;
  health_score: number;
  damage_level: number;
  today_status: string;
};

export type Circle = {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  members: CircleMember[];
};

export type Summary = {
  range: string;
  cigarettes_logged: number;
  vape_sessions_logged: number;
  resisted_count: number;
  craving_count: number;
  estimated_cigarettes_avoided: number;
  estimated_vape_sessions_avoided: number;
};

export type FeedItem = {
  id: string;
  kind: string;
  actor_user_id: string;
  actor_name: string;
  message: string;
  created_at: string;
};

export type AppSession = {
  token: string;
  user: User;
  profile: Profile | null;
  circle: Circle;
  quest: Quest;
  gamification: Gamification;
  summary: Summary;
  feed: FeedItem[];
};

export type MePayload = {
  user: User;
  profile: Profile | null;
  gamification: Gamification | null;
  primary_circle_id: string | null;
};

export type OnboardingPayload = {
  displayName: string;
  email: string;
  password: string;
  habitType: HabitType;
  cigarettesBaseline: number;
  vapeBaseline: number;
  reductionStyle: ReductionStyle;
  hasBreathingConcern: boolean;
  triggers: string[];
  circleMode: "create" | "join";
  circleName: string;
  inviteCode: string;
  characterType: CharacterType;
};

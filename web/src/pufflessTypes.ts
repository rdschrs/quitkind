export type HexColor = `#${string}`;

export type TabId = "home" | "rescue" | "circle" | "journey";
export type TabIconKey = "home" | "rescue" | "circle" | "journey";

export type BuddyId = "aero" | "luma" | "sway" | "flick" | "patch" | "relay" | "sprig" | "zest" | "pip";
export type CharacterType = BuddyId;
export type CharacterMood = "positive" | "steady" | "recovering";

export type CharacterStateLabels = Record<CharacterMood, string>;

export type Character = {
  id: BuddyId;
  name: string;
  role: string;
  action: string;
  phrase: string;
  actionLabel: string;
  brandJob: string;
  coreMove: string;
  catchphrase: string;
  color: HexColor;
  accent: HexColor;
  states: CharacterStateLabels;
};

export type CharacterProfile = Character;

export type CravingTriggerId =
  | "stress"
  | "boredom"
  | "alcohol"
  | "social-pressure"
  | "after-food"
  | "anxiety"
  | "habit"
  | "other";

export type CravingTrigger = {
  id: CravingTriggerId;
  label: string;
  buddyId: BuddyId;
  buddy: string;
  action: string;
  mobileAction: string;
  durationSeconds: number;
};

export type PufflessTab = {
  id: TabId;
  label: string;
  iconKey: TabIconKey;
};

export type PilotCircleMember = {
  name: string;
  buddyId: BuddyId;
  buddy: string;
  status: string;
  clarity: number;
};

export type PufflessStats = {
  clarity: number;
  haze: number;
  timeClear: number;
  delayed: number;
  streak: number;
};

export type MetricTone = "mint" | "blue" | "lime";
export type WebLogAction = "resisted" | "smoked" | "vaped";
export type LogType = "cigarette" | "vape" | "resisted" | "craving" | "slip";
export type RescueOutcome = "resisted" | "delayed" | "smoked" | "vaped" | "unresolved";
export type RescueApiOutcome = RescueOutcome;
export type RescueTimerStatus = "idle" | "running" | "paused" | "complete";

export type RescueTimerControls = {
  secondsLeft: number;
  formattedTime: string;
  progressRatio: number;
  status: RescueTimerStatus;
  isRunning: boolean;
  start: (durationSeconds?: number) => void;
  pause: () => void;
  resume: () => void;
  reset: (durationSeconds?: number) => void;
};

export type HabitType = "cigarettes" | "vaping" | "both" | "social";
export type ReductionStyle = "gradual" | "quit_date" | "social_control";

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

export type Profile = {
  user_id: string;
  habit_type: string;
  cigarettes_baseline_per_day: number | null;
  vape_sessions_baseline_per_day: number | null;
  reduction_style: string;
  has_breathing_concern: boolean;
  triggers: string[];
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

export type SummaryRange = "day" | "week" | "month";

export type TimelinePoint = {
  date: string;
  cigarettes_logged: number;
  vape_sessions_logged: number;
  resisted_count: number;
  craving_count: number;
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

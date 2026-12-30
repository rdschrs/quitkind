import type {
  BuddyId,
  Character,
  CharacterMood,
  CravingTrigger,
  CravingTriggerId,
  HexColor,
  PilotCircleMember,
  PufflessStats,
  PufflessTab,
  RescueOutcome,
  WebLogAction
} from "./pufflessTypes";

export const RESCUE_DURATION_SECONDS = 600;
export const LOCAL_RESCUE_DURATION_SECONDS = 120;
export const RESCUE_TAP_TARGET = 6;

export const pufflessColors = {
  harbor: "#172B36",
  aero: "#20C7A8",
  aeroDark: "#11846F",
  spark: "#C7EF4E",
  sun: "#FFD35A",
  coral: "#F26B5E",
  blue: "#4B8DFF",
  plum: "#755BE8",
  leaf: "#3FCF79",
  citrus: "#FFAD3F",
  berry: "#EB5EA8",
  ink: "#172B36",
  cloud: "#F5F8F2",
  paper: "#FFFDF7",
  white: "#FFFFFF",
  mist: "#DFEAE5",
  graphite: "#52616C",
  mint: "#20C7A8",
  butter: "#FFD35A",
  sky: "#4B8DFF",
  lilac: "#755BE8"
} satisfies Record<string, HexColor>;

export const characterOrder = ["aero", "sprig", "zest", "pip", "sway", "luma", "flick", "patch", "relay"] as const satisfies readonly BuddyId[];

export const webAircrewOrder = ["aero", "luma", "sway", "flick", "patch", "relay", "sprig", "zest", "pip"] as const satisfies readonly BuddyId[];

export const charactersById = {
  aero: {
    id: "aero",
    name: "Aero",
    role: "Pause pilot",
    action: "Start simple",
    phrase: "One pause is a real move.",
    actionLabel: "Start simple",
    brandJob: "Turn the day into one doable next move.",
    coreMove: "Delay, choose, continue.",
    catchphrase: "One pause is a real move.",
    color: pufflessColors.aero,
    accent: pufflessColors.spark,
    states: {
      positive: "clear",
      steady: "steady",
      recovering: "hazy"
    }
  },
  luma: {
    id: "luma",
    name: "Luma",
    role: "Win keeper",
    action: "Reward effort",
    phrase: "Tiny win logged.",
    actionLabel: "Reward effort",
    brandJob: "Celebrate effort without adding pressure.",
    coreMove: "Log the win and let it count.",
    catchphrase: "Tiny win logged.",
    color: pufflessColors.sun,
    accent: pufflessColors.citrus,
    states: {
      positive: "spark",
      steady: "warm",
      recovering: "dimmed"
    }
  },
  sway: {
    id: "sway",
    name: "Sway",
    role: "Breath coach",
    action: "Breathe now",
    phrase: "Feet down. Six slow breaths.",
    actionLabel: "Breathe now",
    brandJob: "Regulate the body before the decision.",
    coreMove: "Ride the wave for two minutes.",
    catchphrase: "Feet down. Six slow breaths.",
    color: pufflessColors.blue,
    accent: pufflessColors.aero,
    states: {
      positive: "settled",
      steady: "breathing",
      recovering: "drifting"
    }
  },
  flick: {
    id: "flick",
    name: "Flick",
    role: "Rescue spark",
    action: "Interrupt autopilot",
    phrase: "Craving wave detected.",
    actionLabel: "Interrupt autopilot",
    brandJob: "Make the craving button feel immediate.",
    coreMove: "Pick one fast replacement action.",
    catchphrase: "Craving wave detected.",
    color: pufflessColors.coral,
    accent: pufflessColors.spark,
    states: {
      positive: "cleared",
      steady: "ready",
      recovering: "cooling"
    }
  },
  patch: {
    id: "patch",
    name: "Patch",
    role: "Reset mechanic",
    action: "Choose next move",
    phrase: "Your streak bent, not broke.",
    actionLabel: "Choose next move",
    brandJob: "Turn a slip into useful data.",
    coreMove: "Log it, learn it, keep going.",
    catchphrase: "Your streak bent, not broke.",
    color: pufflessColors.plum,
    accent: pufflessColors.mist,
    states: {
      positive: "repaired",
      steady: "ready",
      recovering: "repairing"
    }
  },
  relay: {
    id: "relay",
    name: "Relay",
    role: "Circle signal",
    action: "Send quiet support",
    phrase: "Your circle is nearby.",
    actionLabel: "Send quiet support",
    brandJob: "Make private help feel nearby.",
    coreMove: "Ask for help early.",
    catchphrase: "Your circle is nearby.",
    color: pufflessColors.spark,
    accent: pufflessColors.aero,
    states: {
      positive: "crew online",
      steady: "listening",
      recovering: "signal soft"
    }
  },
  sprig: {
    id: "sprig",
    name: "Sprig",
    role: "Trigger scout",
    action: "Notice early",
    phrase: "Name it early, shrink it fast.",
    actionLabel: "Notice early",
    brandJob: "Catch triggers before they become a decision.",
    coreMove: "Name the cue, then pick the next move.",
    catchphrase: "Name it early, shrink it fast.",
    color: pufflessColors.leaf,
    accent: pufflessColors.aero,
    states: {
      positive: "dew clear",
      steady: "listening",
      recovering: "fogged"
    }
  },
  zest: {
    id: "zest",
    name: "Zest",
    role: "Replacement starter",
    action: "Swap rituals",
    phrase: "Swap the cue, keep the day.",
    actionLabel: "Swap rituals",
    brandJob: "Make a replacement action feel immediate.",
    coreMove: "Swap the cue without making it a big ceremony.",
    catchphrase: "Swap the cue, keep the day.",
    color: pufflessColors.citrus,
    accent: pufflessColors.leaf,
    states: {
      positive: "bright peel",
      steady: "ready",
      recovering: "low zest"
    }
  },
  pip: {
    id: "pip",
    name: "Pip",
    role: "Craving blocker",
    action: "Delay shield",
    phrase: "Plant a pause.",
    actionLabel: "Delay shield",
    brandJob: "Make delay feel like protection, not denial.",
    coreMove: "Plant a ten-minute pause between urge and action.",
    catchphrase: "Plant a pause.",
    color: pufflessColors.berry,
    accent: pufflessColors.spark,
    states: {
      positive: "sprouted",
      steady: "planted",
      recovering: "hazy shell"
    }
  }
} satisfies Record<BuddyId, Character>;

export const characters = webAircrewOrder.map((id) => charactersById[id]);

const legacyBuddyMap: Record<string, BuddyId> = {
  mint: "aero",
  butter: "luma",
  sky: "sway",
  coral: "flick",
  lilac: "patch",
  leaf: "sprig"
};

export function isBuddyId(value: string): value is BuddyId {
  return value in charactersById;
}

export function normalizeBuddyId(buddyId: BuddyId | string | null | undefined): BuddyId {
  if (!buddyId) return "aero";
  if (isBuddyId(buddyId)) return buddyId;
  return legacyBuddyMap[buddyId] ?? "aero";
}

export function getCharacter(buddyId: BuddyId | string | null | undefined): Character {
  return charactersById[normalizeBuddyId(buddyId)];
}

export function getCharacterByName(name: string): Character {
  return characters.find((character) => character.name === name) ?? characters[0];
}

export function getCharacterMood(healthScore: number, hazeLevel: number, stateLabel: string): CharacterMood {
  if (hazeLevel >= 2 || stateLabel === "recovering" || stateLabel === "wobbly") return "recovering";
  if (healthScore >= 80 || stateLabel === "glowing" || stateLabel === "proud") return "positive";
  return "steady";
}

export const cravingTriggers = [
  {
    id: "stress",
    label: "stress",
    buddyId: "sway",
    buddy: "Sway",
    action: "Feet down. Six slow breaths.",
    mobileAction: "Sway says: feet down, six slow breaths.",
    durationSeconds: RESCUE_DURATION_SECONDS
  },
  {
    id: "boredom",
    label: "boredom",
    buddyId: "zest",
    buddy: "Zest",
    action: "Do a two minute room reset.",
    mobileAction: "Zest says: do a 2 minute room reset.",
    durationSeconds: RESCUE_DURATION_SECONDS
  },
  {
    id: "alcohol",
    label: "alcohol",
    buddyId: "zest",
    buddy: "Zest",
    action: "Switch drinks and step outside smoke-free.",
    mobileAction: "Zest says: switch drinks and step outside smoke-free.",
    durationSeconds: RESCUE_DURATION_SECONDS
  },
  {
    id: "social-pressure",
    label: "social pressure",
    buddyId: "relay",
    buddy: "Relay",
    action: "Send the circle a quiet signal.",
    mobileAction: "Relay says: send the circle a quiet signal.",
    durationSeconds: RESCUE_DURATION_SECONDS
  },
  {
    id: "after-food",
    label: "after food",
    buddyId: "zest",
    buddy: "Zest",
    action: "Gum, water, then a five minute walk.",
    mobileAction: "Zest says: gum, water, then a 5 minute walk.",
    durationSeconds: RESCUE_DURATION_SECONDS
  },
  {
    id: "anxiety",
    label: "anxiety",
    buddyId: "sway",
    buddy: "Sway",
    action: "Breathe for sixty seconds before deciding.",
    mobileAction: "Sway says: breathe for 60 seconds before deciding.",
    durationSeconds: RESCUE_DURATION_SECONDS
  },
  {
    id: "habit",
    label: "habit",
    buddyId: "pip",
    buddy: "Pip",
    action: "Plant a ten minute pause and change rooms.",
    mobileAction: "Pip says: plant a 10 minute pause and change rooms.",
    durationSeconds: RESCUE_DURATION_SECONDS
  }
] as const satisfies readonly CravingTrigger[];

export const fallbackCravingTrigger = {
  id: "other",
  label: "other",
  buddyId: "flick",
  buddy: "Flick",
  action: "Interrupt autopilot and choose one next move.",
  mobileAction: "Flick says: interrupt autopilot and choose one next move.",
  durationSeconds: RESCUE_DURATION_SECONDS
} as const satisfies CravingTrigger;

export const allCravingTriggers = [...cravingTriggers, fallbackCravingTrigger] as const satisfies readonly CravingTrigger[];

export function getCravingTrigger(triggerId: CravingTriggerId | string | null | undefined): CravingTrigger {
  if (!triggerId) return cravingTriggers[0];
  return allCravingTriggers.find((trigger) => trigger.id === triggerId || trigger.label === triggerId) ?? cravingTriggers[0];
}

export const tabs = [
  { id: "home", label: "Home", iconKey: "home" },
  { id: "rescue", label: "Rescue", iconKey: "rescue" },
  { id: "circle", label: "Circle", iconKey: "circle" },
  { id: "journey", label: "Journey", iconKey: "journey" }
] as const satisfies readonly PufflessTab[];

export const circleMembers = [
  { name: "Mika", buddyId: "sprig", buddy: "Sprig", status: "spotted stress early", clarity: 82 },
  { name: "Jules", buddyId: "zest", buddy: "Zest", status: "swapped the break", clarity: 74 },
  { name: "Sol", buddyId: "pip", buddy: "Pip", status: "delayed ten minutes", clarity: 68 },
  { name: "Nina", buddyId: "relay", buddy: "Relay", status: "sent quiet support", clarity: 79 }
] as const satisfies readonly PilotCircleMember[];

export const initialFeed = [
  "Mika resisted a stress cue before lunch.",
  "Sol logged a craving and stayed in the run.",
  "Jules swapped one vape break for a walk."
];

export const promptSummary = [
  "Build the web app first: onboarding, home, rescue, circle, and journey.",
  "Protect the brand: shame-free, private, tiny wins, no medical promises.",
  "Keep the craving flow one-handed and available from every screen."
];

export const initialStats = {
  clarity: 78,
  haze: 1,
  timeClear: 42,
  delayed: 128,
  streak: 6
} satisfies PufflessStats;

export const weekDays = ["M", "T", "W", "T", "F", "S", "S"];

export const activeQuest = {
  title: "Delay the first automatic break.",
  description: "Water, gum, walk, or room reset. Keep it tiny.",
  status: "Active quest"
};

export const tabTitles = {
  home: "Today's tiny win",
  rescue: "Craving rescue",
  circle: "Pilot circle",
  journey: "Progress and reflection"
} satisfies Record<PufflessTab["id"], string>;

export const rescueOutcomeCopy = {
  resisted: {
    notice: "Craving cleared. That was a real win.",
    feed: "You cleared a craving wave."
  },
  delayed: {
    notice: "Delay counts. Your buddy caught their breath.",
    feed: "You delayed the urge and stayed with it."
  },
  smoked: {
    notice: "Logged. Pick your next move.",
    feed: "You logged a smoke and stayed honest."
  },
  vaped: {
    notice: "Vape logged. Still supported.",
    feed: "You logged a vape and stayed honest."
  },
  unresolved: {
    notice: "Still supported. Keep riding the wave.",
    feed: "You kept the rescue open and asked for more time."
  }
} satisfies Record<RescueOutcome, { notice: string; feed: string }>;

export const logActionCopy = {
  resisted: {
    notice: "Tiny win logged.",
    feed: "You resisted and kept the day moving."
  },
  smoked: {
    notice: "Logged. Pick your next move.",
    feed: "You logged a smoke and stayed honest."
  },
  vaped: {
    notice: "Vape logged. Still supported.",
    feed: "You logged a vape and stayed honest."
  }
} satisfies Record<WebLogAction, { notice: string; feed: string }>;

export function formatTimer(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, "0");
  const seconds = (safeSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

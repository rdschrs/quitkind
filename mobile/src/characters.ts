import { colors } from "./theme";

export type CharacterType =
  | "aero"
  | "luma"
  | "sway"
  | "flick"
  | "patch"
  | "relay"
  | "sprig"
  | "zest"
  | "pip";

export type CharacterMood = "positive" | "steady" | "recovering";

export type CharacterProfile = {
  id: CharacterType;
  name: string;
  role: string;
  actionLabel: string;
  brandJob: string;
  coreMove: string;
  catchphrase: string;
  color: string;
  accent: string;
  states: {
    positive: string;
    steady: string;
    recovering: string;
  };
};

export const characterOrder: CharacterType[] = [
  "aero",
  "sprig",
  "zest",
  "pip",
  "sway",
  "luma",
  "flick",
  "patch",
  "relay"
];

export const characters: Record<CharacterType, CharacterProfile> = {
  aero: {
    id: "aero",
    name: "Aero",
    role: "Pause pilot",
    actionLabel: "Start simple",
    brandJob: "Turn the day into one doable next move.",
    coreMove: "Delay, choose, continue.",
    catchphrase: "One pause is a real move.",
    color: colors.aero,
    accent: colors.spark,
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
    actionLabel: "Reward effort",
    brandJob: "Celebrate effort without adding pressure.",
    coreMove: "Log the win and let it count.",
    catchphrase: "Tiny win logged.",
    color: colors.sun,
    accent: colors.citrus,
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
    actionLabel: "Breathe now",
    brandJob: "Regulate the body before the decision.",
    coreMove: "Ride the wave for two minutes.",
    catchphrase: "Feet down. Six slow breaths.",
    color: colors.blue,
    accent: colors.aero,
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
    actionLabel: "Interrupt autopilot",
    brandJob: "Make the craving button feel immediate.",
    coreMove: "Pick one fast replacement action.",
    catchphrase: "Craving wave detected.",
    color: colors.coral,
    accent: colors.spark,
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
    actionLabel: "Choose next move",
    brandJob: "Turn a slip into useful data.",
    coreMove: "Log it, learn it, keep going.",
    catchphrase: "Your streak bent, not broke.",
    color: colors.plum,
    accent: colors.mist,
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
    actionLabel: "Send quiet support",
    brandJob: "Make private help feel nearby.",
    coreMove: "Ask for help early.",
    catchphrase: "Your circle is nearby.",
    color: colors.spark,
    accent: colors.aero,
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
    actionLabel: "Notice early",
    brandJob: "Catch triggers before they become a decision.",
    coreMove: "Name the cue, then pick the next move.",
    catchphrase: "Name it early, shrink it fast.",
    color: colors.leaf,
    accent: colors.aero,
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
    actionLabel: "Swap rituals",
    brandJob: "Make a replacement action feel immediate.",
    coreMove: "Swap the cue without making it a big ceremony.",
    catchphrase: "Swap the cue, keep the day.",
    color: colors.citrus,
    accent: colors.leaf,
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
    actionLabel: "Delay shield",
    brandJob: "Make delay feel like protection, not denial.",
    coreMove: "Plant a ten-minute pause between urge and action.",
    catchphrase: "Plant a pause.",
    color: colors.berry,
    accent: colors.spark,
    states: {
      positive: "sprouted",
      steady: "planted",
      recovering: "hazy shell"
    }
  }
};

const legacyCharacterMap: Record<string, CharacterType> = {
  mint: "aero",
  butter: "luma",
  sky: "sway",
  coral: "flick",
  lilac: "patch",
  leaf: "sprig"
};

export function normalizeCharacterType(characterType: CharacterType | string | null | undefined): CharacterType {
  if (!characterType) return "aero";
  if (characterType in characters) return characterType as CharacterType;
  return legacyCharacterMap[characterType] ?? "aero";
}

export function getCharacter(characterType: CharacterType | string | null | undefined) {
  return characters[normalizeCharacterType(characterType)];
}

export function getCharacterMood(healthScore: number, hazeLevel: number, stateLabel: string): CharacterMood {
  if (hazeLevel >= 2 || stateLabel === "recovering" || stateLabel === "wobbly") return "recovering";
  if (healthScore >= 80 || stateLabel === "glowing" || stateLabel === "proud") return "positive";
  return "steady";
}

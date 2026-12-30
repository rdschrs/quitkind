import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";

import { normalizeCharacterType, type CharacterType } from "../characters";

type Tone = {
  frequency: number;
  start: number;
  duration: number;
  gain: number;
};

export type UiSound = "tap" | "success" | "rescue" | "soft" | "voice";

const sampleRate = 22050;
const soundCache = new Map<string, string>();
let audioReady = false;
let soundEnabled = true;

const voiceProfiles: Record<CharacterType, { base: number; steps: number[]; gain: number }> = {
  aero: { base: 520, steps: [0, 3, 7, 10], gain: 0.28 },
  luma: { base: 610, steps: [0, 4, 7, 12], gain: 0.26 },
  sway: { base: 410, steps: [0, 2, 5, 7], gain: 0.2 },
  flick: { base: 690, steps: [0, 5, 7, 12], gain: 0.24 },
  patch: { base: 470, steps: [0, 3, 5, 8], gain: 0.22 },
  relay: { base: 580, steps: [0, 7, 9, 12], gain: 0.23 },
  sprig: { base: 540, steps: [0, 3, 5, 7], gain: 0.23 },
  zest: { base: 660, steps: [0, 4, 7, 12], gain: 0.22 },
  pip: { base: 720, steps: [0, 2, 7, 9], gain: 0.2 }
};

export function setPufflessSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function isPufflessSoundEnabled() {
  return soundEnabled;
}

export async function playUiSound(sound: UiSound = "tap") {
  if (!soundEnabled) return;

  const tonesBySound: Record<UiSound, Tone[]> = {
    tap: [
      { frequency: 420, start: 0, duration: 0.06, gain: 0.16 },
      { frequency: 620, start: 0.045, duration: 0.065, gain: 0.09 }
    ],
    success: [
      { frequency: 520, start: 0, duration: 0.08, gain: 0.16 },
      { frequency: 780, start: 0.08, duration: 0.11, gain: 0.13 },
      { frequency: 1040, start: 0.18, duration: 0.13, gain: 0.09 }
    ],
    rescue: [
      { frequency: 290, start: 0, duration: 0.11, gain: 0.12 },
      { frequency: 390, start: 0.105, duration: 0.16, gain: 0.1 }
    ],
    soft: [{ frequency: 360, start: 0, duration: 0.12, gain: 0.1 }],
    voice: [{ frequency: 520, start: 0, duration: 0.08, gain: 0.11 }]
  };

  const haptic =
    sound === "success"
      ? Haptics.NotificationFeedbackType.Success
      : sound === "rescue"
        ? Haptics.NotificationFeedbackType.Warning
        : null;

  try {
    if (haptic) {
      void Haptics.notificationAsync(haptic);
    } else {
      void Haptics.selectionAsync();
    }
  } catch {
    // Audio still works when haptics are unavailable.
  }

  await playTones(`ui-${sound}`, tonesBySound[sound]);
}

export async function playCharacterVoice(characterType: CharacterType | string) {
  if (!soundEnabled) return;
  const character = normalizeCharacterType(characterType);
  const profile = voiceProfiles[character];
  const tones: Tone[] = Array.from({ length: 6 }).map((_, index) => {
    const step = profile.steps[(index * 2 + character.length) % profile.steps.length];
    return {
      frequency: profile.base * Math.pow(2, step / 12),
      start: index * 0.075,
      duration: 0.055 + (index % 2) * 0.022,
      gain: profile.gain
    };
  });

  try {
    void Haptics.selectionAsync();
  } catch {
    // Keep babble optional on devices without haptics.
  }

  await playTones(`voice-${character}`, tones);
}

async function configureAudio() {
  if (audioReady) return;
  audioReady = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false
    });
  } catch {
    audioReady = false;
  }
}

async function playTones(cacheKey: string, tones: Tone[]) {
  try {
    await configureAudio();
    const uri = soundCache.get(cacheKey) ?? createWavDataUri(tones);
    soundCache.set(cacheKey, uri);
    const player = createAudioPlayer(uri, { updateInterval: 1000, keepAudioSessionActive: false });
    player.volume = 0.42;
    player.play();
    setTimeout(() => {
      try {
        player.remove();
      } catch {
        // The player may already be released by the platform.
      }
    }, 900);
  } catch {
    // Sound effects are a delight layer, never a blocker for core flows.
  }
}

function createWavDataUri(tones: Tone[]) {
  const duration = Math.max(...tones.map((tone) => tone.start + tone.duration)) + 0.04;
  const samples = Math.ceil(duration * sampleRate);
  const dataBytes = samples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeText(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(view, 8, "WAVE");
  writeText(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  for (let sample = 0; sample < samples; sample += 1) {
    const time = sample / sampleRate;
    let value = 0;

    for (const tone of tones) {
      const local = time - tone.start;
      if (local < 0 || local > tone.duration) continue;
      const progress = local / tone.duration;
      const envelope = Math.sin(Math.PI * progress);
      const vibrato = Math.sin(local * Math.PI * 22) * 5;
      value += Math.sin(2 * Math.PI * (tone.frequency + vibrato) * local) * envelope * tone.gain;
    }

    view.setInt16(44 + sample * 2, Math.max(-1, Math.min(1, value)) * 0x7fff, true);
  }

  return `data:audio/wav;base64,${bytesToBase64(new Uint8Array(buffer))}`;
}

function writeText(view: DataView, offset: number, text: string) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return globalThis.btoa(binary);
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import { BuddyCharacter } from "./BuddyCharacter";
import { colors, radii, spacing } from "../theme";
import { playCharacterVoice, playUiSound } from "../utils/sound";

type Props = {
  completed: boolean;
  selectedTrigger: string;
  onComplete: () => void;
};

const tapsNeeded = 6;

export function CravingMiniGame({ completed, selectedTrigger, onComplete }: Props) {
  const [taps, setTaps] = useState(0);
  const breath = useRef(new Animated.Value(0)).current;
  const tapPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          duration: 2100,
          easing: Easing.inOut(Easing.quad),
          toValue: 1,
          useNativeDriver: true
        }),
        Animated.timing(breath, {
          duration: 1900,
          easing: Easing.inOut(Easing.quad),
          toValue: 0,
          useNativeDriver: true
        })
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [breath]);

  useEffect(() => {
    if (!completed) {
      setTaps(0);
    }
  }, [completed, selectedTrigger]);

  const remaining = Math.max(0, tapsNeeded - taps);
  const helperText = useMemo(() => {
    if (completed) return "Wave cleared. Decide from calm.";
    if (remaining === 1) return "One more tap to finish the pause.";
    return `${remaining} taps to clear this round.`;
  }, [completed, remaining]);

  function handleTap() {
    if (completed) {
      void playCharacterVoice("pip");
      return;
    }

    void playUiSound("soft");
    void playCharacterVoice(taps % 2 === 0 ? "pip" : "sway");
    tapPulse.setValue(0);
    Animated.sequence([
      Animated.timing(tapPulse, {
        duration: 120,
        easing: Easing.out(Easing.quad),
        toValue: 1,
        useNativeDriver: true
      }),
      Animated.timing(tapPulse, {
        duration: 240,
        easing: Easing.out(Easing.quad),
        toValue: 0,
        useNativeDriver: true
      })
    ]).start();

    setTaps((current) => {
      if (current >= tapsNeeded) return current;
      const next = current + 1;
      if (next >= tapsNeeded) {
        setTimeout(() => {
          void playUiSound("success");
          onComplete();
        }, 120);
      }
      return next;
    });
  }

  const breathStyle = {
    opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [0.26, 0.58] }),
    transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.1] }) }]
  };

  const tapStyle = {
    opacity: tapPulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.42] }),
    transform: [{ scale: tapPulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.22] }) }]
  };

  return (
    <View style={styles.card}>
      <View style={styles.copy}>
        <Text style={styles.kicker}>{completed ? "Pip has the gate" : "Pip pause ring"}</Text>
        <Text style={styles.title}>{completed ? "Nice. The urge moved." : "Tap with the breath"}</Text>
        <Text style={styles.body}>Trigger: {selectedTrigger}. Keep the rhythm simple and one-handed.</Text>
      </View>

      <Pressable
        accessibilityHint="Tap six times with the breathing ring to finish the round."
        accessibilityLabel="Pip pause ring mini-game"
        accessibilityRole="button"
        onPress={handleTap}
        style={({ pressed }) => [styles.stage, pressed && styles.stagePressed]}
      >
        <Animated.View style={[styles.breathRing, breathStyle]} />
        <Animated.View style={[styles.tapRing, tapStyle]} />
        <BuddyCharacter
          characterType={completed ? "pip" : "sway"}
          damageLevel={0}
          healthScore={completed ? 92 : 78}
          interactive={false}
          size={88}
          stateLabel={completed ? "glowing" : "steady"}
        />
      </Pressable>

      <View style={styles.progressRow}>
        {Array.from({ length: tapsNeeded }, (_, index) => (
          <View key={index} style={[styles.progressDot, index < taps && styles.progressDotActive]} />
        ))}
      </View>
      <Text style={styles.helper}>{helperText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    backgroundColor: colors.cloud,
    borderColor: colors.mist,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
    width: "100%"
  },
  copy: {
    alignItems: "center",
    gap: 3
  },
  kicker: {
    color: colors.berry,
    fontSize: 12,
    fontWeight: "900"
  },
  title: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center"
  },
  body: {
    color: colors.graphite,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center"
  },
  stage: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: 88,
    borderWidth: 1,
    height: 126,
    justifyContent: "center",
    overflow: "hidden",
    width: 126
  },
  stagePressed: {
    opacity: 0.86
  },
  breathRing: {
    backgroundColor: "rgba(75,141,255,0.18)",
    borderColor: "rgba(32,199,168,0.32)",
    borderRadius: 90,
    borderWidth: 2,
    height: 112,
    position: "absolute",
    width: 112
  },
  tapRing: {
    backgroundColor: "rgba(235,94,168,0.16)",
    borderRadius: 90,
    height: 116,
    position: "absolute",
    width: 116
  },
  progressRow: {
    flexDirection: "row",
    gap: spacing.xs
  },
  progressDot: {
    backgroundColor: colors.mist,
    borderRadius: radii.pill,
    height: 8,
    width: 18
  },
  progressDotActive: {
    backgroundColor: colors.berry
  },
  helper: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900",
    textAlign: "center"
  }
});

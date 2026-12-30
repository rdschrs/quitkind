import { useEffect, useMemo, useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { getCharacter, getCharacterMood, normalizeCharacterType } from "../characters";
import type { CharacterType } from "../types";
import { colors } from "../theme";
import { playCharacterVoice } from "../utils/sound";

type Props = {
  characterType: CharacterType | string;
  healthScore: number;
  damageLevel: number;
  stateLabel: string;
  interactive?: boolean;
  size?: number;
};

export function BuddyCharacter({
  characterType,
  healthScore,
  damageLevel,
  stateLabel,
  interactive = true,
  size = 156
}: Props) {
  const normalizedType = normalizeCharacterType(characterType);
  const character = getCharacter(normalizedType);
  const mood = getCharacterMood(healthScore, damageLevel, stateLabel);
  const motion = useRef(new Animated.Value(0)).current;
  const glow = mood === "positive";
  const hazeOpacity = Math.min(0.36, damageLevel * 0.075);

  useEffect(() => {
    motion.setValue(0);
    const duration = mood === "recovering" ? 3600 : glow ? 1900 : 5200;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(motion, {
          duration,
          toValue: 1,
          useNativeDriver: true
        }),
        Animated.timing(motion, {
          duration,
          toValue: 0,
          useNativeDriver: true
        })
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [glow, mood, motion]);

  const animatedStyle = useMemo(
    () => ({
      opacity: mood === "recovering" ? motion.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) : 1,
      transform: [
        {
          translateY: motion.interpolate({
            inputRange: [0, 1],
            outputRange: [0, mood === "positive" ? -5 : -3]
          })
        },
        {
          scale: motion.interpolate({
            inputRange: [0, 1],
            outputRange: [1, mood === "positive" ? 1.055 : 1.025]
          })
        }
      ]
    }),
    [mood, motion]
  );

  function speak() {
    void playCharacterVoice(normalizedType);
  }

  const content = (
    <>
      {glow ? <View style={[styles.aura, { height: size * 0.96, width: size * 0.96 }]} /> : null}
      <Animated.View style={[styles.animatedMascot, animatedStyle]}>
        <Svg height={size} viewBox="0 0 148 148" width={size}>
          <Ellipse cx="74" cy="130" fill={colors.harbor} opacity="0.13" rx="42" ry="8" />
          <MascotShape characterType={normalizedType} color={character.color} accent={character.accent} />
          <Face mood={mood} />
          {damageLevel > 0 ? <Haze opacity={hazeOpacity} /> : null}
        </Svg>
      </Animated.View>
    </>
  );

  if (!interactive) {
    return <View style={[styles.stage, { height: size, width: size }]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityLabel={`${character.name}, ${character.role}. ${character.catchphrase}`}
      accessibilityRole="button"
      onPress={speak}
      style={[styles.stage, { height: size, width: size }]}
    >
      {content}
    </Pressable>
  );
}

function MascotShape({
  characterType,
  color,
  accent
}: {
  characterType: CharacterType;
  color: string;
  accent: string;
}) {
  switch (characterType) {
    case "luma":
      return (
        <G>
          <Circle cx="76" cy="30" fill={color} opacity="0.86" r="18" stroke={shade(color)} strokeWidth="3" />
          <Rect fill={color} height="82" rx="30" stroke={shade(color)} strokeWidth="3" width="74" x="37" y="36" />
          <Circle cx="106" cy="49" fill={accent} opacity="0.62" r="8" />
        </G>
      );
    case "sway":
      return (
        <G>
          <Path d="M35 72C35 42 53 27 75 27C101 27 118 47 116 78C114 111 90 124 62 118C44 114 35 96 35 72Z" fill={color} stroke={shade(color)} strokeWidth="3" />
          <Circle cx="41" cy="96" fill={accent} opacity="0.16" r="9" />
          <Circle cx="111" cy="58" fill={accent} opacity="0.14" r="8" />
        </G>
      );
    case "flick":
      return (
        <G>
          <Path d="M88 14L120 53L90 52Z" fill={accent} />
          <Path d="M33 72C33 42 51 27 76 27C104 27 122 48 117 82C112 111 88 123 61 117C43 113 33 96 33 72Z" fill={color} stroke={shade(color)} strokeWidth="3" />
        </G>
      );
    case "patch":
      return (
        <G>
          <Circle cx="106" cy="45" fill={accent} opacity="0.5" r="10" />
          <Circle cx="112" cy="41" fill={color} opacity="0.22" r="4" />
          <Path d="M31 70C31 43 51 26 75 29C104 32 119 50 114 82C109 112 86 122 61 117C42 113 31 95 31 70Z" fill={color} stroke={shade(color)} strokeWidth="3" />
        </G>
      );
    case "relay":
      return (
        <G>
          <Path d="M51 28C56 8 94 8 99 29" fill="none" stroke={colors.mist} strokeLinecap="round" strokeWidth="4" />
          <Circle cx="76" cy="18" fill={accent} r="8" />
          <Path d="M36 74C36 42 54 28 76 28C102 28 117 48 113 82C109 113 88 122 62 118C46 114 36 96 36 74Z" fill={color} stroke={shade(color)} strokeWidth="3" />
        </G>
      );
    case "sprig":
      return (
        <G>
          <Rect fill={colors.harbor} height="32" opacity="0.22" rx="4" transform="rotate(17 76 20)" width="7" x="72" y="4" />
          <Path d="M91 26C111 25 118 39 107 50C95 51 86 44 91 26Z" fill={accent} opacity="0.36" stroke={shade(accent)} strokeWidth="2" />
          <Path d="M75 27C108 27 121 52 111 85C102 115 75 126 51 113C28 101 27 67 46 45C54 35 63 29 75 27Z" fill={color} stroke={shade(color)} strokeWidth="3" />
        </G>
      );
    case "zest":
      return (
        <G>
          <Path d="M83 20C105 20 114 34 101 48C86 49 78 39 83 20Z" fill={accent} />
          <Path d="M38 61C38 38 54 29 75 29C96 29 111 39 111 61V95C111 111 100 120 75 120C50 120 38 111 38 95Z" fill={color} stroke={shade(color)} strokeWidth="3" />
        </G>
      );
    case "pip":
      return (
        <G>
          <Path d="M60 18C72 4 91 11 87 31C75 35 65 31 60 18Z" fill={accent} />
          <Path d="M34 73C34 44 53 28 76 28C104 28 120 50 114 83C108 113 87 124 61 118C43 114 34 97 34 73Z" fill={color} stroke={shade(color)} strokeWidth="3" />
          <Circle cx="101" cy="51" fill={accent} opacity="0.22" r="5" />
          <Circle cx="113" cy="65" fill={accent} opacity="0.16" r="4" />
        </G>
      );
    case "aero":
    default:
      return (
        <G>
          <Path d="M89 20C109 21 118 37 105 52C91 52 83 42 89 20Z" fill={accent} />
          <Path d="M75 27C105 27 122 50 115 83C108 112 84 124 58 117C34 111 26 82 37 56C45 37 58 27 75 27Z" fill={color} stroke={shade(color)} strokeWidth="3" />
        </G>
      );
  }
}

function Face({ mood }: { mood: "positive" | "steady" | "recovering" }) {
  const eyeY = mood === "recovering" ? 61 : 57;
  const mouthPath =
    mood === "recovering"
      ? "M62 79C68 82 80 82 86 79"
      : mood === "positive"
        ? "M58 75C64 87 84 87 91 75"
        : "M60 76C66 84 82 84 88 76";

  return (
    <G>
      <Circle cx="61" cy={eyeY} fill={colors.harbor} r="5" />
      <Circle cx="87" cy={eyeY} fill={colors.harbor} r="5" />
      <Path d={mouthPath} fill="none" stroke={colors.harbor} strokeLinecap="round" strokeWidth="4" />
    </G>
  );
}

function Haze({ opacity }: { opacity: number }) {
  return (
    <G opacity={opacity}>
      <Circle cx="42" cy="42" fill={colors.graphite} r="6" />
      <Circle cx="112" cy="76" fill={colors.graphite} r="5" />
      <Circle cx="55" cy="108" fill={colors.graphite} r="4" />
      <Circle cx="100" cy="32" fill={colors.graphite} r="3" />
    </G>
  );
}

function shade(hex: string) {
  const stripped = hex.replace("#", "");
  const value = Number.parseInt(stripped, 16);
  const red = Math.max(0, ((value >> 16) & 255) - 32);
  const green = Math.max(0, ((value >> 8) & 255) - 32);
  const blue = Math.max(0, (value & 255) - 32);
  return `rgb(${red}, ${green}, ${blue})`;
}

const styles = StyleSheet.create({
  stage: {
    alignItems: "center",
    justifyContent: "center"
  },
  animatedMascot: {
    alignItems: "center",
    justifyContent: "center"
  },
  aura: {
    backgroundColor: "rgba(199,239,78,0.18)",
    borderRadius: 999,
    position: "absolute"
  }
});

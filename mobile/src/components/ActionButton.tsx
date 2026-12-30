import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../theme";
import { playUiSound, type UiSound } from "../utils/sound";

type Props = {
  label: string;
  icon?: ReactNode;
  tone?: "mint" | "coral" | "butter" | "ink" | "light";
  sound?: UiSound;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
};

const toneStyles = {
  mint: { backgroundColor: colors.mint, text: colors.ink, border: colors.mint },
  coral: { backgroundColor: colors.coral, text: colors.white, border: colors.coral },
  butter: { backgroundColor: colors.butter, text: colors.ink, border: colors.butter },
  ink: { backgroundColor: colors.ink, text: colors.white, border: colors.ink },
  light: { backgroundColor: colors.white, text: colors.ink, border: colors.mist }
};

export function ActionButton({
  label,
  icon,
  tone = "mint",
  sound,
  disabled = false,
  loading = false,
  onPress
}: Props) {
  const selectedTone = toneStyles[tone];
  const buttonSound = sound ?? (tone === "coral" ? "rescue" : tone === "butter" ? "success" : "tap");
  const inactive = disabled || loading;

  function handlePress() {
    void playUiSound(buttonSound);
    onPress();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: inactive }}
      disabled={inactive}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: selectedTone.backgroundColor,
          borderColor: selectedTone.border,
          opacity: inactive ? 0.55 : pressed ? 0.82 : 1
        }
      ]}
    >
      {loading ? (
        <ActivityIndicator color={selectedTone.text} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text style={[styles.label, { color: selectedTone.text }]} numberOfLines={2}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  content: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center"
  },
  label: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center"
  }
});

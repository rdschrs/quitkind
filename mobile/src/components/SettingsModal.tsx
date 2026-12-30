import { Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Volume2, VolumeX, X } from "lucide-react-native";

import { ActionButton } from "./ActionButton";
import { colors, radii, spacing } from "../theme";
import { playUiSound } from "../utils/sound";

type Props = {
  visible: boolean;
  soundEnabled: boolean;
  onSoundEnabledChange: (enabled: boolean) => void;
  onLogout: () => void;
  onClose: () => void;
};

export function SettingsModal({ visible, soundEnabled, onSoundEnabledChange, onClose, onLogout }: Props) {
  function updateSound(value: boolean) {
    onSoundEnabledChange(value);
    if (value) {
      void playUiSound("success");
    }
  }

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>Settings</Text>
              <Text style={styles.title}>Puffless feel</Text>
            </View>
            <Pressable accessibilityLabel="Close settings" accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
              <X color={colors.ink} size={21} />
            </Pressable>
          </View>

          <View style={styles.row}>
            <View style={styles.iconBubble}>
              {soundEnabled ? <Volume2 color={colors.ink} size={22} /> : <VolumeX color={colors.ink} size={22} />}
            </View>
            <View style={styles.copy}>
              <Text style={styles.rowTitle}>Sound and buddy voices</Text>
              <Text style={styles.rowText}>Buttons, tiny wins, and character voices.</Text>
            </View>
            <Switch
              accessibilityLabel="Toggle Puffless sounds"
              onValueChange={updateSound}
              thumbColor={soundEnabled ? colors.white : colors.graphite}
              trackColor={{ false: colors.mist, true: colors.aero }}
              value={soundEnabled}
            />
          </View>

          <Text style={styles.note}>Haptics stay gentle and follow the same switch where the device allows it.</Text>
          <ActionButton label="Log out" tone="light" onPress={onLogout} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    alignItems: "center",
    backgroundColor: "rgba(23,43,54,0.32)",
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg
  },
  sheet: {
    backgroundColor: colors.paper,
    borderRadius: radii.lg,
    gap: spacing.lg,
    padding: spacing.lg,
    width: "100%"
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  eyebrow: {
    color: colors.aeroDark,
    fontSize: 13,
    fontWeight: "900"
  },
  title: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 2
  },
  closeButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    height: 44,
    justifyContent: "center",
    width: 44
  },
  row: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md
  },
  iconBubble: {
    alignItems: "center",
    backgroundColor: colors.cloud,
    borderRadius: radii.md,
    height: 46,
    justifyContent: "center",
    width: 46
  },
  copy: {
    flex: 1
  },
  rowTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "900"
  },
  rowText: {
    color: colors.graphite,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 2
  },
  note: {
    color: colors.graphite,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19
  }
});

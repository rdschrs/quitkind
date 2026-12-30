import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ApiError, api } from "../api/client";
import { ActionButton } from "../components/ActionButton";
import { BuddyCharacter } from "../components/BuddyCharacter";
import { CravingMiniGame } from "../components/CravingMiniGame";
import { getCharacter } from "../characters";
import { colors, radii, shadows, spacing } from "../theme";

type Props = {
  visible: boolean;
  token: string;
  circleId: string;
  onAuthExpired: () => void;
  onClose: () => void;
  onResolved: () => void;
};

const triggers = ["stress", "boredom", "alcohol", "social pressure", "after food", "anxiety", "habit", "other"];

const actions: Record<string, string> = {
  stress: "Feet down. Six slow breaths.",
  boredom: "Do a two minute room reset.",
  alcohol: "Switch drinks and step outside smoke-free.",
  "social pressure": "Send the circle a quiet signal.",
  "after food": "Gum, water, then a five minute walk.",
  anxiety: "Breathe for sixty seconds before deciding.",
  habit: "Plant a ten minute pause and change rooms.",
  other: "Interrupt autopilot and choose one next move."
};

const actionBuddies: Record<string, string> = {
  stress: "sway",
  boredom: "zest",
  alcohol: "zest",
  "social pressure": "relay",
  "after food": "zest",
  anxiety: "sway",
  habit: "pip",
  other: "flick"
};

export function CravingModal({ visible, token, circleId, onAuthExpired, onClose, onResolved }: Props) {
  const [selectedTrigger, setSelectedTrigger] = useState("stress");
  const [cravingId, setCravingId] = useState<string | null>(null);
  const [suggestedAction, setSuggestedAction] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [miniGameComplete, setMiniGameComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isLocalRescue = cravingId === "local";
  const selectedBuddy = actionBuddies[selectedTrigger] ?? "flick";
  const selectedBuddyProfile = getCharacter(selectedBuddy);
  const previewAction = actions[selectedTrigger];

  const timerText = useMemo(() => {
    const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
    const seconds = (secondsLeft % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  }, [secondsLeft]);

  useEffect(() => {
    if (!visible || cravingId === null) return undefined;
    const interval = setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cravingId, visible]);

  useEffect(() => {
    if (!visible) {
      setCravingId(null);
      setSuggestedAction(null);
      setSecondsLeft(600);
      setMiniGameComplete(false);
      setNotice(null);
      setError(null);
    }
  }, [visible]);

  async function startRescue() {
    setLoading(true);
    setMiniGameComplete(false);
    setNotice(null);
    setError(null);
    try {
      const response = await api.startCraving(token, circleId, selectedTrigger, actions[selectedTrigger]);
      setCravingId(response.id);
      setSuggestedAction(response.suggested_action ?? actions[selectedTrigger]);
      setSecondsLeft(600);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setError("Your session expired. Sign back in to start a tracked rescue.");
        await onAuthExpired();
        onClose();
        return;
      }

      if (caught instanceof ApiError && !caught.isNetworkError) {
        setError(caught.detail);
        return;
      }

      setCravingId("local");
      setSuggestedAction(actions[selectedTrigger]);
      setSecondsLeft(120);
      setNotice("Offline rescue started on this phone. The timer and pause round still work while the API is unreachable.");
    } finally {
      setLoading(false);
    }
  }

  async function resolve(outcome: "resisted" | "delayed" | "smoked" | "vaped" | "unresolved") {
    if (!cravingId) return;
    setLoading(true);
    setError(null);
    if (isLocalRescue) {
      setLoading(false);
      onClose();
      return;
    }
    try {
      await api.resolveCraving(token, cravingId, outcome);
      await onResolved();
      onClose();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setError("Your session expired. Sign back in to finish the rescue.");
        await onAuthExpired();
        onClose();
        return;
      }

      setError(caught instanceof ApiError ? caught.detail : caught instanceof Error ? caught.message : "Could not resolve craving.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, cravingId && styles.eyebrowActive]}>
              {cravingId ? "Ride the wave" : "Craving rescue"}
            </Text>
            <Text style={styles.title}>{cravingId ? timerText : "Start a calm rescue."}</Text>
          </View>
          <Pressable accessibilityLabel="Close craving rescue" accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.scroller} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {cravingId ? (
            <View style={styles.rescuePanel}>
              <View style={styles.rescueBuddyStage}>
                <View style={styles.breathHalo} />
                <BuddyCharacter
                  characterType={selectedBuddy}
                  healthScore={82}
                  damageLevel={0}
                  stateLabel="steady"
                  interactive={false}
                  size={118}
                />
              </View>
              <Text style={styles.rescueKicker}>{selectedBuddyProfile.name} says</Text>
              <Text style={styles.rescueTitle}>{suggestedAction}</Text>
              <Text style={styles.rescueCopy}>
                {isLocalRescue
                  ? "This rescue is running on your phone. Resolve it when the wave settles."
                  : "Your circle gets a quiet support signal. You can resolve now or ride the timer."}
              </Text>
              <CravingMiniGame
                completed={miniGameComplete}
                selectedTrigger={selectedTrigger}
                onComplete={() => setMiniGameComplete(true)}
              />
            </View>
          ) : (
            <View style={styles.preRescueStack}>
              <View style={styles.preRescueHero}>
                <BuddyCharacter characterType="flick" healthScore={70} damageLevel={0} stateLabel="steady" size={108} />
                <View style={styles.preRescueCopy}>
                  <Text style={styles.preRescueTitle}>{getCharacter("flick").catchphrase}</Text>
                  <Text style={styles.rescueCopy}>Choose one cue. Puffless gives you one small move.</Text>
                </View>
              </View>
              <View style={styles.triggerGrid}>
                {triggers.map((trigger) => (
                  <Pressable
                    accessibilityHint={`Choose ${trigger} as the craving trigger.`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: selectedTrigger === trigger }}
                    key={trigger}
                    onPress={() => setSelectedTrigger(trigger)}
                    style={[styles.triggerChip, selectedTrigger === trigger && styles.triggerChipActive]}
                  >
                    <Text style={[styles.triggerChipLabel, selectedTrigger === trigger && styles.triggerChipLabelActive]}>
                      {trigger}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.previewCard}>
                <Text style={styles.previewKicker}>Next move</Text>
                <Text style={styles.previewTitle}>{previewAction}</Text>
                <Text style={styles.previewBody}>
                  {selectedBuddyProfile.name} will guide this rescue, and Puffless will keep the action small enough to do under stress.
                </Text>
              </View>
            </View>
          )}

          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          {cravingId ? (
            <>
              <ActionButton loading={loading} label="I resisted" tone="mint" sound="success" onPress={() => resolve("resisted")} />
              <ActionButton loading={loading} label="I delayed" tone="butter" sound="success" onPress={() => resolve("delayed")} />
              <ActionButton loading={loading} label="I smoked" tone="light" onPress={() => resolve("smoked")} />
              <ActionButton loading={loading} label="I vaped" tone="light" onPress={() => resolve("vaped")} />
              <ActionButton loading={loading} label="Need more time" tone="coral" sound="rescue" onPress={() => resolve("unresolved")} />
            </>
          ) : (
            <ActionButton loading={loading} label="Start 10 min rescue" tone="coral" sound="rescue" onPress={startRescue} />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.cloud,
    flex: 1,
    padding: spacing.lg
  },
  scroller: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: spacing.xl
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
    paddingTop: spacing.lg
  },
  eyebrow: {
    color: colors.coral,
    fontSize: 14,
    fontWeight: "900"
  },
  eyebrowActive: {
    color: colors.blue,
    textTransform: "uppercase"
  },
  title: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: "900",
    marginTop: 2
  },
  closeButton: {
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  closeText: {
    color: colors.ink,
    fontWeight: "900"
  },
  triggerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  preRescueStack: {
    gap: spacing.lg
  },
  preRescueHero: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.mist,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
    ...shadows.card
  },
  preRescueCopy: {
    flex: 1,
    gap: spacing.xs
  },
  preRescueTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 23
  },
  triggerChip: {
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  triggerChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink
  },
  triggerChipLabel: {
    color: colors.graphite,
    fontSize: 15,
    fontWeight: "900"
  },
  triggerChipLabelActive: {
    color: colors.white
  },
  previewCard: {
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md
  },
  previewKicker: {
    color: colors.aeroDark,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  previewTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900"
  },
  previewBody: {
    color: colors.graphite,
    fontSize: 14,
    lineHeight: 20
  },
  rescuePanel: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderRadius: radii.lg,
    borderColor: colors.mist,
    borderWidth: 1,
    gap: spacing.md,
    overflow: "hidden",
    padding: spacing.lg,
    ...shadows.card
  },
  rescueBuddyStage: {
    alignItems: "center",
    height: 148,
    justifyContent: "center",
    width: 148
  },
  breathHalo: {
    backgroundColor: "rgba(75,141,255,0.18)",
    borderRadius: radii.pill,
    height: 136,
    position: "absolute",
    width: 136
  },
  rescueKicker: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  rescueTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center"
  },
  rescueCopy: {
    color: colors.graphite,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center"
  },
  error: {
    color: colors.coral,
    fontWeight: "800",
    marginTop: spacing.md
  },
  notice: {
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.graphite,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
    marginTop: spacing.md,
    padding: spacing.md
  },
  footer: {
    gap: spacing.sm,
    marginTop: "auto",
    paddingTop: spacing.lg
  }
});

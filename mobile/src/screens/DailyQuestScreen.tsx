import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Cigarette, HeartHandshake, LifeBuoy, Settings, ShieldCheck, Wind } from "lucide-react-native";

import { ActionButton } from "../components/ActionButton";
import { BuddyCharacter } from "../components/BuddyCharacter";
import { SettingsModal } from "../components/SettingsModal";
import { getCharacter, type CharacterType } from "../characters";
import { colors, radii, shadows, spacing } from "../theme";
import type { AppSession, LogType } from "../types";
import { CravingModal } from "./CravingModal";

type Props = {
  session: AppSession;
  busy: boolean;
  error: string | null;
  soundEnabled: boolean;
  onLog: (logType: LogType) => void;
  onAuthExpired: () => void;
  onLogout: () => void;
  onRefresh: () => void;
  onSoundEnabledChange: (enabled: boolean) => void;
};

export function DailyQuestScreen({
  session,
  busy,
  error,
  soundEnabled,
  onLog,
  onAuthExpired,
  onLogout,
  onRefresh,
  onSoundEnabledChange
}: Props) {
  const [cravingVisible, setCravingVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const { gamification, quest, circle, summary, feed } = session;
  const activeCharacter = getCharacter(gamification.character_type);
  const questComplete = quest.status === "completed";
  const clarityProgress = Math.max(0, Math.min(100, gamification.health_score));
  const hazeProgress = Math.max(8, 100 - gamification.damage_level * 20);
  const clearSwaps =
    summary.estimated_cigarettes_avoided + summary.estimated_vape_sessions_avoided;

  return (
    <View style={styles.root}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={busy} onRefresh={onRefresh} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>Puffless</Text>
            <Text style={styles.title}>Today's tiny win</Text>
          </View>
          <View style={styles.headerActions}>
            <View style={styles.invitePill}>
              <Text style={styles.inviteLabel}>Code</Text>
              <Text style={styles.inviteCode}>{circle.invite_code}</Text>
            </View>
            <Pressable
              accessibilityLabel="Start craving rescue"
              accessibilityRole="button"
              onPress={() => setCravingVisible(true)}
              style={({ pressed }) => [styles.headerRescueButton, pressed && styles.headerRescueButtonPressed]}
            >
              <LifeBuoy color={colors.white} size={20} />
            </Pressable>
            <Pressable
              accessibilityLabel="Open settings"
              accessibilityRole="button"
              onPress={() => setSettingsVisible(true)}
              style={({ pressed }) => [styles.settingsButton, pressed && styles.settingsButtonPressed]}
            >
              <Settings color={colors.ink} size={22} />
            </Pressable>
          </View>
        </View>

        <View style={styles.heroPanel}>
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>{questComplete ? "Tiny win logged" : "Today's tiny win"}</Text>
            <Text style={styles.heroTitle}>{questComplete ? "Tiny win logged." : quest.title}</Text>
            <Text style={styles.heroText}>{quest.description}</Text>
            <Text style={styles.questStatus}>
              {questComplete ? `${activeCharacter.name} counted the effort.` : activeCharacter.catchphrase}
            </Text>
            <View style={styles.heroActions}>
              <ActionButton
                icon={<ShieldCheck color={colors.ink} size={19} />}
                label={questComplete ? "Add another win" : "I resisted"}
                loading={busy}
                sound="success"
                onPress={() => onLog("resisted")}
              />
              <ActionButton
                icon={<LifeBuoy color={colors.white} size={19} />}
                label="I am craving"
                tone="coral"
                loading={busy}
                sound="rescue"
                onPress={() => setCravingVisible(true)}
              />
            </View>
          </View>
          <View style={styles.heroCharacter}>
            <BuddyCharacter
              characterType={gamification.character_type}
              healthScore={gamification.health_score}
              damageLevel={gamification.damage_level}
              stateLabel={gamification.state_label}
              size={132}
            />
            <Text style={styles.characterKicker}>{activeCharacter.name}</Text>
            <Text style={styles.characterRole}>{activeCharacter.actionLabel}</Text>
          </View>
        </View>

        <View style={styles.metricGrid}>
          <ProgressMetric
            helper="Arcade momentum"
            label="Clarity"
            progress={clarityProgress}
            tone={colors.mint}
            value={`${gamification.health_score}%`}
          />
          <ProgressMetric
            helper={`Haze ${gamification.damage_level}/5`}
            label="Haze level"
            progress={hazeProgress}
            tone={colors.blue}
            value={getHazeLabel(gamification.damage_level)}
          />
          <ProgressMetric
            helper={`${gamification.xp} XP`}
            label="Level"
            progress={Math.min(100, gamification.level * 12)}
            tone={colors.spark}
            value={`${gamification.level}`}
          />
        </View>

        <View style={styles.quickLogSection}>
          <View>
            <Text style={styles.sectionEyebrow}>Quick log</Text>
            <Text style={styles.sectionTitle}>Honest logs keep the loop useful.</Text>
          </View>
          <View style={styles.actionGrid}>
            <ActionButton
              icon={<ShieldCheck color={colors.ink} size={19} />}
              label="I resisted"
              loading={busy}
              sound="success"
              onPress={() => onLog("resisted")}
            />
            <ActionButton
              icon={<Cigarette color={colors.ink} size={19} />}
              label="Log smoke"
              tone="light"
              loading={busy}
              onPress={() => onLog("cigarette")}
            />
            <ActionButton
              icon={<Wind color={colors.ink} size={19} />}
              label="Log vape"
              tone="light"
              loading={busy}
              onPress={() => onLog("vape")}
            />
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.crewSection}>
          <View>
            <Text style={styles.sectionTitle}>Aircrew next moves</Text>
            <Text style={styles.crewIntro}>Sprig spots the cue, Zest swaps the ritual, Pip protects the pause.</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.crewRow}>
            <CrewCard
              body="Name the cue before it turns into autopilot."
              characterType="sprig"
              label="Spot trigger"
            />
            <CrewCard
              body="Water, gum, walk, or room reset. Keep it tiny."
              characterType="zest"
              label="Swap ritual"
            />
            <CrewCard
              body="Open a rescue and ride the first wave."
              characterType="pip"
              label="Plant pause"
              onPress={() => setCravingVisible(true)}
            />
          </ScrollView>
        </View>

        <View style={styles.progressSection}>
          <View>
            <Text style={styles.sectionEyebrow}>Clarity canvas</Text>
            <Text style={styles.sectionTitle}>Progress without all-or-nothing pressure.</Text>
            <Text style={styles.progressIntro}>Your streak can bend. Honest logs still protect momentum.</Text>
          </View>
          <View style={styles.summaryRow}>
            <MiniMetric label="Tiny wins" value={summary.resisted_count.toString()} />
            <MiniMetric label="Craving waves" value={summary.craving_count.toString()} />
            <MiniMetric label="Clear swaps" value={clearSwaps.toFixed(0)} />
          </View>
          <View style={styles.repairNote}>
            <BuddyCharacter characterType="patch" healthScore={82} damageLevel={0} stateLabel="steady" interactive={false} size={58} />
            <Text style={styles.repairText}>Repair days keep count too. Log it, learn it, keep going.</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionEyebrow}>Private circle</Text>
          <Text style={styles.sectionTitle}>{circle.name}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.memberRow}>
            {circle.members.map((member) => (
              <View key={member.user_id} style={styles.member}>
                <BuddyCharacter
                  characterType={member.character_type}
                  healthScore={member.health_score}
                  damageLevel={member.damage_level}
                  stateLabel={member.damage_level > 2 ? "wobbly" : "steady"}
                  size={74}
                />
                <Text style={styles.memberName} numberOfLines={1}>{member.display_name}</Text>
                <Text style={styles.memberBuddy}>{getCharacter(member.character_type).name}</Text>
                <Text style={styles.memberStatus}>{member.today_status}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        <View style={styles.feedSection}>
          <View style={styles.feedHeader}>
            <HeartHandshake color={colors.mint} size={22} />
            <Text style={styles.sectionTitle}>Circle feed</Text>
          </View>
          {feed.length === 0 ? (
            <Text style={styles.emptyFeed}>No pressure. The first honest log starts the feed.</Text>
          ) : (
            feed.slice(0, 5).map((item) => (
              <View key={item.id} style={styles.feedItem}>
                <Text style={styles.feedText}>{item.message}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Pressable
        accessibilityLabel="Start craving rescue"
        accessibilityRole="button"
        onPress={() => setCravingVisible(true)}
        style={({ pressed }) => [styles.floatingRescue, pressed && styles.floatingRescuePressed]}
      >
        <LifeBuoy color={colors.white} size={24} />
        <Text style={styles.floatingRescueText}>SOS</Text>
      </Pressable>

      <CravingModal
        visible={cravingVisible}
        token={session.token}
        circleId={circle.id}
        onAuthExpired={onAuthExpired}
        onClose={() => setCravingVisible(false)}
        onResolved={onRefresh}
      />
      <SettingsModal
        visible={settingsVisible}
        soundEnabled={soundEnabled}
        onClose={() => setSettingsVisible(false)}
        onLogout={onLogout}
        onSoundEnabledChange={onSoundEnabledChange}
      />
    </View>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function ProgressMetric({
  helper,
  label,
  progress,
  tone,
  value
}: {
  helper: string;
  label: string;
  progress: number;
  tone: string;
  value: string;
}) {
  const boundedProgress = Math.max(0, Math.min(100, progress));

  return (
    <View style={styles.progressMetric}>
      <View style={styles.progressMetricTop}>
        <Text style={styles.metricLabel}>{label}</Text>
        <View style={[styles.metricAccent, { backgroundColor: tone }]} />
      </View>
      <Text style={styles.progressMetricValue}>{value}</Text>
      <View style={styles.meterTrack}>
        <View style={[styles.meterFill, { backgroundColor: tone, width: `${boundedProgress}%` }]} />
      </View>
      <Text style={styles.metricHelper}>{helper}</Text>
    </View>
  );
}

function CrewCard({
  characterType,
  label,
  body,
  onPress
}: {
  characterType: CharacterType;
  label: string;
  body: string;
  onPress?: () => void;
}) {
  const character = getCharacter(characterType);

  return (
    <Pressable
      accessibilityLabel={`${character.name}: ${label}`}
      accessibilityRole={onPress ? "button" : "text"}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.crewCard,
        { borderColor: character.color },
        pressed && styles.crewCardPressed
      ]}
    >
      <BuddyCharacter characterType={characterType} healthScore={86} damageLevel={0} stateLabel="steady" interactive={false} size={62} />
      <Text style={[styles.crewName, { color: character.color }]}>{character.name}</Text>
      <Text style={styles.crewLabel}>{label}</Text>
      <Text style={styles.crewBody}>{body}</Text>
    </Pressable>
  );
}

function getHazeLabel(hazeLevel: number) {
  if (hazeLevel <= 1) return "Low";
  if (hazeLevel <= 3) return "Mid";
  return "High";
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.cloud,
    flex: 1
  },
  content: {
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: 132
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: spacing.lg
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm
  },
  eyebrow: {
    color: colors.mint,
    fontSize: 14,
    fontWeight: "900"
  },
  title: {
    color: colors.ink,
    fontSize: 27,
    fontWeight: "900"
  },
  invitePill: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radii.md,
    minWidth: 86,
    padding: spacing.sm
  },
  inviteLabel: {
    color: colors.graphite,
    fontSize: 11,
    fontWeight: "900"
  },
  inviteCode: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "900"
  },
  settingsButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 50,
    justifyContent: "center",
    width: 50
  },
  settingsButtonPressed: {
    opacity: 0.75
  },
  headerRescueButton: {
    alignItems: "center",
    backgroundColor: colors.coral,
    borderRadius: radii.md,
    height: 50,
    justifyContent: "center",
    width: 50
  },
  headerRescueButtonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  },
  heroPanel: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.mist,
    borderRadius: 24,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
    ...shadows.card
  },
  heroCopy: {
    alignItems: "center",
    gap: spacing.sm
  },
  heroEyebrow: {
    color: colors.aeroDark,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase"
  },
  heroTitle: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "900",
    lineHeight: 34,
    textAlign: "center"
  },
  heroText: {
    color: colors.graphite,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center"
  },
  heroActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "center",
    marginTop: spacing.xs
  },
  heroCharacter: {
    alignItems: "center",
    gap: 3,
    width: 132
  },
  characterBand: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.lg,
    justifyContent: "space-between"
  },
  statsStack: {
    flex: 1,
    gap: spacing.xs
  },
  characterKicker: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: "900"
  },
  characterRole: {
    color: colors.aeroDark,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: spacing.xs
  },
  metricGrid: {
    flexDirection: "row",
    gap: spacing.sm
  },
  progressMetric: {
    backgroundColor: colors.paper,
    borderColor: colors.mist,
    borderRadius: radii.lg,
    borderWidth: 1,
    flex: 1,
    minHeight: 138,
    padding: spacing.md,
    ...shadows.object
  },
  progressMetricTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  metricAccent: {
    borderRadius: radii.pill,
    height: 9,
    width: 9
  },
  progressMetricValue: {
    color: colors.ink,
    fontSize: 31,
    fontWeight: "900",
    lineHeight: 36,
    marginTop: spacing.md
  },
  meterTrack: {
    backgroundColor: colors.mist,
    borderRadius: radii.pill,
    height: 8,
    marginTop: spacing.sm,
    overflow: "hidden"
  },
  meterFill: {
    borderRadius: radii.pill,
    height: "100%"
  },
  metricHelper: {
    color: colors.graphite,
    fontSize: 11,
    fontWeight: "800",
    lineHeight: 15,
    marginTop: spacing.sm
  },
  stat: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    padding: spacing.md
  },
  statValue: {
    color: colors.ink,
    fontSize: 21,
    fontWeight: "900"
  },
  statLabel: {
    color: colors.graphite,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 2
  },
  questCard: {
    alignItems: "flex-start",
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg
  },
  questIcon: {
    alignItems: "center",
    backgroundColor: colors.butter,
    borderRadius: radii.md,
    height: 44,
    justifyContent: "center",
    width: 44
  },
  questCopy: {
    flex: 1
  },
  questTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900"
  },
  questText: {
    color: colors.graphite,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6
  },
  questStatus: {
    color: colors.mint,
    fontSize: 13,
    fontWeight: "900",
    marginTop: spacing.sm
  },
  quickLogSection: {
    gap: spacing.md
  },
  sectionEyebrow: {
    color: colors.aeroDark,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: 4,
    textTransform: "uppercase"
  },
  crewSection: {
    gap: spacing.md
  },
  crewIntro: {
    color: colors.graphite,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginTop: 4
  },
  crewRow: {
    gap: spacing.sm,
    paddingRight: spacing.lg
  },
  crewCard: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 3,
    minHeight: 180,
    padding: spacing.md,
    width: 146
  },
  crewCardPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }]
  },
  crewName: {
    fontSize: 12,
    fontWeight: "900",
    marginTop: 2
  },
  crewLabel: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "900"
  },
  crewBody: {
    color: colors.graphite,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17
  },
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  error: {
    color: colors.coral,
    fontWeight: "800"
  },
  section: {
    gap: spacing.md
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: "900"
  },
  memberRow: {
    gap: spacing.md
  },
  member: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radii.md,
    minHeight: 142,
    padding: spacing.sm,
    width: 104
  },
  memberName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900",
    marginTop: 4,
    maxWidth: 88
  },
  memberStatus: {
    color: colors.graphite,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 2
  },
  memberBuddy: {
    color: colors.aeroDark,
    fontSize: 10,
    fontWeight: "900",
    marginTop: 2
  },
  summaryRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  progressSection: {
    gap: spacing.md
  },
  progressIntro: {
    color: colors.graphite,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    marginTop: 4
  },
  repairNote: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.mist,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md
  },
  repairText: {
    color: colors.graphite,
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20
  },
  metric: {
    backgroundColor: colors.paper,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    minHeight: 82,
    padding: spacing.md
  },
  metricValue: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "900"
  },
  metricLabel: {
    color: colors.graphite,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 4
  },
  feedSection: {
    gap: spacing.sm
  },
  feedHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm
  },
  feedItem: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    padding: spacing.md
  },
  feedText: {
    color: colors.graphite,
    fontSize: 14,
    lineHeight: 20
  },
  emptyFeed: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    color: colors.graphite,
    fontSize: 14,
    lineHeight: 20,
    padding: spacing.md
  },
  floatingRescue: {
    alignItems: "center",
    backgroundColor: colors.coral,
    borderRadius: radii.pill,
    bottom: spacing.lg,
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 62,
    paddingHorizontal: spacing.lg,
    position: "absolute",
    right: spacing.lg,
    ...shadows.card
  },
  floatingRescuePressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }]
  },
  floatingRescueText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "900"
  }
});

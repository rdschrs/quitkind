import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import { ArrowRight, Check, Users } from "lucide-react-native";

import { ActionButton } from "../components/ActionButton";
import { BuddyCharacter } from "../components/BuddyCharacter";
import { characterOrder, getCharacter } from "../characters";
import { colors, radii, spacing } from "../theme";
import type { CharacterType, HabitType, OnboardingPayload, ReductionStyle } from "../types";

type Props = {
  loading: boolean;
  error: string | null;
  onComplete: (payload: OnboardingPayload) => void;
  onSignIn: (email: string, password: string) => void;
};

const habitOptions: Array<{ value: HabitType; label: string; helper: string }> = [
  { value: "cigarettes", label: "Cigarettes", helper: "Track daily count" },
  { value: "vaping", label: "Vaping", helper: "Track sessions" },
  { value: "both", label: "Both", helper: "Separate logs" },
  { value: "social", label: "Social", helper: "Catch triggers" }
];

const triggerOptions = ["stress", "boredom", "alcohol", "social pressure", "after food", "anxiety", "habit"];
const characterOptions: CharacterType[] = characterOrder;

export function OnboardingScreen({ loading, error, onComplete, onSignIn }: Props) {
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [habitType, setHabitType] = useState<HabitType>("both");
  const [cigarettesBaseline, setCigarettesBaseline] = useState("");
  const [vapeBaseline, setVapeBaseline] = useState("");
  const [reductionStyle, setReductionStyle] = useState<ReductionStyle>("gradual");
  const [hasBreathingConcern, setHasBreathingConcern] = useState(false);
  const [triggers, setTriggers] = useState<string[]>(["stress"]);
  const [circleMode, setCircleMode] = useState<"create" | "join">("create");
  const [circleName, setCircleName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [characterType, setCharacterType] = useState<CharacterType>("aero");

  const totalSteps = authMode === "login" ? 1 : 7;
  const canContinue = useMemo(() => {
    if (step === 0) {
      if (authMode === "login") return email.includes("@") && password.length >= 8;
      return displayName.trim() && email.includes("@") && password.length >= 8;
    }
    if (step === 2) return triggers.length > 0;
    if (step === 4) return circleMode === "create" ? circleName.trim() : inviteCode.trim();
    return true;
  }, [authMode, circleMode, circleName, displayName, email, inviteCode, password, step, triggers.length]);

  function toggleTrigger(trigger: string) {
    setTriggers((current) =>
      current.includes(trigger) ? current.filter((item) => item !== trigger) : [...current, trigger]
    );
  }

  function switchAuthMode(nextMode: "register" | "login") {
    setAuthMode(nextMode);
    setStep(0);
  }

  function submit() {
    if (authMode === "login") {
      onSignIn(email, password);
      return;
    }

    onComplete({
      displayName,
      email,
      password,
      habitType,
      cigarettesBaseline: Number(cigarettesBaseline) || 0,
      vapeBaseline: Number(vapeBaseline) || 0,
      reductionStyle,
      hasBreathingConcern,
      triggers,
      circleMode,
      circleName,
      inviteCode,
      characterType
    });
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <BuddyCharacter characterType={characterType} healthScore={66} damageLevel={0} stateLabel="proud" size={132} />
          <View style={styles.heroCopy}>
            <Text style={styles.eyebrow}>Puffless</Text>
            <Text style={styles.title}>Clean air, one small move at a time.</Text>
            <Text style={styles.subtitle}>
              Tiny quests, private circles, and a pocket companion for pause, swap, breathe, and reset moments.
            </Text>
          </View>
        </View>

        <View style={styles.authSegment}>
          <Chip
            active={authMode === "register"}
            label="Create account"
            onPress={() => switchAuthMode("register")}
            selectionType="single"
            accessibilityHint="Start a new Puffless account."
          />
          <Chip
            active={authMode === "login"}
            label="Sign in"
            onPress={() => switchAuthMode("login")}
            selectionType="single"
            accessibilityHint="Restore an existing Puffless account."
          />
        </View>

        <View style={styles.progressRow}>
          {Array.from({ length: totalSteps }).map((_, index) => (
            <View key={index} style={[styles.progressDot, index <= step && styles.progressDotActive]} />
          ))}
        </View>

        <View style={styles.panel}>
          {step === 0 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>
                {authMode === "login" ? "Welcome back" : "Start with your pilot circle"}
              </Text>
              {authMode === "login" ? (
                <Text style={styles.panelText}>Sign in to restore your circle, rescue button, and daily quest.</Text>
              ) : (
                <Input
                  autoComplete="name"
                  label="Nickname"
                  placeholder="Rodas"
                  returnKeyType="next"
                  textContentType="nickname"
                  value={displayName}
                  onChangeText={setDisplayName}
                />
              )}
              <Input
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                label="Email"
                returnKeyType="next"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
              />
              <Input
                autoComplete="password"
                label="Password"
                returnKeyType={authMode === "login" ? "done" : "next"}
                secureTextEntry
                textContentType="password"
                value={password}
                onChangeText={setPassword}
                placeholder="8+ characters"
              />
            </View>
          ) : null}

          {authMode === "register" && step === 1 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>What are you reducing?</Text>
              <View style={styles.optionGrid}>
                {habitOptions.map((option) => (
                  <SelectableCard
                    key={option.value}
                    active={habitType === option.value}
                    label={option.label}
                    helper={option.helper}
                    accessibilityRole="radio"
                    accessibilityHint={`Choose ${option.label.toLowerCase()} as your main tracking style.`}
                    onPress={() => setHabitType(option.value)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {authMode === "register" && step === 2 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>Set your starting point</Text>
              <Text style={styles.panelText}>No judgment here. This keeps your first quests realistic.</Text>
              <View style={styles.inputRow}>
                <Input
                  keyboardType="numeric"
                  label="Cigarettes/day"
                  value={cigarettesBaseline}
                  onChangeText={setCigarettesBaseline}
                  placeholder="0"
                />
                <Input
                  keyboardType="numeric"
                  label="Vape sessions/day"
                  value={vapeBaseline}
                  onChangeText={setVapeBaseline}
                  placeholder="0"
                />
              </View>
              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.switchTitle}>Breathing concern</Text>
                  <Text style={styles.helper}>Keeps health copy cautious and points you to help for serious symptoms.</Text>
                </View>
                <Switch
                  accessibilityLabel="Toggle breathing concern"
                  value={hasBreathingConcern}
                  onValueChange={setHasBreathingConcern}
                />
              </View>
              <Text style={styles.label}>Triggers</Text>
              <View style={styles.chipWrap}>
                {triggerOptions.map((trigger) => (
                  <Chip
                    key={trigger}
                    active={triggers.includes(trigger)}
                    label={trigger}
                    selectionType="multiple"
                    accessibilityHint={`Toggle ${trigger} as a craving trigger.`}
                    onPress={() => toggleTrigger(trigger)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {authMode === "register" && step === 3 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>Choose the plan style</Text>
              <SelectableCard
                active={reductionStyle === "gradual"}
                label="Gradual reduction"
                helper="The MVP default: one small drop at a time."
                accessibilityRole="radio"
                onPress={() => setReductionStyle("gradual")}
              />
              <SelectableCard
                active={reductionStyle === "quit_date"}
                label="Quit-date countdown"
                helper="Useful when someone already has a target date."
                accessibilityRole="radio"
                onPress={() => setReductionStyle("quit_date")}
              />
              <SelectableCard
                active={reductionStyle === "social_control"}
                label="Social cue plan"
                helper="Designed for once-a-week or party triggers."
                accessibilityRole="radio"
                onPress={() => setReductionStyle("social_control")}
              />
            </View>
          ) : null}

          {authMode === "register" && step === 4 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>Set up your private circle</Text>
              <View style={styles.segment}>
                <Chip
                  active={circleMode === "create"}
                  label="Create"
                  onPress={() => setCircleMode("create")}
                  selectionType="single"
                  accessibilityHint="Create a new private circle."
                />
                <Chip
                  active={circleMode === "join"}
                  label="Join"
                  onPress={() => setCircleMode("join")}
                  selectionType="single"
                  accessibilityHint="Join an existing private circle with an invite code."
                />
              </View>
              {circleMode === "create" ? (
                <Input
                  autoComplete="off"
                  label="Circle name"
                  placeholder="Weekend Quit Crew"
                  returnKeyType="done"
                  textContentType="none"
                  value={circleName}
                  onChangeText={setCircleName}
                />
              ) : (
                <Input
                  autoCapitalize="characters"
                  autoComplete="off"
                  label="Invite code"
                  returnKeyType="done"
                  textContentType="none"
                  value={inviteCode}
                  onChangeText={setInviteCode}
                  placeholder="PUFF01"
                />
              )}
            </View>
          ) : null}

          {authMode === "register" && step === 5 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>Pick your buddy</Text>
              <Text style={styles.panelText}>Each companion has a job in the quitting loop. You can switch later.</Text>
              <View style={styles.characterRow}>
                {characterOptions.map((character) => (
                  <Pressable
                    accessibilityHint={`Choose ${getCharacter(character).name} as your Puffless buddy.`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: characterType === character }}
                    key={character}
                    onPress={() => setCharacterType(character)}
                    style={[styles.characterChoice, characterType === character && styles.characterChoiceActive]}
                  >
                    <BuddyCharacter
                      characterType={character}
                      healthScore={62}
                      damageLevel={character === characterType ? 0 : 1}
                      stateLabel={character === characterType ? "proud" : "wobbly"}
                      interactive={false}
                      size={88}
                    />
                    <Text style={styles.characterName}>{getCharacter(character).name}</Text>
                    <Text style={styles.characterRole}>{getCharacter(character).actionLabel}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {authMode === "register" && step === 6 ? (
            <View style={styles.stack}>
              <Text style={styles.panelTitle}>Your first quest is ready</Text>
              <View style={styles.reviewCard}>
                <Users color={colors.mint} size={22} />
                <Text style={styles.reviewTitle}>
                  {circleMode === "create" ? circleName || "Your private circle" : `Circle ${inviteCode}`}
                </Text>
                <Text style={styles.reviewText}>
                  Puffless will start you with one daily quest, {getCharacter(characterType).name}, and a rescue button for craving moments. If a day bends, you still get a next move.
                </Text>
              </View>
              <Text style={styles.safetyCopy}>
                Puffless supports behavior change. It is not medical care, and serious breathing symptoms deserve professional help.
              </Text>
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.navRow}>
            {authMode === "register" && step > 0 ? (
              <ActionButton label="Back" tone="light" onPress={() => setStep((current) => current - 1)} />
            ) : null}
            <ActionButton
              disabled={!canContinue}
              loading={loading}
              icon={authMode === "register" && step === 6 ? <Check color={colors.ink} size={18} /> : <ArrowRight color={colors.ink} size={18} />}
              label={
                authMode === "login"
                  ? "Sign in"
                  : step === 6
                    ? "Start Puffless"
                    : "Continue"
              }
              onPress={
                authMode === "login" || step === 6
                  ? submit
                  : () => setStep((current) => current + 1)
              }
            />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Input(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "email-address" | "numeric";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  secureTextEntry?: boolean;
  autoComplete?: "name" | "email" | "password" | "off";
  textContentType?:
    | "none"
    | "name"
    | "nickname"
    | "emailAddress"
    | "password"
    | "oneTimeCode";
  returnKeyType?: "next" | "done";
}) {
  return (
    <View style={styles.inputBlock}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        autoCorrect={false}
        {...props}
        placeholderTextColor="#8B98A6"
        style={styles.input}
      />
    </View>
  );
}

function SelectableCard(props: {
  active: boolean;
  label: string;
  helper: string;
  onPress: () => void;
  accessibilityRole?: "button" | "radio";
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      accessibilityHint={props.accessibilityHint}
      accessibilityRole={props.accessibilityRole ?? "button"}
      accessibilityState={{ selected: props.active }}
      onPress={props.onPress}
      style={[styles.selectable, props.active && styles.selectableActive]}
    >
      <Text style={styles.selectableTitle}>{props.label}</Text>
      <Text style={styles.selectableHelper}>{props.helper}</Text>
    </Pressable>
  );
}

function Chip(props: {
  active: boolean;
  label: string;
  onPress: () => void;
  selectionType?: "single" | "multiple";
  accessibilityHint?: string;
}) {
  const isMultiple = props.selectionType === "multiple";

  return (
    <Pressable
      accessibilityHint={props.accessibilityHint}
      accessibilityRole={isMultiple ? "checkbox" : "radio"}
      accessibilityState={isMultiple ? { checked: props.active } : { selected: props.active }}
      onPress={props.onPress}
      style={[styles.chip, props.active && styles.chipActive]}
    >
      <Text style={[styles.chipLabel, props.active && styles.chipLabelActive]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.cloud,
    flex: 1
  },
  content: {
    padding: 20,
    paddingBottom: 44
  },
  hero: {
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.sm
  },
  heroCopy: {
    alignItems: "center",
    maxWidth: 340
  },
  eyebrow: {
    color: colors.mint,
    fontSize: 15,
    fontWeight: "900"
  },
  title: {
    color: colors.ink,
    fontSize: 31,
    fontWeight: "900",
    marginTop: 4,
    textAlign: "center"
  },
  subtitle: {
    color: colors.graphite,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 8,
    textAlign: "center"
  },
  authSegment: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    marginTop: spacing.md
  },
  progressRow: {
    alignSelf: "center",
    flexDirection: "row",
    gap: 7,
    marginVertical: spacing.md
  },
  progressDot: {
    backgroundColor: "#D9E5E1",
    borderRadius: 999,
    height: 8,
    width: 24
  },
  progressDotActive: {
    backgroundColor: colors.mint
  },
  panel: {
    backgroundColor: colors.white,
    borderColor: colors.mist,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 18
  },
  stack: {
    gap: spacing.md
  },
  panelTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: "900"
  },
  panelText: {
    color: colors.graphite,
    fontSize: 14,
    lineHeight: 20
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  selectable: {
    backgroundColor: colors.cloud,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    flexBasis: "47%",
    flexGrow: 1,
    gap: spacing.xs,
    minHeight: 86,
    padding: spacing.md
  },
  selectableActive: {
    backgroundColor: "#E8FBF6",
    borderColor: colors.mint
  },
  selectableTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "900"
  },
  selectableHelper: {
    color: colors.graphite,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18
  },
  inputBlock: {
    flex: 1,
    gap: spacing.xs
  },
  label: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900"
  },
  input: {
    backgroundColor: colors.cloud,
    borderColor: colors.mist,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: spacing.md
  },
  inputRow: {
    flexDirection: "row",
    gap: spacing.sm
  },
  switchRow: {
    alignItems: "center",
    backgroundColor: colors.cloud,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    padding: spacing.md
  },
  switchCopy: {
    flex: 1
  },
  switchTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900"
  },
  helper: {
    color: colors.graphite,
    fontSize: 13,
    lineHeight: 18
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  chip: {
    backgroundColor: colors.cloud,
    borderColor: colors.mist,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  chipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink
  },
  chipLabel: {
    color: colors.graphite,
    fontSize: 14,
    fontWeight: "800"
  },
  chipLabelActive: {
    color: colors.white
  },
  segment: {
    flexDirection: "row",
    gap: spacing.sm
  },
  characterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "center"
  },
  characterChoice: {
    alignItems: "center",
    backgroundColor: colors.cloud,
    borderColor: colors.mist,
    borderRadius: radii.sm,
    borderWidth: 1,
    gap: 2,
    minHeight: 150,
    padding: spacing.xs,
    width: 102
  },
  characterChoiceActive: {
    backgroundColor: "#E8FBF6",
    borderColor: colors.aero
  },
  characterName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "900"
  },
  characterRole: {
    color: colors.graphite,
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center"
  },
  reviewCard: {
    backgroundColor: colors.cloud,
    borderRadius: radii.md,
    gap: spacing.sm,
    padding: spacing.md
  },
  reviewTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "900"
  },
  reviewText: {
    color: colors.graphite,
    fontSize: 15,
    lineHeight: 21
  },
  safetyCopy: {
    color: colors.graphite,
    fontSize: 13,
    lineHeight: 19
  },
  error: {
    color: colors.coral,
    fontSize: 14,
    fontWeight: "800",
    marginTop: spacing.md
  },
  navRow: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "flex-end",
    marginTop: spacing.lg
  }
});

import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, SafeAreaView, StatusBar, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";

import { ApiError, api } from "./src/api/client";
import { colors } from "./src/theme";
import type { AppSession, LogType, OnboardingPayload } from "./src/types";
import { DailyQuestScreen } from "./src/screens/DailyQuestScreen";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";
import { isPufflessSoundEnabled, setPufflessSoundEnabled } from "./src/utils/sound";

const soundStorageKey = "puffless.soundEnabled";
const sessionTokenStorageKey = "puffless.sessionToken";

export default function App() {
  const [session, setSession] = useState<AppSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabledState] = useState(isPufflessSoundEnabled());

  useEffect(() => {
    let mounted = true;

    AsyncStorage.getItem(soundStorageKey)
      .then((storedValue) => {
        if (!mounted || storedValue === null) return;
        const enabled = storedValue === "true";
        setPufflessSoundEnabled(enabled);
        setSoundEnabledState(enabled);
      })
      .catch(() => {
        // Sound remains a delight layer; failed settings reads should not block the app.
      });

    SecureStore.getItemAsync(sessionTokenStorageKey)
      .then(async (storedToken) => {
        if (!mounted || !storedToken) return;
        try {
          const restored = await api.restoreSession(storedToken);
          if (!mounted) return;
          setSession(restored);
        } catch (caught) {
          if (!mounted) return;
          setError(getSessionErrorMessage(caught));
          await SecureStore.deleteItemAsync(sessionTokenStorageKey);
        }
      })
      .catch(async () => {
        await SecureStore.deleteItemAsync(sessionTokenStorageKey);
      })
      .finally(() => {
        if (mounted) setBooting(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const clearSession = useCallback(async (nextError?: string | null) => {
    await SecureStore.deleteItemAsync(sessionTokenStorageKey);
    setSession(null);
    setError(nextError ?? null);
  }, []);

  const refreshSession = useCallback(async () => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const [quest, gamification, summary, circle, feed] = await Promise.all([
        api.getTodayQuest(session.token),
        api.getGamification(session.token),
        api.getSummary(session.token),
        api.getCircle(session.token, session.circle.id),
        api.getFeed(session.token, session.circle.id)
      ]);
      setSession({ ...session, quest, gamification, summary, circle, feed });
    } catch (caught) {
      if (isUnauthorizedError(caught)) {
        await clearSession("Your session expired. Sign back in to restore your circle.");
        return;
      }
      setError(caught instanceof Error ? cleanError(caught.message) : "Could not refresh Puffless.");
    } finally {
      setBusy(false);
    }
  }, [clearSession, session]);

  async function completeOnboarding(payload: OnboardingPayload) {
    setBusy(true);
    setError(null);
    try {
      const createdSession = await api.createSession(payload);
      await SecureStore.setItemAsync(sessionTokenStorageKey, createdSession.token);
      setSession(createdSession);
    } catch (caught) {
      setError(caught instanceof Error ? cleanError(caught.message) : "Could not create Puffless account.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn(email: string, password: string) {
    setBusy(true);
    setError(null);
    try {
      const nextSession = await api.login(email, password);
      await SecureStore.setItemAsync(sessionTokenStorageKey, nextSession.token);
      setSession(nextSession);
    } catch (caught) {
      setError(caught instanceof Error ? cleanError(caught.message) : "Could not sign in to Puffless.");
    } finally {
      setBusy(false);
    }
  }

  async function logAction(logType: LogType) {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const response = await api.createLog(session.token, session.circle.id, logType);
      const [quest, summary, circle, feed] = await Promise.all([
        api.getTodayQuest(session.token),
        api.getSummary(session.token),
        api.getCircle(session.token, session.circle.id),
        api.getFeed(session.token, session.circle.id)
      ]);
      setSession({
        ...session,
        gamification: response.gamification,
        quest,
        summary,
        circle,
        feed
      });
    } catch (caught) {
      if (isUnauthorizedError(caught)) {
        await clearSession("Your session expired. Sign back in to keep logging tiny wins.");
        return;
      }
      setError(caught instanceof Error ? cleanError(caught.message) : "Could not log this action.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await api.logout(session.token);
    } catch {
      // Best effort logout; local token removal is the hard requirement.
    } finally {
      await clearSession();
      setBusy(false);
    }
  }

  function updateSoundEnabled(enabled: boolean) {
    setPufflessSoundEnabled(enabled);
    setSoundEnabledState(enabled);
    void AsyncStorage.setItem(soundStorageKey, enabled ? "true" : "false");
  }

  return (
    <SafeAreaView style={styles.root}>
      <ExpoStatusBar style="dark" />
      <StatusBar barStyle="dark-content" />
      {booting ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.mint} size="large" />
          <Text style={styles.loadingText}>Restoring your next move...</Text>
        </View>
      ) : session ? (
        <DailyQuestScreen
          session={session}
          busy={busy}
          error={error}
          soundEnabled={soundEnabled}
          onAuthExpired={logout}
          onLog={logAction}
          onLogout={logout}
          onRefresh={refreshSession}
          onSoundEnabledChange={updateSoundEnabled}
        />
      ) : (
        <OnboardingScreen loading={busy} error={error} onComplete={completeOnboarding} onSignIn={signIn} />
      )}
    </SafeAreaView>
  );
}

function cleanError(raw: string) {
  try {
    const parsed = JSON.parse(raw) as { detail?: string };
    return parsed.detail ?? raw;
  } catch {
    return raw;
  }
}

function isUnauthorizedError(caught: unknown) {
  return caught instanceof ApiError && caught.status === 401;
}

function getSessionErrorMessage(caught: unknown) {
  if (isUnauthorizedError(caught)) {
    return "Your previous session expired. Sign back in to restore your private circle.";
  }

  if (caught instanceof Error) {
    return cleanError(caught.message);
  }

  return "Could not restore your Puffless session.";
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.cloud,
    flex: 1
  },
  loadingState: {
    alignItems: "center",
    flex: 1,
    gap: 16,
    justifyContent: "center",
    paddingHorizontal: 32
  },
  loadingText: {
    color: colors.graphite,
    fontSize: 15,
    fontWeight: "800"
  }
});

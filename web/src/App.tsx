import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import {
  AirVent,
  BarChart3,
  Bell,
  Check,
  Cigarette,
  Clipboard,
  HeartHandshake,
  Home,
  LifeBuoy,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Trophy,
  Users,
  Wind,
  X,
  type LucideIcon
} from "lucide-react";

import "./App.css";
import { ApiError, api } from "./apiClient";
import { captureAnalytics, identifyAnalyticsUser, initAnalytics, resetAnalytics } from "./analytics";
import { brand, supportLabel } from "./brand";
import {
  RESCUE_DURATION_SECONDS,
  RESCUE_TAP_TARGET,
  activeQuest,
  allCravingTriggers,
  characters,
  getCharacter,
  getCravingTrigger,
  tabTitles,
  tabs,
} from "./pufflessData";
import type {
  AppSession,
  BuddyId,
  Character,
  CravingTriggerId,
  PufflessStats,
  RescueOutcome,
  Summary,
  SummaryRange,
  TabId,
  TimelinePoint,
} from "./pufflessTypes";
import { useRescueTimer } from "./useRescueTimer";

const SESSION_STORAGE_KEY = "quitkind.web.sessionToken";
type LegalView = "privacy" | "terms" | "privacy-terms" | null;

const tabIcons = {
  home: Home,
  rescue: LifeBuoy,
  circle: Users,
  journey: BarChart3
} satisfies Record<(typeof tabs)[number]["iconKey"], LucideIcon>;

function App() {
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [selectedBuddy, setSelectedBuddy] = useState<BuddyId>("aero");
  const [selectedTrigger, setSelectedTrigger] = useState<CravingTriggerId>("stress");
  const [rescueActive, setRescueActive] = useState(false);
  const [pauseTaps, setPauseTaps] = useState(0);
  const [notice, setNotice] = useState("Aero has today queued up.");
  const [session, setSession] = useState<AppSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [booting, setBooting] = useState(() => Boolean(window.sessionStorage.getItem(SESSION_STORAGE_KEY)));
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() => window.navigator.onLine);
  const [authMode, setAuthMode] = useState<"register" | "login">("login");
  const [legalView, setLegalView] = useState<LegalView>(null);
  const [journeyRange, setJourneyRange] = useState<Extract<SummaryRange, "week" | "month">>("week");
  const [journeySummary, setJourneySummary] = useState<Summary | null>(null);
  const [journeyTimeline, setJourneyTimeline] = useState<TimelinePoint[]>([]);
  const [journeyBusy, setJourneyBusy] = useState(false);
  const [authFieldsUnlocked, setAuthFieldsUnlocked] = useState(false);
  const [authForm, setAuthForm] = useState({
    displayName: "",
    email: "",
    password: "",
    habitType: "both",
    cigarettesBaseline: "",
    vapeBaseline: "",
    reductionStyle: "gradual",
    circleMode: "create" as "create" | "join",
    circleName: "",
    inviteCode: ""
  });
  const [activeCravingId, setActiveCravingId] = useState<string | null>(null);
  const [activeRescueAction, setActiveRescueAction] = useState<string | null>(null);

  const rescueTimer = useRescueTimer({
    durationSeconds: RESCUE_DURATION_SECONDS,
    onComplete: () => setNotice("Timer finished. Pick the next move from calm.")
  });

  const activeTrigger = getCravingTrigger(selectedTrigger);
  const activeBuddy = getCharacter(selectedBuddy);
  const stats = useMemo(() => buildStats(session), [session]);
  const statusMessage = !isOnline ? `You are offline. ${brand.appName} will reconnect when your signal comes back.` : error;
  const canSubmitAuth =
    authMode === "login"
      ? authForm.email.includes("@") && authForm.password.length >= 8
      : Boolean(
          authForm.displayName.trim() &&
            authForm.email.includes("@") &&
            authForm.password.length >= 8 &&
            (authForm.circleMode === "create" ? authForm.circleName.trim() : authForm.inviteCode.trim())
        );

  function applySessionState(nextSession: AppSession) {
    const characterId = normalizeBuddyId(nextSession.gamification.character_type);
    setSelectedBuddy(characterId);
    setNotice(`${getCharacter(characterId).name} has today queued up.`);
    setSession(nextSession);
    setJourneySummary(nextSession.summary);
    setError(null);
  }

  const endSession = useCallback(
    (message: string) => {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      setSession(null);
      setBusy(false);
      setRescueActive(false);
      setActiveCravingId(null);
      setActiveRescueAction(null);
      rescueTimer.reset(RESCUE_DURATION_SECONDS);
      setPauseTaps(0);
      setAuthMode("login");
      setNotice(message);
    },
    [rescueTimer]
  );

  const presentError = useCallback(
    (caught: unknown, fallbackMessage: string) => {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          endSession("Session ended. Sign in again to keep going.");
          setError("Your session expired. Sign in again to keep going.");
          return;
        }

        if (caught.isNetworkError || !window.navigator.onLine) {
          setError(`Could not reach ${brand.appName} right now. Check the connection and try again.`);
          return;
        }

        setError(cleanError(caught.body || caught.message));
        return;
      }

      setError(caught instanceof Error ? cleanError(caught.message) : fallbackMessage);
    },
    [endSession]
  );

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    const storedToken = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!storedToken) return;

    void (async () => {
      try {
        const restored = await api.restoreSession(storedToken);
        applySessionState(restored);
      } catch (caught) {
        endSession("Session ended. Sign in again to keep going.");
        presentError(caught, `Could not restore ${brand.appName}.`);
      } finally {
        setBooting(false);
      }
    })();
  }, [endSession, presentError]);

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      setError(null);
      setNotice("Connection restored. Pick up your next move.");
    }

    function handleOffline() {
      setIsOnline(false);
      setError(`You are offline. ${brand.appName} will reconnect when your signal comes back.`);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      resetAnalytics();
      return;
    }

    void identifyAnalyticsUser(userId);
    captureAnalytics("session_active", { surface: "web" });
  }, [session?.user.id]);

  useEffect(() => {
    if (!session) return;
    captureAnalytics("tab_viewed", { surface: "web", tab: activeTab });
  }, [activeTab, session]);

  useEffect(() => {
    if (!session || activeTab !== "journey") return;

    let ignore = false;
    void (async () => {
      setJourneyBusy(true);
      try {
        const [nextSummary, nextTimeline] = await Promise.all([
          api.getSummary(session.token, journeyRange),
          api.getTimeline(session.token, journeyRange),
        ]);
        if (ignore) return;
        setJourneySummary(nextSummary);
        setJourneyTimeline(nextTimeline);
      } catch (caught) {
        if (ignore) return;
        presentError(caught, "Could not load journey analytics.");
      } finally {
        if (!ignore) {
          setJourneyBusy(false);
        }
      }
    })();

    return () => {
      ignore = true;
    };
  }, [activeTab, journeyRange, presentError, session]);

  async function refreshSession(currentSession = session) {
    if (!currentSession) return;
    const nextSession = await api.restoreSession(currentSession.token);
    applySessionState(nextSession);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmitAuth) return;

    setBusy(true);
    setError(null);

    try {
      const nextSession =
        authMode === "login"
          ? await api.login(authForm.email, authForm.password)
          : await api.register({
              displayName: authForm.displayName,
              email: authForm.email,
              password: authForm.password,
              habitType: authForm.habitType,
              cigarettesBaseline: Number(authForm.cigarettesBaseline) || 0,
              vapeBaseline: Number(authForm.vapeBaseline) || 0,
              reductionStyle: authForm.reductionStyle,
              triggers: [selectedTrigger],
              characterType: selectedBuddy,
              circleMode: authForm.circleMode,
              circleName: authForm.circleName,
              inviteCode: authForm.inviteCode
            });

      window.sessionStorage.setItem(SESSION_STORAGE_KEY, nextSession.token);
      applySessionState(nextSession);
      setActiveTab("home");
      setNotice("Tiny win queued. You are in.");
      captureAnalytics("auth_completed", { mode: authMode, surface: "web" });
    } catch (caught) {
      presentError(caught, `Could not enter ${brand.appName}.`);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!session) return;

    setBusy(true);
    try {
      captureAnalytics("logout_requested", { surface: "web" });
      await api.logout(session.token);
    } catch {
      // Best effort logout; local token removal is the hard requirement.
    } finally {
      endSession("Signed out. Your next move is still waiting.");
    }
  }

  async function startRescue() {
    if (!session) return;

    setBusy(true);
    setError(null);
    try {
      const response = await api.startCraving(session.token, session.circle.id, activeTrigger.label, activeTrigger.action);
      setActiveCravingId(response.id);
      setActiveRescueAction(response.suggested_action ?? activeTrigger.action);
      setActiveTab("rescue");
      setRescueActive(true);
      rescueTimer.start(activeTrigger.durationSeconds);
      setPauseTaps(0);
      setNotice(`${activeTrigger.buddy} started a rescue round.`);
      captureAnalytics("rescue_started", { surface: "web" });
      await refreshSession(session);
    } catch (caught) {
      presentError(caught, "Could not start rescue.");
    } finally {
      setBusy(false);
    }
  }

  async function resolveRescue(outcome: RescueOutcome) {
    if (!session || !activeCravingId) return;

    setBusy(true);
    setError(null);
    try {
      await api.resolveCraving(session.token, activeCravingId, outcome);
      await refreshSession(session);
      setRescueActive(false);
      setActiveCravingId(null);
      setActiveRescueAction(null);
      rescueTimer.reset(activeTrigger.durationSeconds);
      setPauseTaps(0);
      setNotice(getRescueNotice(outcome));
      captureAnalytics("rescue_resolved", {
        completion_kind: outcome === "unresolved" ? "left_open" : "completed",
        surface: "web"
      });
    } catch (caught) {
      presentError(caught, "Could not resolve rescue.");
    } finally {
      setBusy(false);
    }
  }

  async function logAction(type: "resisted" | "smoked" | "vaped") {
    if (!session) return;

    setBusy(true);
    setError(null);
    try {
      await api.createLog(
        session.token,
        session.circle.id,
        type === "resisted" ? "resisted" : type === "smoked" ? "cigarette" : "vape",
        activeTrigger.label
      );
      await refreshSession(session);
      setNotice(
        type === "resisted" ? "Tiny win logged." : type === "smoked" ? "Logged. Pick your next move." : "Vape logged. Still supported."
      );
      captureAnalytics("quick_log_created", {
        entry_kind: type === "resisted" ? "tiny_win" : "habit_log",
        surface: "web"
      });
    } catch (caught) {
      presentError(caught, "Could not log this action.");
    } finally {
      setBusy(false);
    }
  }

  function tapPauseRing() {
    setPauseTaps((current) => Math.min(RESCUE_TAP_TARGET, current + 1));
  }

  if (booting) {
    return (
      <div className="app-shell">
        <aside className="side-panel" aria-label={`${brand.appName} setup`}>
          <div className="brand-lockup">
            <BrandLogo />
            <div>
              <p className="eyebrow">{brand.productLabel}</p>
              <h1>{brand.tagline}</h1>
            </div>
          </div>
        </aside>
        <main className="workspace loading-shell">
          <div className="screen-stack">
            <section className="hero-panel auth-panel">
              <div className="hero-copy">
                <p className="eyebrow">Restoring</p>
                <h2>Pulling your next move back into view.</h2>
              </div>
            </section>
          </div>
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="app-shell">
        <aside className="side-panel" aria-label={`${brand.appName} setup`}>
          <div className="brand-lockup">
            <BrandLogo />
            <div>
              <p className="eyebrow">{brand.productLabel}</p>
              <h1>{brand.tagline}</h1>
            </div>
          </div>

          <div className="setup-stack">
            <p className="panel-label">Public beta notes</p>
            <SetupStep done label="Quiet support" value="No public leaderboards" />
            <SetupStep done label="Tiny wins" value="Log the next move, not perfection" />
            <SetupStep done label="Rescue first" value="Craving support stays one tap away" />
          </div>

          <section className="buddy-picker" aria-labelledby="buddy-heading">
            <div className="section-heading">
              <p className="panel-label">Aircrew</p>
              <h2 id="buddy-heading">Pick the helper for this round.</h2>
            </div>
            <div className="buddy-grid">
              {characters.slice(0, 6).map((character) => (
                <button
                  aria-pressed={selectedBuddy === character.id}
                  className={`buddy-option ${selectedBuddy === character.id ? "selected" : ""}`}
                  key={character.id}
                  onClick={() => setSelectedBuddy(character.id)}
                  style={{ "--buddy": character.color } as CSSProperties}
                  type="button"
                >
                  <BuddyAvatar character={character} size="small" />
                  <span>{character.name}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>

        <main className="workspace">
          <header className="topbar">
            <div>
              <p className="eyebrow">Public beta</p>
              <h2>Start with one kinder next move</h2>
            </div>
          </header>

          <div className="content-grid auth-grid">
            <section className="primary-stage">
              <div className="screen-stack">
                <section className="hero-panel auth-panel">
                  <div className="hero-copy auth-copy">
                    <p className="eyebrow">{authMode === "login" ? "Welcome back" : "Public beta access"}</p>
                    <h2>{authMode === "login" ? "Pick up where you left off." : "Start with one calmer next move."}</h2>
                    <p>
                      {brand.appName} helps people reduce or quit smoking and vaping without shame. The live beta keeps the rescue flow, circle support, and daily wins close at hand.
                    </p>

                    {statusMessage ? (
                      <div aria-live="polite" className={`status-banner ${!isOnline ? "offline" : "error"}`} role="status">
                        <strong>{!isOnline ? "Offline" : "Heads up"}</strong>
                        <span>{statusMessage}</span>
                      </div>
                    ) : null}

                    <div className="auth-toggle">
                      <button
                        aria-pressed={authMode === "login"}
                        className={`trigger-chip ${authMode === "login" ? "selected" : ""}`}
                        onClick={() => setAuthMode("login")}
                        type="button"
                      >
                        Sign in
                      </button>
                      <button
                        aria-pressed={authMode === "register"}
                        className={`trigger-chip ${authMode === "register" ? "selected" : ""}`}
                        onClick={() => setAuthMode("register")}
                        type="button"
                      >
                        Create account
                      </button>
                    </div>

                    <form autoComplete="off" className="auth-form" onPointerDown={() => setAuthFieldsUnlocked(true)} onSubmit={submitAuth}>
                      {authMode === "register" ? (
                        <label className="auth-field">
                          <span>Nickname</span>
                          <input
                            autoComplete="off"
                            name="qk-handle"
                            onChange={(event) => setAuthForm((current) => ({ ...current, displayName: event.target.value }))}
                            onFocus={() => setAuthFieldsUnlocked(true)}
                            placeholder="First name or handle"
                            readOnly={!authFieldsUnlocked}
                            value={authForm.displayName}
                          />
                        </label>
                      ) : null}
                      <label className="auth-field">
                        <span>Email</span>
                        <input
                          autoComplete="off"
                          onChange={(event) => setAuthForm((current) => ({ ...current, email: event.target.value }))}
                          onFocus={() => setAuthFieldsUnlocked(true)}
                          placeholder="you@example.com"
                          readOnly={!authFieldsUnlocked}
                          name="qk-email"
                          type="email"
                          value={authForm.email}
                        />
                      </label>
                      <label className="auth-field">
                        <span>Password</span>
                        <input
                          autoComplete="new-password"
                          name="qk-passphrase"
                          onChange={(event) => setAuthForm((current) => ({ ...current, password: event.target.value }))}
                          onFocus={() => setAuthFieldsUnlocked(true)}
                          placeholder="8+ characters"
                          readOnly={!authFieldsUnlocked}
                          type="password"
                          value={authForm.password}
                        />
                      </label>

                      {authMode === "register" ? (
                        <>
                          <div className="auth-row">
                            <label className="auth-field">
                              <span>Habit</span>
                              <select
                                onChange={(event) => setAuthForm((current) => ({ ...current, habitType: event.target.value }))}
                                value={authForm.habitType}
                              >
                                <option value="both">Both</option>
                                <option value="cigarettes">Cigarettes</option>
                                <option value="vaping">Vaping</option>
                                <option value="social">Social</option>
                              </select>
                            </label>
                            <label className="auth-field">
                              <span>Plan</span>
                              <select
                                onChange={(event) => setAuthForm((current) => ({ ...current, reductionStyle: event.target.value }))}
                                value={authForm.reductionStyle}
                              >
                                <option value="gradual">Gradual</option>
                                <option value="quit_date">Quit-date</option>
                                <option value="social_control">Social cues</option>
                              </select>
                            </label>
                          </div>

                          <div className="auth-row">
                            <label className="auth-field">
                              <span>Cigarettes/day</span>
                              <input
                                inputMode="numeric"
                                onChange={(event) => setAuthForm((current) => ({ ...current, cigarettesBaseline: event.target.value }))}
                                value={authForm.cigarettesBaseline}
                              />
                            </label>
                            <label className="auth-field">
                              <span>Vape sessions/day</span>
                              <input
                                inputMode="numeric"
                                onChange={(event) => setAuthForm((current) => ({ ...current, vapeBaseline: event.target.value }))}
                                value={authForm.vapeBaseline}
                              />
                            </label>
                          </div>

                          <div className="auth-toggle">
                            <button
                              aria-pressed={authForm.circleMode === "create"}
                              className={`trigger-chip ${authForm.circleMode === "create" ? "selected" : ""}`}
                              onClick={() => setAuthForm((current) => ({ ...current, circleMode: "create" }))}
                              type="button"
                            >
                              Create circle
                            </button>
                            <button
                              aria-pressed={authForm.circleMode === "join"}
                              className={`trigger-chip ${authForm.circleMode === "join" ? "selected" : ""}`}
                              onClick={() => setAuthForm((current) => ({ ...current, circleMode: "join" }))}
                              type="button"
                            >
                              Join circle
                            </button>
                          </div>

                          {authForm.circleMode === "create" ? (
                            <label className="auth-field">
                              <span>Circle name</span>
                              <input
                                onChange={(event) => setAuthForm((current) => ({ ...current, circleName: event.target.value }))}
                                placeholder="Weekend Quit Crew"
                                value={authForm.circleName}
                              />
                            </label>
                          ) : (
                            <label className="auth-field">
                              <span>Invite code</span>
                              <input
                                onChange={(event) => setAuthForm((current) => ({ ...current, inviteCode: event.target.value.toUpperCase() }))}
                                placeholder="CREW123"
                                value={authForm.inviteCode}
                              />
                            </label>
                          )}
                        </>
                      ) : null}

                      <button className="primary-button auth-submit" disabled={busy || !canSubmitAuth || !isOnline} type="submit">
                        <ShieldCheck size={18} />
                        {busy ? "Working..." : !isOnline ? "Offline" : authMode === "login" ? "Sign in" : "Enter beta"}
                      </button>
                    </form>
                    <LegalLink onOpen={() => setLegalView("privacy-terms")} />
                  </div>
                </section>
              </div>
            </section>

            <aside className="right-rail" aria-label="Quick rescue">
              <section className="rescue-rail">
                <div className="rail-heading">
                  <LifeBuoy size={22} />
                  <div>
                    <p className="panel-label">Brand center</p>
                    <h2>Craving rescue</h2>
                  </div>
                </div>
                <p>{activeTrigger.action}</p>
              </section>

              <section className="buddy-status">
                <BuddyAvatar character={activeBuddy} size="large" />
                <div>
                  <p className="panel-label">{activeBuddy.name}</p>
                  <h2>{activeBuddy.action}</h2>
                  <p>{activeBuddy.phrase}</p>
                </div>
              </section>
            </aside>
          </div>
        </main>
        <LegalDialog onClose={() => setLegalView(null)} view={legalView} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="side-panel" aria-label={`${brand.appName} setup`}>
        <div className="brand-lockup">
          <BrandLogo />
          <div>
            <p className="eyebrow">{brand.productLabel}</p>
            <h1>{brand.tagline}</h1>
          </div>
        </div>

        <div className="setup-stack">
          <p className="panel-label">Your setup</p>
          <SetupStep done label="Private circle" value={session.circle.name} />
          <SetupStep done label="Main goal" value={session.profile?.reduction_style?.replace("_", " ") ?? "Steady progress"} />
          <SetupStep done={stats.haze <= 1} label="Today" value={`${stats.streak} day momentum`} />
        </div>

        <section className="buddy-picker" aria-labelledby="buddy-heading">
          <div className="section-heading">
            <p className="panel-label">Aircrew</p>
            <h2 id="buddy-heading">Pick the helper for this round.</h2>
          </div>
          <div className="buddy-grid">
            {characters.slice(0, 6).map((character) => (
              <button
                aria-pressed={selectedBuddy === character.id}
                className={`buddy-option ${selectedBuddy === character.id ? "selected" : ""}`}
                key={character.id}
                onClick={() => setSelectedBuddy(character.id)}
                style={{ "--buddy": character.color } as CSSProperties}
                type="button"
              >
                <BuddyAvatar character={character} size="small" />
                <span>{character.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="prompt-card" aria-label="Privacy promise">
          <p className="panel-label">Privacy promise</p>
          <p>Rescue stays reachable from every main surface.</p>
          <p>Friend-circle support is quiet, private, and built for small next moves.</p>
          <p>{brand.appName} supports behavior change without shame or medical promises.</p>
          <LegalLink onOpen={() => setLegalView("privacy-terms")} />
        </section>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Public beta</p>
            <h2>{tabTitles[activeTab]}</h2>
          </div>
          <div className="topbar-actions">
            <div className="session-pill" aria-live="polite">
              <span className={`session-dot ${isOnline ? "online" : "offline"}`} aria-hidden="true" />
              <strong>{session.user.display_name}</strong>
            </div>
            <button
              className="icon-button"
              aria-label="Notifications"
              onClick={() => setNotice("Notifications stay generic in private beta.")}
              type="button"
            >
              <Bell size={20} />
            </button>
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={logout}
              type="button"
            >
              <LogOut size={20} />
            </button>
            <button className="rescue-button compact" disabled={busy || !isOnline} onClick={startRescue} type="button">
              <LifeBuoy size={18} />
              Rescue
            </button>
          </div>
        </header>

        {statusMessage ? (
          <div aria-live="polite" className={`workspace-banner ${!isOnline ? "offline" : "error"}`} role="status">
            <strong>{!isOnline ? "Offline" : "Heads up"}</strong>
            <span>{statusMessage}</span>
          </div>
        ) : null}

        <div className="content-grid">
          <section className="primary-stage" aria-live="polite">
            {activeTab === "home" ? (
              <HomeView
                activeBuddy={activeBuddy}
                actionsDisabled={busy || !isOnline}
                notice={error ?? notice}
                onLog={logAction}
                onStartRescue={startRescue}
                quest={session.quest}
                stats={stats}
              />
            ) : null}

            {activeTab === "rescue" ? (
              <RescueView
                activeTriggerId={selectedTrigger}
                busy={busy}
                instruction={activeRescueAction ?? activeTrigger.action}
                onPauseTap={tapPauseRing}
                onResolve={resolveRescue}
                onStart={startRescue}
                pauseTaps={pauseTaps}
                rescueActive={rescueActive}
                rescueTime={rescueTimer.formattedTime}
                selectedTrigger={selectedTrigger}
                setSelectedTrigger={setSelectedTrigger}
                actionsDisabled={busy || !isOnline}
              />
            ) : null}

            {activeTab === "circle" ? <CircleView circle={session.circle} feed={session.feed} onNotice={setNotice} /> : null}

            {activeTab === "journey" ? (
              <JourneyView
                notice={notice}
                onNotice={setNotice}
                range={journeyRange}
                setRange={setJourneyRange}
                stats={stats}
                summary={journeySummary ?? session.summary}
                timeline={journeyTimeline}
                loading={journeyBusy}
              />
            ) : null}
          </section>

          <aside className="right-rail" aria-label="Quick rescue">
            <section className="rescue-rail">
              <div className="rail-heading">
                <LifeBuoy size={22} />
                <div>
                  <p className="panel-label">Always available</p>
                  <h2>Craving rescue</h2>
                </div>
              </div>
              <p>{activeTrigger.action}</p>
              <button className="rescue-button" disabled={busy || !isOnline} onClick={startRescue} type="button">
                <TimerReset size={18} />
                Start 10 min rescue
              </button>
            </section>

            <section className="buddy-status">
              <BuddyAvatar character={activeBuddy} size="large" />
              <div>
                <p className="panel-label">{activeBuddy.name}</p>
                <h2>{activeBuddy.action}</h2>
                <p>{activeBuddy.phrase}</p>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {tabs.map((tab) => (
          <NavButton
            active={activeTab === tab.id}
            icon={tabIcons[tab.iconKey]}
            key={tab.id}
            label={tab.label}
            onClick={() => setActiveTab(tab.id)}
          />
        ))}
      </nav>

      <button className="floating-rescue" aria-label="Start craving rescue" disabled={busy || !isOnline} onClick={startRescue} type="button">
        <LifeBuoy size={26} />
      </button>

      <LegalDialog onClose={() => setLegalView(null)} view={legalView} />
    </div>
  );
}

function HomeView({
  activeBuddy,
  actionsDisabled,
  notice,
  onLog,
  onStartRescue,
  quest,
  stats
}: {
  activeBuddy: Character;
  actionsDisabled: boolean;
  notice: string;
  onLog: (type: "resisted" | "smoked" | "vaped") => void;
  onStartRescue: () => void;
  quest: AppSession["quest"];
  stats: PufflessStats;
}) {
  return (
    <div className="screen-stack">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Today&apos;s tiny win</p>
          <h2>{quest.title || activeQuest.title}</h2>
          <p>{notice}</p>
          <div className="hero-actions">
            <button className="primary-button" disabled={actionsDisabled} onClick={() => onLog("resisted")} type="button">
              <ShieldCheck size={18} />
              I resisted
            </button>
            <button className="ghost-button" disabled={actionsDisabled} onClick={onStartRescue} type="button">
              <LifeBuoy size={18} />
              I&apos;m craving
            </button>
          </div>
        </div>
        <BuddyAvatar character={activeBuddy} size="hero" />
      </section>

      <section className="metric-grid" aria-label="Progress metrics">
        <Metric icon={AirVent} label="Clarity" value={`${stats.clarity}%`} progress={stats.clarity} tone="mint" />
        <Metric icon={Wind} label="Haze" value={`${stats.haze}/5`} progress={Math.max(8, 100 - stats.haze * 20)} tone="blue" />
        <Metric icon={TimerReset} label="Time clear" value={`${stats.timeClear} hrs`} progress={70} tone="lime" />
      </section>

      <section className="quest-row">
        <div className="quest-icon">
          <Trophy size={24} />
        </div>
        <div>
          <p className="panel-label">{quest.status === "completed" ? "Tiny win logged" : activeQuest.status}</p>
          <h3>{quest.title || activeQuest.title}</h3>
          <p>{quest.description || activeQuest.description}</p>
        </div>
        <button className="round-check" aria-label="Mark quest complete" disabled={actionsDisabled} onClick={() => onLog("resisted")} type="button">
          <Check size={18} />
        </button>
      </section>

      <section className="quick-log" aria-labelledby="quick-log-heading">
        <div className="section-heading">
          <p className="panel-label">Quick log</p>
          <h2 id="quick-log-heading">Honest logging keeps the loop useful.</h2>
        </div>
        <div className="action-grid">
          <button className="primary-button" disabled={actionsDisabled} onClick={() => onLog("resisted")} type="button">
            <ShieldCheck size={18} />
            I resisted
          </button>
          <button className="light-button" disabled={actionsDisabled} onClick={() => onLog("smoked")} type="button">
            <Cigarette size={18} />
            I smoked
          </button>
          <button className="light-button" disabled={actionsDisabled} onClick={() => onLog("vaped")} type="button">
            <Wind size={18} />
            I vaped
          </button>
        </div>
      </section>
    </div>
  );
}

function RescueView({
  activeTriggerId,
  actionsDisabled,
  busy,
  instruction,
  onPauseTap,
  onResolve,
  onStart,
  pauseTaps,
  rescueActive,
  rescueTime,
  selectedTrigger,
  setSelectedTrigger
}: {
  activeTriggerId: CravingTriggerId;
  actionsDisabled: boolean;
  busy: boolean;
  instruction: string;
  onPauseTap: () => void;
  onResolve: (outcome: RescueOutcome) => void;
  onStart: () => void;
  pauseTaps: number;
  rescueActive: boolean;
  rescueTime: string;
  selectedTrigger: CravingTriggerId;
  setSelectedTrigger: (trigger: CravingTriggerId) => void;
}) {
  const activeTrigger = getCravingTrigger(activeTriggerId);

  return (
    <div className="screen-stack rescue-screen">
      <section className="rescue-focus">
        <div className="rescue-header">
          <p className="eyebrow">{rescueActive ? "Ride the wave" : "Pick the trigger"}</p>
          <h2>{rescueActive ? rescueTime : "Start a calm rescue."}</h2>
        </div>

        <button className={`breath-ring ${rescueActive ? "running" : ""}`} disabled={busy || actionsDisabled} onClick={onPauseTap} type="button">
          <span className="breath-core">
            <Wind size={52} />
          </span>
        </button>

        <div className="rescue-instruction">
          <p className="panel-label">{activeTrigger.buddy} says</p>
          <h3>{instruction}</h3>
          <p>{rescueActive ? "Tap the ring six times with the breath." : `Choose one cue. ${brand.appName} gives you one small move.`}</p>
        </div>

        {rescueActive ? (
          <div className="pause-progress" aria-label={`${pauseTaps} of ${RESCUE_TAP_TARGET} pause taps complete`}>
            {Array.from({ length: RESCUE_TAP_TARGET }, (_, index) => (
              <span className={index < pauseTaps ? "filled" : ""} key={index} />
            ))}
          </div>
        ) : null}
      </section>

      {!rescueActive ? (
        <section className="trigger-panel" aria-label="Trigger choices">
          {allCravingTriggers.map((trigger) => (
            <button
              aria-pressed={selectedTrigger === trigger.id}
              disabled={actionsDisabled}
              className={`trigger-chip ${selectedTrigger === trigger.id ? "selected" : ""}`}
              key={trigger.id}
              onClick={() => setSelectedTrigger(trigger.id)}
              type="button"
            >
              {trigger.label}
            </button>
          ))}
          <button className="rescue-button wide" disabled={busy || actionsDisabled} onClick={onStart} type="button">
            <LifeBuoy size={18} />
            Start 10 min rescue
          </button>
        </section>
      ) : (
        <section className="rescue-actions" aria-label="Resolve rescue">
          <button className="primary-button" disabled={actionsDisabled} onClick={() => onResolve("resisted")} type="button">
            <Check size={18} />
            I resisted
          </button>
          <button className="light-button" disabled={actionsDisabled} onClick={() => onResolve("delayed")} type="button">
            <TimerReset size={18} />
            I delayed
          </button>
          <button className="light-button" disabled={actionsDisabled} onClick={() => onResolve("smoked")} type="button">
            <Cigarette size={18} />
            I smoked
          </button>
          <button className="light-button" disabled={actionsDisabled} onClick={() => onResolve("vaped")} type="button">
            <Wind size={18} />
            I vaped
          </button>
          <button className="ghost-button" disabled={actionsDisabled} onClick={() => onResolve("unresolved")} type="button">
            <RotateCcw size={18} />
            Need more time
          </button>
        </section>
      )}
    </div>
  );
}

function LegalLink({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="legal-inline">
      <button className="text-button legal-link" onClick={onOpen} type="button">
        Privacy &amp; Terms
      </button>
    </div>
  );
}

function LegalDialog({ onClose, view }: { onClose: () => void; view: LegalView }) {
  if (!view) return null;

  const isCombined = view === "privacy-terms";
  const showPrivacy = view === "privacy" || isCombined;
  const showTerms = view === "terms" || isCombined;
  const title = view === "privacy" ? "Privacy" : view === "terms" ? "Terms" : "Privacy & Terms";

  return (
    <div className="legal-overlay" role="dialog" aria-modal="true" aria-labelledby="legal-title">
      <div className="legal-card">
        <div className="legal-header">
          <div>
            <p className="panel-label">Public launch</p>
            <h2 id="legal-title">{title}</h2>
          </div>
          <button className="icon-button" aria-label="Close legal dialog" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </div>

        <div className="legal-copy">
          {showPrivacy ? (
            <section className="legal-section" aria-label="Privacy">
              {isCombined ? <h3>Privacy</h3> : null}
              <p>{brand.appName} stores account details, habit baselines, progress logs, craving rescues, and private-circle activity so the product can work.</p>
              <p>We treat quitting data as sensitive. Private-circle activity stays inside the authenticated product and we avoid public leaderboards or shame-based sharing.</p>
              <p>We may use coarse product analytics to understand whether sign-in, rescue, and navigation flows are working. We avoid sending detailed notes, raw triggers, or private-circle content to third-party analytics tools.</p>
              <p>We do not use the product to diagnose, treat, or guarantee smoking cessation. Detailed notes, raw triggers, and personal messages should stay minimal.</p>
              <p>For deletion, export, or privacy questions, contact: {supportLabel()}</p>
            </section>
          ) : null}
          {showTerms ? (
            <section className="legal-section" aria-label="Terms">
              {isCombined ? <h3>Terms</h3> : null}
              <p>{brand.appName} is a behavior-support product for adults. It is not medical care, emergency support, or a guarantee that you will quit smoking or vaping.</p>
              <p>You are responsible for how you use the app and for the information you choose to log. Keep circle names, notes, and support actions respectful and non-abusive.</p>
              <p>We may suspend accounts or rate-limit access to protect the service, other users, and the integrity of the product.</p>
              <p>Questions about these terms can be sent to: {supportLabel()}</p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CircleView({
  circle,
  feed,
  onNotice
}: {
  circle: AppSession["circle"];
  feed: AppSession["feed"];
  onNotice: (nextNotice: string) => void;
}) {
  async function copyInviteCode() {
    if (!navigator.clipboard) {
      onNotice(`Invite code: ${circle.invite_code}`);
      return;
    }

    try {
      await navigator.clipboard.writeText(circle.invite_code);
      onNotice("Invite code copied.");
    } catch {
      onNotice(`Invite code: ${circle.invite_code}`);
    }
  }

  return (
    <div className="screen-stack">
      <section className="circle-hero">
        <div>
          <p className="eyebrow">Private circle</p>
          <h2>Quiet support, nearby.</h2>
          <p>Private signals for the moments before autopilot takes over.</p>
        </div>
        <div className="invite-card" aria-label="Private circle invite code">
          <p>Invite code</p>
          <strong>{circle.invite_code}</strong>
          <button className="invite-copy" onClick={copyInviteCode} type="button">
            <ClipboardIcon />
            Copy
          </button>
        </div>
      </section>

      <section className="member-grid" aria-label="Circle members">
        {circle.members.map((member) => {
          const character = getCharacter(member.character_type);
          return (
            <article className="member-card" key={member.user_id} style={{ "--buddy": character.color } as CSSProperties}>
              <BuddyAvatar character={character} size="small" />
              <h3>{member.display_name}</h3>
              <p>{member.today_status}</p>
              <span>{member.health_score}% clarity</span>
            </article>
          );
        })}
      </section>

      <section className="feed-list" aria-labelledby="feed-heading">
        <div className="section-heading">
          <p className="panel-label">Circle feed</p>
          <h2 id="feed-heading">Support without pressure.</h2>
        </div>
        {feed.map((item) => (
          <article className="feed-item" key={item.id}>
            <HeartHandshake size={20} />
            <p>{item.message}</p>
          </article>
        ))}
      </section>
    </div>
  );
}

function JourneyView({
  loading,
  notice,
  onNotice,
  range,
  setRange,
  stats,
  summary,
  timeline,
}: {
  loading: boolean;
  notice: string;
  onNotice: (nextNotice: string) => void;
  range: Extract<SummaryRange, "week" | "month">;
  setRange: (nextRange: Extract<SummaryRange, "week" | "month">) => void;
  stats: PufflessStats;
  summary: AppSession["summary"];
  timeline: TimelinePoint[];
}) {
  const hasTimeline = timeline.length > 0;

  return (
    <div className="screen-stack">
      <section className="journey-hero">
        <div>
          <p className="eyebrow">Clarity canvas</p>
          <h2>Your streak bent, not broke.</h2>
          <p>Log it, learn it, keep going.</p>
        </div>
      </section>

      <section className="week-card">
        <div className="week-header">
          <div>
            <h3>{range === "week" ? "This week" : "This month"}</h3>
            <p className="chart-caption">
              Honest logs, cravings, and resisted moments in one view.
            </p>
          </div>
          <div className="range-toggle" role="tablist" aria-label="Journey range">
            <button
              aria-pressed={range === "week"}
              className={`trigger-chip ${range === "week" ? "selected" : ""}`}
              onClick={() => setRange("week")}
              type="button"
            >
              7 days
            </button>
            <button
              aria-pressed={range === "month"}
              className={`trigger-chip ${range === "month" ? "selected" : ""}`}
              onClick={() => setRange("month")}
              type="button"
            >
              30 days
            </button>
          </div>
        </div>

        {hasTimeline ? <TimelineChart loading={loading} points={timeline} range={range} /> : null}

        <div className="repair-note">
          <Sparkles size={20} />
          <p>
            Repair days keep count too. Logged cigarettes and vapes stay visible, and resisted moments still protect momentum.
          </p>
        </div>
      </section>

      <section className="metric-grid">
        <Metric icon={AirVent} label="Time clear" value={`${stats.timeClear} hrs`} progress={Math.min(100, Math.max(18, stats.timeClear * 4))} tone="lime" />
        <Metric
          icon={LifeBuoy}
          label={range === "week" ? "Cravings this week" : "Cravings this month"}
          value={summary.craving_count.toString()}
          progress={Math.min(100, Math.max(12, summary.craving_count * 10))}
          tone="blue"
        />
        <Metric icon={BarChart3} label="Clarity" value={`${stats.clarity}%`} progress={stats.clarity} tone="mint" />
      </section>

      <section className="metric-grid journey-secondary-metrics">
        <Metric
          icon={Cigarette}
          label={range === "week" ? "Smoked or vaped" : "Logged this month"}
          value={(summary.cigarettes_logged + summary.vape_sessions_logged).toFixed(0)}
          progress={Math.min(100, Math.max(8, (summary.cigarettes_logged + summary.vape_sessions_logged) * 8))}
          tone="coral"
        />
        <Metric
          icon={ShieldCheck}
          label="Resisted"
          value={summary.resisted_count.toString()}
          progress={Math.min(100, Math.max(8, summary.resisted_count * 12))}
          tone="mint"
        />
        <Metric
          icon={Sparkles}
          label="Avoided estimate"
          value={(summary.estimated_cigarettes_avoided + summary.estimated_vape_sessions_avoided).toFixed(0)}
          progress={Math.min(100, Math.max(10, (summary.estimated_cigarettes_avoided + summary.estimated_vape_sessions_avoided) * 6))}
          tone="lime"
        />
      </section>

      <section className="reflection-panel">
        <div>
          <p className="panel-label">Reflection</p>
          <h3>What helped this week?</h3>
          <p>{notice}</p>
        </div>
        <button className="primary-button" onClick={() => onNotice("Recognizing triggers faster is the real signal.")} type="button">
          <ClipboardIcon />
          Log reflection
        </button>
      </section>
    </div>
  );
}

function TimelineChart({
  loading,
  points,
  range,
}: {
  loading: boolean;
  points: TimelinePoint[];
  range: Extract<SummaryRange, "week" | "month">;
}) {
  const maxTotal = Math.max(
    1,
    ...points.map((point) => point.cigarettes_logged + point.vape_sessions_logged + point.resisted_count + point.craving_count),
  );

  return (
    <div className="timeline-card">
      <div className="timeline-legend" aria-label="Chart legend">
        <span><i className="legend-swatch cigarettes" /> Smoked</span>
        <span><i className="legend-swatch vaping" /> Vaped</span>
        <span><i className="legend-swatch resisted" /> Resisted</span>
        <span><i className="legend-swatch craving" /> Cravings</span>
      </div>

      <div className={`timeline-grid ${range === "month" ? "month" : "week"}`} aria-busy={loading}>
        {points.map((point, index) => {
          const cigaretteHeight = (point.cigarettes_logged / maxTotal) * 100;
          const vapeHeight = (point.vape_sessions_logged / maxTotal) * 100;
          const resistedHeight = (point.resisted_count / maxTotal) * 100;
          const cravingHeight = (point.craving_count / maxTotal) * 100;
          const label = formatTimelineLabel(point.date, range, index);
          const total = point.cigarettes_logged + point.vape_sessions_logged + point.resisted_count + point.craving_count;

          return (
            <div
              className="timeline-column"
              key={point.date}
              aria-label={`${label}: ${point.cigarettes_logged} smoked, ${point.vape_sessions_logged} vaped, ${point.resisted_count} resisted, ${point.craving_count} cravings logged.`}
            >
              <div className="timeline-stack" title={`${label}: ${total.toFixed(0)} total logs`}>
                <span className="timeline-segment cigarettes" style={{ height: `${cigaretteHeight}%` }} />
                <span className="timeline-segment vaping" style={{ height: `${vapeHeight}%` }} />
                <span className="timeline-segment resisted" style={{ height: `${resistedHeight}%` }} />
                <span className="timeline-segment craving" style={{ height: `${Math.max(cravingHeight, point.craving_count ? 6 : 0)}%` }} />
              </div>
              <strong>{label}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  progress,
  tone,
  value
}: {
  icon: LucideIcon;
  label: string;
  progress: number;
  tone: "mint" | "blue" | "lime" | "coral";
  value: string;
}) {
  return (
    <article className={`metric-card ${tone}`}>
      <div className="metric-top">
        <span>{label}</span>
        <Icon size={19} />
      </div>
      <strong>{value}</strong>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
    </article>
  );
}

function SetupStep({ done, label, value }: { done: boolean; label: string; value: string }) {
  return (
    <div className="setup-step">
      <span className={done ? "done" : ""}>{done ? <Check size={14} /> : null}</span>
      <div>
        <strong>{label}</strong>
        <p>{value}</p>
      </div>
    </div>
  );
}

function NavButton({
  active,
  icon: Icon,
  label,
  onClick
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button aria-current={active ? "page" : undefined} className={`nav-button ${active ? "active" : ""}`} onClick={onClick} type="button">
      <Icon size={21} />
      <span>{label}</span>
    </button>
  );
}

function BrandLogo() {
  return <img aria-hidden="true" className="brand-mark" src="/logo.svg?v=quitkind-character-20260606" alt="" />;
}

function BuddyAvatar({ character, size }: { character: Character; size: "small" | "large" | "hero" }) {
  return (
    <div className={`buddy-avatar ${size}`} style={{ "--buddy": character.color, "--buddy-accent": character.accent } as CSSProperties}>
      <div className="buddy-body">
        <span className="buddy-leaf" />
        <span className="buddy-eye left" />
        <span className="buddy-eye right" />
        <span className="buddy-mouth" />
      </div>
      <span className="buddy-shadow" />
    </div>
  );
}

function ClipboardIcon() {
  return <Clipboard size={18} />;
}

function buildStats(session: AppSession | null): PufflessStats {
  if (!session) {
    return {
      clarity: 78,
      haze: 1,
      timeClear: 42,
      delayed: 12,
      streak: 6
    };
  }

  return {
    clarity: session.gamification.health_score,
    haze: session.gamification.damage_level,
    timeClear: Math.max(0, Math.round(session.summary.estimated_cigarettes_avoided + session.summary.estimated_vape_sessions_avoided)),
    delayed: session.summary.resisted_count,
    streak: session.gamification.streak_days
  };
}

function normalizeBuddyId(value: string): BuddyId {
  const match = characters.find((character) => character.id === value);
  return match?.id ?? "aero";
}

function getRescueNotice(outcome: RescueOutcome): string {
  switch (outcome) {
    case "resisted":
      return "Craving cleared. That was a real win.";
    case "delayed":
      return "Delay counts. Your buddy caught their breath.";
    case "smoked":
      return "Logged. Pick your next move.";
    case "vaped":
      return "Vape logged. Still supported.";
    case "unresolved":
    default:
      return "Still supported. Keep riding the wave.";
  }
}

function cleanError(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { detail?: string };
    return parsed.detail ?? raw;
  } catch {
    return raw;
  }
}

function formatTimelineLabel(rawDate: string, range: Extract<SummaryRange, "week" | "month">, index: number): string {
  const parsed = new Date(`${rawDate}T12:00:00`);
  if (range === "week") {
    return parsed.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 1);
  }

  const day = parsed.getDate();
  if (index === 0 || index === 29 || day % 5 === 0) {
    return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return day.toString();
}

export default App;

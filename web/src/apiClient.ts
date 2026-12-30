import type {
  AppSession,
  Circle,
  FeedItem,
  Gamification,
  MePayload,
  Quest,
  Summary,
  SummaryRange,
  TimelinePoint,
  User
} from "./pufflessTypes";

const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;
  body: string;
  isNetworkError: boolean;

  constructor(message: string, options?: { status?: number; body?: string; isNetworkError?: boolean }) {
    super(message);
    this.name = "ApiError";
    this.status = options?.status ?? 0;
    this.body = options?.body ?? message;
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

function resolveApiBaseUrl() {
  if (import.meta.env.VITE_API_URL) {
    const configured = import.meta.env.VITE_API_URL;
    // Bearer tokens must not travel over HTTP in release builds.
    if (!import.meta.env.DEV && !configured.startsWith("https://") && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(configured)) {
      throw new Error("VITE_API_URL must use HTTPS outside local development.");
    }
    return configured;
  }

  if (import.meta.env.DEV) {
    return "http://127.0.0.1:8000";
  }

  throw new Error("VITE_API_URL is required outside local development.");
}

type TokenResponse = {
  access_token: string;
  user: User;
};

type RegisterPayload = {
  displayName: string;
  email: string;
  password: string;
  habitType: string;
  cigarettesBaseline: number;
  vapeBaseline: number;
  reductionStyle: string;
  triggers: string[];
  characterType: string;
  circleMode: "create" | "join";
  circleName: string;
  inviteCode: string;
};

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers ?? {})
      }
    });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Network request failed.";
    throw new ApiError(message, { isNetworkError: true, body: message });
  }

  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(body || `Request failed with ${response.status}`, { status: response.status, body });
  }

  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

async function hydrateSession(token: string, fallbackUser?: User): Promise<AppSession> {
  const me = await request<MePayload>("/me", {}, token);
  if (!me.primary_circle_id) {
    throw new Error("This account does not have a private circle yet.");
  }

  const [circle, quest, summary, feed, gamification] = await Promise.all([
    request<Circle>(`/circles/${me.primary_circle_id}`, {}, token),
    request<Quest>("/quests/today", {}, token),
    request<Summary>("/logs/summary?range=week", {}, token),
    request<FeedItem[]>(`/circles/${me.primary_circle_id}/feed`, {}, token),
    me.gamification ? Promise.resolve(me.gamification) : request<Gamification>("/gamification/me", {}, token)
  ]);

  return {
    token,
    user: me.user ?? fallbackUser!,
    profile: me.profile,
    circle,
    quest,
    gamification,
    summary,
    feed
  };
}

export const api = {
  baseUrl: API_BASE_URL,

  async register(payload: RegisterPayload): Promise<AppSession> {
    const auth = await request<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
        display_name: payload.displayName,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Vancouver"
      })
    });

    await request(
      "/me/profile",
      {
        method: "PATCH",
        body: JSON.stringify({
          habit_type: payload.habitType,
          cigarettes_baseline_per_day: payload.cigarettesBaseline,
          vape_sessions_baseline_per_day: payload.vapeBaseline,
          reduction_style: payload.reductionStyle,
          has_breathing_concern: false,
          triggers: payload.triggers,
          character_type: payload.characterType
        })
      },
      auth.access_token
    );

    if (payload.circleMode === "create") {
      await request(
        "/circles",
        { method: "POST", body: JSON.stringify({ name: payload.circleName.trim() }) },
        auth.access_token
      );
    } else {
      await request(
        "/circles/join",
        { method: "POST", body: JSON.stringify({ invite_code: payload.inviteCode.trim() }) },
        auth.access_token
      );
    }

    return hydrateSession(auth.access_token, auth.user);
  },

  async login(email: string, password: string): Promise<AppSession> {
    const auth = await request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    return hydrateSession(auth.access_token, auth.user);
  },

  restoreSession(token: string) {
    return hydrateSession(token);
  },

  logout(token: string) {
    return request("/auth/logout", { method: "POST" }, token);
  },

  getTodayQuest(token: string) {
    return request<Quest>("/quests/today", {}, token);
  },

  getSummary(token: string, range: SummaryRange = "week") {
    return request<Summary>(`/logs/summary?range=${range}`, {}, token);
  },

  getTimeline(token: string, range: Extract<SummaryRange, "week" | "month"> = "week") {
    return request<TimelinePoint[]>(`/logs/timeline?range=${range}`, {}, token);
  },

  getCircle(token: string, circleId: string) {
    return request<Circle>(`/circles/${circleId}`, {}, token);
  },

  getFeed(token: string, circleId: string) {
    return request<FeedItem[]>(`/circles/${circleId}/feed`, {}, token);
  },

  getGamification(token: string) {
    return request<Gamification>("/gamification/me", {}, token);
  },

  createLog(token: string, circleId: string, logType: "resisted" | "cigarette" | "vape", trigger?: string) {
    return request<{ gamification: Gamification; message: string }>(
      "/logs",
      {
        method: "POST",
        body: JSON.stringify({ log_type: logType, circle_id: circleId, trigger })
      },
      token
    );
  },

  startCraving(token: string, circleId: string, trigger: string, rescueAction: string) {
    return request<{ id: string; suggested_action: string | null }>(
      "/cravings/start",
      {
        method: "POST",
        body: JSON.stringify({ circle_id: circleId, trigger, rescue_action: rescueAction })
      },
      token
    );
  },

  resolveCraving(token: string, cravingId: string, outcome: "resisted" | "delayed" | "smoked" | "vaped" | "unresolved") {
    return request(
      `/cravings/${cravingId}/resolve`,
      {
        method: "PATCH",
        body: JSON.stringify({ outcome })
      },
      token
    );
  }
};

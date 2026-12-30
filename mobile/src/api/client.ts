import type {
  AppSession,
  Circle,
  FeedItem,
  Gamification,
  LogType,
  MePayload,
  OnboardingPayload,
  Quest,
  Summary,
  User
} from "../types";

declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
  };
};

declare const __DEV__: boolean;

const API_BASE_URL = resolveApiBaseUrl();

type TokenResponse = {
  access_token: string;
  user: User;
};

type LogResponse = {
  gamification: Gamification;
  message: string;
};

type CravingResponse = {
  id: string;
  suggested_action: string | null;
};

export class ApiError extends Error {
  status: number;
  path: string;
  detail: string;
  isNetworkError: boolean;

  constructor(message: string, options: { status: number; path: string; detail: string; isNetworkError?: boolean }) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.path = options.path;
    this.detail = options.detail;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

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
  } catch {
    const detail =
      `Could not reach Puffless API at ${API_BASE_URL}. For iPhone testing, run npm run phone from the mobile folder and keep your phone on the same network.`;
    throw new ApiError(detail, { status: 0, path, detail, isNetworkError: true });
  }

  if (!response.ok) {
    const body = await response.text();
    let detail = body || `Request failed with ${response.status}`;

    try {
      const parsed = JSON.parse(body) as { detail?: string };
      if (parsed.detail) {
        detail = parsed.detail;
      }
    } catch {
      // Leave plain-text bodies alone.
    }

    throw new ApiError(detail, { status: response.status, path, detail });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

function resolveApiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (__DEV__) {
    return configured ?? "http://127.0.0.1:8000";
  }

  if (!configured) {
    throw new Error("EXPO_PUBLIC_API_URL is required outside local development.");
  }

  if (!configured.startsWith("https://")) {
    throw new Error("EXPO_PUBLIC_API_URL must use HTTPS outside local development.");
  }

  return configured;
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

  async createSession(payload: OnboardingPayload): Promise<AppSession> {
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
          has_breathing_concern: payload.hasBreathingConcern,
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

  getGamification(token: string) {
    return request<Gamification>("/gamification/me", {}, token);
  },

  getSummary(token: string) {
    return request<Summary>("/logs/summary?range=week", {}, token);
  },

  getCircle(token: string, circleId: string) {
    return request<Circle>(`/circles/${circleId}`, {}, token);
  },

  getFeed(token: string, circleId: string) {
    return request<FeedItem[]>(`/circles/${circleId}/feed`, {}, token);
  },

  createLog(token: string, circleId: string, logType: LogType, trigger?: string) {
    return request<LogResponse>(
      "/logs",
      {
        method: "POST",
        body: JSON.stringify({ log_type: logType, circle_id: circleId, trigger })
      },
      token
    );
  },

  startCraving(token: string, circleId: string, trigger: string, rescueAction?: string) {
    return request<CravingResponse>(
      "/cravings/start",
      {
        method: "POST",
        body: JSON.stringify({
          circle_id: circleId,
          trigger,
          rescue_action: rescueAction
        })
      },
      token
    );
  },

  resolveCraving(token: string, cravingId: string, outcome: string) {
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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { RESCUE_DURATION_SECONDS, formatTimer } from "./pufflessData";
import type { RescueTimerControls, RescueTimerStatus } from "./pufflessTypes";

const DEFAULT_INTERVAL_MS = 1000;

export type UseRescueTimerOptions = {
  durationSeconds?: number;
  intervalMs?: number;
  autoStart?: boolean;
  onComplete?: () => void;
};

export function useRescueTimer({
  durationSeconds = RESCUE_DURATION_SECONDS,
  intervalMs = DEFAULT_INTERVAL_MS,
  autoStart = false,
  onComplete
}: UseRescueTimerOptions = {}): RescueTimerControls {
  const initialDuration = normalizeDuration(durationSeconds);
  const safeIntervalMs = normalizeInterval(intervalMs);
  const [secondsLeft, setSecondsLeft] = useState(() => initialDuration);
  const [isRunning, setIsRunning] = useState(() => autoStart && initialDuration > 0);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!isRunning) return undefined;

    const timerId = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, safeIntervalMs);

    return () => window.clearInterval(timerId);
  }, [isRunning, safeIntervalMs]);

  useEffect(() => {
    if (!isRunning || secondsLeft > 0 || completedRef.current) return;

    completedRef.current = true;
    setIsRunning(false);
    onCompleteRef.current?.();
  }, [isRunning, secondsLeft]);

  const start = useCallback(
    (overrideDurationSeconds?: number) => {
      const nextDuration = normalizeDuration(overrideDurationSeconds ?? durationSeconds);
      completedRef.current = false;
      setSecondsLeft(nextDuration);
      setIsRunning(nextDuration > 0);
    },
    [durationSeconds]
  );

  const pause = useCallback(() => {
    setIsRunning(false);
  }, []);

  const resume = useCallback(() => {
    completedRef.current = false;
    setIsRunning((current) => current || secondsLeft > 0);
  }, [secondsLeft]);

  const reset = useCallback(
    (overrideDurationSeconds?: number) => {
      const nextDuration = normalizeDuration(overrideDurationSeconds ?? durationSeconds);
      completedRef.current = false;
      setIsRunning(false);
      setSecondsLeft(nextDuration);
    },
    [durationSeconds]
  );

  const formattedTime = useMemo(() => formatTimer(secondsLeft), [secondsLeft]);
  const progressRatio = useMemo(() => {
    const totalSeconds = Math.max(1, normalizeDuration(durationSeconds));
    return clampRatio((totalSeconds - secondsLeft) / totalSeconds);
  }, [durationSeconds, secondsLeft]);
  const status = useMemo<RescueTimerStatus>(() => {
    if (isRunning) return "running";
    if (secondsLeft <= 0) return "complete";
    if (secondsLeft < normalizeDuration(durationSeconds)) return "paused";
    return "idle";
  }, [durationSeconds, isRunning, secondsLeft]);

  return useMemo(
    () => ({
      secondsLeft,
      formattedTime,
      progressRatio,
      status,
      isRunning,
      start,
      pause,
      resume,
      reset
    }),
    [formattedTime, isRunning, pause, progressRatio, reset, resume, secondsLeft, start, status]
  );
}

function normalizeDuration(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds)) return RESCUE_DURATION_SECONDS;
  return Math.max(0, Math.floor(durationSeconds));
}

function normalizeInterval(intervalMs: number): number {
  if (!Number.isFinite(intervalMs)) return DEFAULT_INTERVAL_MS;
  return Math.max(100, Math.floor(intervalMs));
}

function clampRatio(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

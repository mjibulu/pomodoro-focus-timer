export interface FocusHistoryEntry {
  completedAt: string;
  focusMinutes: number;
  label?: string;
}

export type PomodoroPhase = "focus" | "short-break" | "long-break";

export interface PomodoroScheduleSettings {
  focusSeconds: number;
  shortBreakSeconds: number;
  longBreakSeconds: number;
  sessionsBeforeLong: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
}

export interface PomodoroScheduleState {
  phase: PomodoroPhase;
  remainingSeconds: number;
  running: boolean;
  endTime: number | null;
  completedFocus: number;
}

export interface PomodoroRecoveryResult {
  state: PomodoroScheduleState;
  focusCompletions: Array<{ completedAt: number; focusSeconds: number }>;
  transitions: number;
  recoveryLimited: boolean;
}

export function formatTimer(totalSeconds: number): string {
  const seconds = Math.max(
    0,
    Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0),
  );
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function getPomodoroPhaseDuration(
  phase: PomodoroPhase,
  settings: PomodoroScheduleSettings,
): number {
  const raw =
    phase === "focus"
      ? settings.focusSeconds
      : phase === "short-break"
        ? settings.shortBreakSeconds
        : settings.longBreakSeconds;
  return Math.max(1, Math.round(Number.isFinite(raw) ? raw : 1));
}

export function recoverPomodoroSchedule(
  source: PomodoroScheduleState,
  settings: PomodoroScheduleSettings,
  now: number,
  transitionLimit = 500,
): PomodoroRecoveryResult {
  const safeNow = Number.isFinite(now) ? now : Date.now();
  const sessionsBeforeLong = Math.max(
    1,
    Math.round(
      Number.isFinite(settings.sessionsBeforeLong)
        ? settings.sessionsBeforeLong
        : 1,
    ),
  );
  let state: PomodoroScheduleState = {
    phase: source.phase,
    remainingSeconds: Math.max(
      0,
      Math.round(
        Number.isFinite(source.remainingSeconds)
          ? source.remainingSeconds
          : getPomodoroPhaseDuration(source.phase, settings),
      ),
    ),
    running: Boolean(source.running && Number.isFinite(source.endTime)),
    endTime:
      source.running && Number.isFinite(source.endTime)
        ? Number(source.endTime)
        : null,
    completedFocus: Math.max(
      0,
      Math.round(
        Number.isFinite(source.completedFocus) ? source.completedFocus : 0,
      ),
    ),
  };
  const focusCompletions: PomodoroRecoveryResult["focusCompletions"] = [];
  let transitions = 0;
  const limit = Math.max(1, Math.round(transitionLimit));

  while (
    state.running &&
    state.endTime !== null &&
    state.endTime <= safeNow &&
    transitions < limit
  ) {
    const completedAt = state.endTime;
    if (state.phase === "focus") {
      state.completedFocus += 1;
      focusCompletions.push({
        completedAt,
        focusSeconds: getPomodoroPhaseDuration("focus", settings),
      });
      state.phase =
        state.completedFocus % sessionsBeforeLong === 0
          ? "long-break"
          : "short-break";
      state.running = settings.autoStartBreaks;
    } else {
      state.phase = "focus";
      state.running = settings.autoStartFocus;
    }

    state.remainingSeconds = getPomodoroPhaseDuration(state.phase, settings);
    state.endTime = state.running
      ? completedAt + state.remainingSeconds * 1_000
      : null;
    transitions += 1;
  }

  const recoveryLimited =
    state.running &&
    state.endTime !== null &&
    state.endTime <= safeNow &&
    transitions >= limit;

  if (recoveryLimited) {
    state = {
      ...state,
      running: false,
      endTime: null,
      remainingSeconds: getPomodoroPhaseDuration(state.phase, settings),
    };
  } else if (state.running && state.endTime !== null) {
    state.remainingSeconds = Math.max(
      0,
      Math.ceil((state.endTime - safeNow) / 1_000),
    );
  }

  return { state, focusCompletions, transitions, recoveryLimited };
}

export function summarizeFocusHistory(
  entries: readonly FocusHistoryEntry[],
  now: Date,
  weekStartsOn = 1,
): { todayMinutes: number; weekMinutes: number; sessions: number } {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(startOfToday);
  const daysSinceWeekStart = (startOfWeek.getDay() - weekStartsOn + 7) % 7;
  startOfWeek.setDate(startOfWeek.getDate() - daysSinceWeekStart);

  let todayMinutes = 0;
  let weekMinutes = 0;
  for (const entry of entries) {
    const completedAt = new Date(entry.completedAt);
    if (Number.isNaN(completedAt.getTime())) continue;
    if (completedAt >= startOfWeek && completedAt <= now) {
      weekMinutes += entry.focusMinutes;
      if (completedAt >= startOfToday) todayMinutes += entry.focusMinutes;
    }
  }
  return { todayMinutes, weekMinutes, sessions: entries.length };
}

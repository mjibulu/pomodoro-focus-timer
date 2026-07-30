import {
  formatTimer,
  getPomodoroPhaseDuration,
  recoverPomodoroSchedule,
  summarizeFocusHistory,
  type PomodoroScheduleSettings,
} from "../pomodoro";

const settings: PomodoroScheduleSettings = {
  focusSeconds: 60,
  shortBreakSeconds: 20,
  longBreakSeconds: 40,
  sessionsBeforeLong: 2,
  autoStartBreaks: true,
  autoStartFocus: true,
};

describe("public Pomodoro utilities", () => {
  it("formats safe timer values and resolves phase durations", () => {
    expect(formatTimer(3661)).toBe("01:01:01");
    expect(formatTimer(Number.NaN)).toBe("00:00:00");
    expect(getPomodoroPhaseDuration("focus", settings)).toBe(60);
    expect(
      getPomodoroPhaseDuration("short-break", {
        ...settings,
        shortBreakSeconds: Number.NaN,
      }),
    ).toBe(1);
  });

  it("recovers multiple automatic phases from absolute deadlines", () => {
    const result = recoverPomodoroSchedule(
      {
        phase: "focus",
        remainingSeconds: 60,
        running: true,
        endTime: 60_000,
        completedFocus: 0,
      },
      settings,
      150_000,
    );

    expect(result.state).toEqual({
      phase: "long-break",
      remainingSeconds: 30,
      running: true,
      endTime: 180_000,
      completedFocus: 2,
    });
    expect(result.focusCompletions).toEqual([
      { completedAt: 60_000, focusSeconds: 60 },
      { completedAt: 140_000, focusSeconds: 60 },
    ]);
    expect(result.transitions).toBe(3);
  });

  it("stops when automatic transitions are disabled or recovery is bounded", () => {
    const stopped = recoverPomodoroSchedule(
      {
        phase: "focus",
        remainingSeconds: 60,
        running: true,
        endTime: 10_000,
        completedFocus: 3,
      },
      {
        ...settings,
        sessionsBeforeLong: 4,
        autoStartBreaks: false,
        autoStartFocus: false,
      },
      80_000,
    );
    expect(stopped.state).toMatchObject({
      phase: "long-break",
      running: false,
      completedFocus: 4,
    });

    const bounded = recoverPomodoroSchedule(
      {
        phase: "focus",
        remainingSeconds: 1,
        running: true,
        endTime: 1_000,
        completedFocus: 0,
      },
      {
        ...settings,
        focusSeconds: 1,
        shortBreakSeconds: 1,
        longBreakSeconds: 1,
      },
      20_000,
      2,
    );
    expect(bounded.recoveryLimited).toBe(true);
    expect(bounded.state.running).toBe(false);
  });

  it("summarizes today and the current Monday-based week", () => {
    const now = new Date("2026-07-27T12:00:00Z");
    expect(
      summarizeFocusHistory(
        [
          { completedAt: "2026-07-27T09:00:00Z", focusMinutes: 25 },
          { completedAt: "2026-07-26T09:00:00Z", focusMinutes: 30 },
          { completedAt: "invalid", focusMinutes: 99 },
        ],
        now,
      ),
    ).toEqual({ todayMinutes: 25, weekMinutes: 25, sessions: 3 });
  });
});

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, } from "react";
import { CopyButton } from "../components/CopyButton";
import { DownloadButton } from "../components/DownloadButton";
import { formatTimer, getPomodoroPhaseDuration, recoverPomodoroSchedule, summarizeFocusHistory, type FocusHistoryEntry, type PomodoroPhase, type PomodoroScheduleSettings, type PomodoroScheduleState, } from "../lib/public-tools/pomodoro";
const HISTORY_KEY = "pomodoro-focus-timer:history:v1";
const SETTINGS_KEY = "pomodoro-focus-timer:settings:v2";
const TIMER_KEY = "pomodoro-focus-timer:timer:v2";
const MAX_HISTORY = 100;
const MAX_TASK_LENGTH = 80;
interface Settings {
    focus: number;
    shortBreak: number;
    longBreak: number;
    sessionsBeforeLong: number;
    dailyGoal: number;
    autoStartBreaks: boolean;
    autoStartFocus: boolean;
    sound: boolean;
}
interface TimerState extends PomodoroScheduleState {
    focusLabel: string;
}
interface Preset {
    label: string;
    focus: number;
    shortBreak: number;
    longBreak: number;
    sessionsBeforeLong: number;
}
const DEFAULT_SETTINGS: Settings = {
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
    sessionsBeforeLong: 4,
    dailyGoal: 100,
    autoStartBreaks: false,
    autoStartFocus: false,
    sound: false,
};
const PRESETS: readonly Preset[] = [
    {
        label: "Classic",
        focus: 25,
        shortBreak: 5,
        longBreak: 15,
        sessionsBeforeLong: 4,
    },
    {
        label: "Deep work",
        focus: 50,
        shortBreak: 10,
        longBreak: 25,
        sessionsBeforeLong: 2,
    },
    {
        label: "Quick sprint",
        focus: 15,
        shortBreak: 3,
        longBreak: 10,
        sessionsBeforeLong: 4,
    },
] as const;
function createTimer(settings = DEFAULT_SETTINGS): TimerState {
    return {
        phase: "focus",
        remainingSeconds: settings.focus * 60,
        running: false,
        endTime: null,
        completedFocus: 0,
        focusLabel: "",
    };
}
function clampInteger(value: unknown, fallback: number, min: number, max: number) {
    return typeof value === "number" && Number.isFinite(value)
        ? Math.min(max, Math.max(min, Math.round(value)))
        : fallback;
}
function sanitizeSettings(value: unknown): Settings {
    if (!value || typeof value !== "object")
        return DEFAULT_SETTINGS;
    const candidate = value as Partial<Settings>;
    return {
        focus: clampInteger(candidate.focus, DEFAULT_SETTINGS.focus, 1, 180),
        shortBreak: clampInteger(candidate.shortBreak, DEFAULT_SETTINGS.shortBreak, 1, 180),
        longBreak: clampInteger(candidate.longBreak, DEFAULT_SETTINGS.longBreak, 1, 180),
        sessionsBeforeLong: clampInteger(candidate.sessionsBeforeLong, DEFAULT_SETTINGS.sessionsBeforeLong, 1, 12),
        dailyGoal: clampInteger(candidate.dailyGoal, DEFAULT_SETTINGS.dailyGoal, 1, 600),
        autoStartBreaks: typeof candidate.autoStartBreaks === "boolean"
            ? candidate.autoStartBreaks
            : DEFAULT_SETTINGS.autoStartBreaks,
        autoStartFocus: typeof candidate.autoStartFocus === "boolean"
            ? candidate.autoStartFocus
            : DEFAULT_SETTINGS.autoStartFocus,
        sound: typeof candidate.sound === "boolean"
            ? candidate.sound
            : DEFAULT_SETTINGS.sound,
    };
}
function isPhase(value: unknown): value is PomodoroPhase {
    return value === "focus" || value === "short-break" || value === "long-break";
}
function sanitizeTimer(value: unknown, settings: Settings): TimerState {
    const fallback = createTimer(settings);
    if (!value || typeof value !== "object")
        return fallback;
    const candidate = value as Partial<TimerState>;
    const phase = isPhase(candidate.phase) ? candidate.phase : "focus";
    const maximum = 180 * 60;
    const remainingSeconds = clampInteger(candidate.remainingSeconds, phase === "focus"
        ? settings.focus * 60
        : phase === "short-break"
            ? settings.shortBreak * 60
            : settings.longBreak * 60, 0, maximum);
    const running = candidate.running === true &&
        typeof candidate.endTime === "number" &&
        Number.isFinite(candidate.endTime);
    return {
        phase,
        remainingSeconds,
        running,
        endTime: running ? candidate.endTime! : null,
        completedFocus: clampInteger(candidate.completedFocus, 0, 0, 1000000),
        focusLabel: typeof candidate.focusLabel === "string"
            ? candidate.focusLabel.trim().slice(0, MAX_TASK_LENGTH)
            : "",
    };
}
function sanitizeHistory(value: unknown): FocusHistoryEntry[] {
    if (!Array.isArray(value))
        return [];
    return value
        .filter((entry): entry is FocusHistoryEntry => {
        if (!entry || typeof entry !== "object")
            return false;
        const candidate = entry as FocusHistoryEntry;
        return (typeof candidate.completedAt === "string" &&
            Number.isFinite(new Date(candidate.completedAt).getTime()) &&
            typeof candidate.focusMinutes === "number" &&
            Number.isFinite(candidate.focusMinutes) &&
            candidate.focusMinutes > 0 &&
            candidate.focusMinutes <= 180);
    })
        .map((entry) => ({
        completedAt: entry.completedAt,
        focusMinutes: entry.focusMinutes,
        label: typeof entry.label === "string"
            ? entry.label.trim().slice(0, MAX_TASK_LENGTH)
            : undefined,
    }))
        .slice(0, MAX_HISTORY);
}
function phaseLabel(phase: PomodoroPhase): string {
    if (phase === "focus")
        return "Focus";
    return phase === "short-break" ? "Short break" : "Long break";
}
function escapeCsv(value: string | number): string {
    const text = String(value);
    return /[",\r\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function playFocusSound() {
    const AudioContextClass = window.AudioContext ??
        (window as typeof window & {
            webkitAudioContext?: typeof AudioContext;
        }).webkitAudioContext;
    if (!AudioContextClass)
        return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(660, context.currentTime);
    oscillator.frequency.setValueAtTime(880, context.currentTime + 0.2);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.15, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.55);
    oscillator.addEventListener("ended", () => void context.close());
}
export function PomodoroFocusTimerTool() {
    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [timer, setTimer] = useState<TimerState>(() => createTimer());
    const [taskLabel, setTaskLabel] = useState("");
    const [history, setHistory] = useState<FocusHistoryEntry[]>([]);
    const [announcement, setAnnouncement] = useState("");
    const [confirmClear, setConfirmClear] = useState(false);
    const hydrated = useRef(false);
    const timerRef = useRef(timer);
    const scheduleSettings = useMemo<PomodoroScheduleSettings>(() => ({
        focusSeconds: settings.focus * 60,
        shortBreakSeconds: settings.shortBreak * 60,
        longBreakSeconds: settings.longBreak * 60,
        sessionsBeforeLong: settings.sessionsBeforeLong,
        autoStartBreaks: settings.autoStartBreaks,
        autoStartFocus: settings.autoStartFocus,
    }), [settings]);
    const updateTimer = useCallback((updater: TimerState | ((current: TimerState) => TimerState)) => {
        setTimer((current) => {
            const next = typeof updater === "function" ? updater(current) : updater;
            timerRef.current = next;
            return next;
        });
    }, []);
    const addCompletions = useCallback((completions: Array<{
        completedAt: number;
        focusSeconds: number;
    }>, label: string) => {
        if (!completions.length)
            return;
        const additions = completions.map((completion) => ({
            completedAt: new Date(completion.completedAt).toISOString(),
            focusMinutes: completion.focusSeconds / 60,
            label: label || undefined,
        }));
        setHistory((current) => [...additions.reverse(), ...current].slice(0, MAX_HISTORY));
    }, []);
    const synchronizeTimer = useCallback((now = Date.now()) => {
        const current = timerRef.current;
        if (!current.running)
            return;
        const result = recoverPomodoroSchedule(current, scheduleSettings, now);
        const next: TimerState = {
            ...result.state,
            focusLabel: current.focusLabel,
        };
        if (next.phase !== current.phase ||
            next.remainingSeconds !== current.remainingSeconds ||
            next.running !== current.running ||
            next.endTime !== current.endTime ||
            next.completedFocus !== current.completedFocus) {
            updateTimer(next);
        }
        addCompletions(result.focusCompletions, current.focusLabel);
        if (result.transitions > 0) {
            if (settings.sound)
                playFocusSound();
            setAnnouncement(result.recoveryLimited
                ? `Timer recovery stopped after many missed cycles. ${phaseLabel(next.phase)} is ready.`
                : `${phaseLabel(next.phase)} is ${next.running ? "running" : "ready"}.`);
        }
    }, [addCompletions, scheduleSettings, settings.sound, updateTimer]);
    useEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            let nextSettings = DEFAULT_SETTINGS;
            let nextHistory: FocusHistoryEntry[] = [];
            let nextTimer = createTimer();
            try {
                nextSettings = sanitizeSettings(JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "null"));
                nextHistory = sanitizeHistory(JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? "[]"));
                nextTimer = sanitizeTimer(JSON.parse(window.localStorage.getItem(TIMER_KEY) ?? "null"), nextSettings);
            }
            catch {
                // Malformed stored data is replaced with safe defaults.
            }
            const recovered = recoverPomodoroSchedule(nextTimer, {
                focusSeconds: nextSettings.focus * 60,
                shortBreakSeconds: nextSettings.shortBreak * 60,
                longBreakSeconds: nextSettings.longBreak * 60,
                sessionsBeforeLong: nextSettings.sessionsBeforeLong,
                autoStartBreaks: nextSettings.autoStartBreaks,
                autoStartFocus: nextSettings.autoStartFocus,
            }, Date.now());
            const restoredTimer: TimerState = {
                ...recovered.state,
                focusLabel: nextTimer.focusLabel,
            };
            const recoveredHistory = recovered.focusCompletions.map((completion) => ({
                completedAt: new Date(completion.completedAt).toISOString(),
                focusMinutes: completion.focusSeconds / 60,
                label: nextTimer.focusLabel || undefined,
            }));
            nextHistory = [...recoveredHistory.reverse(), ...nextHistory].slice(0, MAX_HISTORY);
            setSettings(nextSettings);
            setHistory(nextHistory);
            setTaskLabel(nextTimer.focusLabel);
            timerRef.current = restoredTimer;
            setTimer(restoredTimer);
            if (recovered.transitions > 0) {
                setAnnouncement(`${recovered.focusCompletions.length || "The"} missed focus session${recovered.focusCompletions.length === 1 ? "" : "s"} recovered.`);
            }
            hydrated.current = true;
        });
        return () => window.cancelAnimationFrame(frame);
    }, []);
    useEffect(() => {
        if (!hydrated.current)
            return;
        try {
            window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        }
        catch {
            // Storage is optional.
        }
    }, [settings]);
    useEffect(() => {
        if (!hydrated.current)
            return;
        try {
            window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
        }
        catch {
            // Storage is optional.
        }
    }, [history]);
    const persistedRemaining = timer.running ? null : timer.remainingSeconds;
    const timerToPersist = useMemo<TimerState>(() => ({
        phase: timer.phase,
        remainingSeconds: persistedRemaining ?? 0,
        running: timer.running,
        endTime: timer.endTime,
        completedFocus: timer.completedFocus,
        focusLabel: timer.focusLabel,
    }), [
        persistedRemaining,
        timer.completedFocus,
        timer.endTime,
        timer.focusLabel,
        timer.phase,
        timer.running,
    ]);
    useEffect(() => {
        if (!hydrated.current)
            return;
        try {
            window.localStorage.setItem(TIMER_KEY, JSON.stringify(timerToPersist));
        }
        catch {
            // Storage is optional.
        }
    }, [timerToPersist]);
    useEffect(() => {
        if (!timer.running)
            return;
        const interval = window.setInterval(() => synchronizeTimer(), 250);
        const synchronizeVisibleTimer = () => {
            if (document.visibilityState === "visible")
                synchronizeTimer();
        };
        document.addEventListener("visibilitychange", synchronizeVisibleTimer);
        const synchronizeFocusedTimer = () => synchronizeTimer();
        window.addEventListener("focus", synchronizeFocusedTimer);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener("visibilitychange", synchronizeVisibleTimer);
            window.removeEventListener("focus", synchronizeFocusedTimer);
        };
    }, [synchronizeTimer, timer.running]);
    const totalDuration = getPomodoroPhaseDuration(timer.phase, scheduleSettings);
    const progress = totalDuration
        ? Math.min(100, Math.max(0, ((totalDuration - timer.remainingSeconds) / totalDuration) * 100))
        : 0;
    const displayTime = timer.remainingSeconds >= 3600
        ? formatTimer(timer.remainingSeconds)
        : formatTimer(timer.remainingSeconds).slice(3);
    const summary = useMemo(() => summarizeFocusHistory(history, new Date()), [history]);
    const goalProgress = Math.min(100, (summary.todayMinutes / settings.dailyGoal) * 100);
    useEffect(() => {
        if (!timer.running)
            return;
        const originalTitle = document.title;
        document.title = `${displayTime} · ${phaseLabel(timer.phase)} | Pomodoro Timer`;
        return () => {
            document.title = originalTitle;
        };
    }, [displayTime, timer.phase, timer.running]);
    const startOrPause = useCallback(() => {
        synchronizeTimer();
        const current = timerRef.current;
        if (current.running) {
            const remainingSeconds = current.endTime === null
                ? current.remainingSeconds
                : Math.max(0, Math.ceil((current.endTime - Date.now()) / 1000));
            updateTimer({
                ...current,
                remainingSeconds,
                running: false,
                endTime: null,
            });
            setAnnouncement(`${phaseLabel(current.phase)} paused.`);
            return;
        }
        const remainingSeconds = current.remainingSeconds > 0
            ? current.remainingSeconds
            : getPomodoroPhaseDuration(current.phase, scheduleSettings);
        const next = {
            ...current,
            remainingSeconds,
            running: true,
            endTime: Date.now() + remainingSeconds * 1000,
            focusLabel: current.phase === "focus"
                ? taskLabel.trim().slice(0, MAX_TASK_LENGTH)
                : current.focusLabel,
        };
        updateTimer(next);
        setAnnouncement(`${phaseLabel(current.phase)} started.`);
    }, [scheduleSettings, synchronizeTimer, taskLabel, updateTimer]);
    const resetTimer = useCallback(() => {
        const current = timerRef.current;
        updateTimer({
            ...current,
            remainingSeconds: getPomodoroPhaseDuration(current.phase, scheduleSettings),
            running: false,
            endTime: null,
            focusLabel: current.phase === "focus"
                ? taskLabel.trim().slice(0, MAX_TASK_LENGTH)
                : current.focusLabel,
        });
        setAnnouncement(`${phaseLabel(current.phase)} reset.`);
    }, [scheduleSettings, taskLabel, updateTimer]);
    const skipPhase = useCallback(() => {
        const current = timerRef.current;
        const nextPhase: PomodoroPhase = current.phase === "focus" ? "short-break" : "focus";
        updateTimer({
            ...current,
            phase: nextPhase,
            remainingSeconds: getPomodoroPhaseDuration(nextPhase, scheduleSettings),
            running: false,
            endTime: null,
            focusLabel: nextPhase === "focus"
                ? taskLabel.trim().slice(0, MAX_TASK_LENGTH)
                : current.focusLabel,
        });
        setAnnouncement(`${phaseLabel(nextPhase)} is ready.`);
    }, [scheduleSettings, taskLabel, updateTimer]);
    useEffect(() => {
        const handleKeyboard = (event: KeyboardEvent) => {
            const target = event.target;
            if ((target instanceof Element &&
                target.matches("input, textarea, select, button, [contenteditable]")) ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey) {
                return;
            }
            if (event.code === "Space") {
                event.preventDefault();
                startOrPause();
            }
            else if (event.key.toLowerCase() === "r") {
                resetTimer();
            }
            else if (event.key.toLowerCase() === "s") {
                skipPhase();
            }
        };
        window.addEventListener("keydown", handleKeyboard);
        return () => window.removeEventListener("keydown", handleKeyboard);
    }, [resetTimer, skipPhase, startOrPause]);
    const selectPhase = (nextPhase: PomodoroPhase) => {
        if (timer.running)
            return;
        updateTimer((current) => ({
            ...current,
            phase: nextPhase,
            remainingSeconds: getPomodoroPhaseDuration(nextPhase, scheduleSettings),
            endTime: null,
            focusLabel: nextPhase === "focus"
                ? taskLabel.trim().slice(0, MAX_TASK_LENGTH)
                : current.focusLabel,
        }));
        setAnnouncement(`${phaseLabel(nextPhase)} selected.`);
    };
    const updateNumber = (key: "focus" | "shortBreak" | "longBreak" | "sessionsBeforeLong" | "dailyGoal", value: number) => {
        const maximum = key === "sessionsBeforeLong" ? 12 : key === "dailyGoal" ? 600 : 180;
        const normalized = Math.min(maximum, Math.max(1, Math.round(value || 1)));
        setSettings((current) => ({ ...current, [key]: normalized }));
        const matchesPhase = (key === "focus" && timer.phase === "focus") ||
            (key === "shortBreak" && timer.phase === "short-break") ||
            (key === "longBreak" && timer.phase === "long-break");
        if (!timer.running && matchesPhase) {
            updateTimer((current) => ({
                ...current,
                remainingSeconds: normalized * 60,
            }));
        }
    };
    const applyPreset = (preset: Preset) => {
        if (timer.running)
            return;
        const nextSettings = {
            ...settings,
            focus: preset.focus,
            shortBreak: preset.shortBreak,
            longBreak: preset.longBreak,
            sessionsBeforeLong: preset.sessionsBeforeLong,
        };
        setSettings(nextSettings);
        updateTimer((current) => ({
            ...current,
            remainingSeconds: current.phase === "focus"
                ? preset.focus * 60
                : current.phase === "short-break"
                    ? preset.shortBreak * 60
                    : preset.longBreak * 60,
        }));
        setAnnouncement(`${preset.label} preset applied.`);
    };
    const historyCsv = useMemo(() => [
        "completed_at,task,focus_minutes",
        ...history.map((entry) => [
            escapeCsv(entry.completedAt),
            escapeCsv(entry.label ?? ""),
            escapeCsv(entry.focusMinutes),
        ].join(",")),
    ].join("\n"), [history]);
    const historySummary = history.length
        ? `Focus history: ${summary.todayMinutes} minutes today, ${summary.weekMinutes} minutes this week, ${summary.sessions} saved sessions.`
        : "";
    return (<div className="pomodoro-layout">
      <section className={`pomodoro-timer-panel phase-${timer.phase}`} aria-labelledby="pomodoro-timer-heading">
        <div className="pomodoro-phase-tabs" role="tablist" aria-label="Timer phase">
          {(["focus", "short-break", "long-break"] as const).map((candidate) => (<button key={candidate} type="button" role="tab" aria-selected={timer.phase === candidate} disabled={timer.running} onClick={() => selectPhase(candidate)}>
                <strong>{phaseLabel(candidate)}</strong>
                <span>
                  {Math.round(getPomodoroPhaseDuration(candidate, scheduleSettings) / 60)}{" "}
                  min
                </span>
              </button>))}
        </div>

        <label className="pomodoro-task-field">
          <span>What are you focusing on?</span>
          <input value={taskLabel} maxLength={MAX_TASK_LENGTH} placeholder="Optional task, project, or study topic" onChange={(event) => setTaskLabel(event.target.value)}/>
          <small>{taskLabel.length}/{MAX_TASK_LENGTH}</small>
        </label>

        <div className="pomodoro-cycle-dots" role="img" aria-label={`${timer.completedFocus % settings.sessionsBeforeLong} of ${settings.sessionsBeforeLong} focus sessions completed in this cycle`}>
          {Array.from({ length: settings.sessionsBeforeLong }, (_, index) => (<span key={index} className={index < timer.completedFocus % settings.sessionsBeforeLong
                ? "complete"
                : ""}/>))}
        </div>

        <div className="pomodoro-dial" style={{ "--timer-progress": `${progress}%` } as CSSProperties}>
          <span id="pomodoro-timer-heading">{phaseLabel(timer.phase)}</span>
          <strong aria-label={`${phaseLabel(timer.phase)}, ${formatTimer(timer.remainingSeconds)} remaining`}>
            {displayTime}
          </strong>
          <small>
            {timer.phase === "focus"
            ? `Session ${(timer.completedFocus % settings.sessionsBeforeLong) + 1} of ${settings.sessionsBeforeLong}`
            : timer.focusLabel || "Take a real break"}
          </small>
        </div>

        <div className="pomodoro-actions">
          <button type="button" className="primary-button" onClick={startOrPause} aria-keyshortcuts="Space">
            {timer.running ? "Pause" : timer.remainingSeconds < totalDuration ? "Resume" : "Start"}
          </button>
          <button type="button" className="secondary-button" onClick={resetTimer} aria-keyshortcuts="R">
            Reset
          </button>
          <button type="button" className="text-button" onClick={skipPhase} aria-keyshortcuts="S">
            Skip phase
          </button>
        </div>
        <p className="pomodoro-shortcuts">
          Keyboard: <kbd>Space</kbd> start or pause · <kbd>R</kbd> reset ·{" "}
          <kbd>S</kbd> skip
        </p>
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </section>

      <aside className="pomodoro-settings" aria-labelledby="pomodoro-settings-heading">
        <div className="pomodoro-settings-heading">
          <div>
            <h2 id="pomodoro-settings-heading">Timer settings</h2>
            <p>Durations lock while a timer is running.</p>
          </div>
        </div>
        <div className="pomodoro-presets" aria-label="Timer presets">
          {PRESETS.map((preset) => (<button type="button" key={preset.label} disabled={timer.running} onClick={() => applyPreset(preset)}>
              {preset.label}
            </button>))}
        </div>
        <div className="pomodoro-setting-grid">
          <label>
            <span>Focus minutes</span>
            <input type="number" min="1" max="180" value={settings.focus} disabled={timer.running} onChange={(event) => updateNumber("focus", Number(event.target.value))}/>
          </label>
          <label>
            <span>Short break</span>
            <input type="number" min="1" max="180" value={settings.shortBreak} disabled={timer.running} onChange={(event) => updateNumber("shortBreak", Number(event.target.value))}/>
          </label>
          <label>
            <span>Long break</span>
            <input type="number" min="1" max="180" value={settings.longBreak} disabled={timer.running} onChange={(event) => updateNumber("longBreak", Number(event.target.value))}/>
          </label>
          <label>
            <span>Sessions per cycle</span>
            <input type="number" min="1" max="12" value={settings.sessionsBeforeLong} disabled={timer.running} onChange={(event) => updateNumber("sessionsBeforeLong", Number(event.target.value))}/>
          </label>
          <label className="pomodoro-goal-field">
            <span>Daily focus goal</span>
            <div>
              <input type="number" min="1" max="600" value={settings.dailyGoal} onChange={(event) => updateNumber("dailyGoal", Number(event.target.value))}/>
              <span>minutes</span>
            </div>
          </label>
        </div>
        <label className="checkbox-field">
          <input type="checkbox" checked={settings.autoStartBreaks} onChange={(event) => setSettings((current) => ({
            ...current,
            autoStartBreaks: event.target.checked,
        }))}/>
          Start breaks automatically
        </label>
        <label className="checkbox-field">
          <input type="checkbox" checked={settings.autoStartFocus} onChange={(event) => setSettings((current) => ({
            ...current,
            autoStartFocus: event.target.checked,
        }))}/>
          Start focus sessions automatically
        </label>
        <div className="timer-sound-control">
          <label className="checkbox-field">
            <input type="checkbox" checked={settings.sound} onChange={(event) => setSettings((current) => ({
            ...current,
            sound: event.target.checked,
        }))}/>
            Completion sound
          </label>
          <button type="button" className="text-button" disabled={!settings.sound} onClick={playFocusSound}>
            Test sound
          </button>
        </div>
      </aside>

      <section className="focus-history" aria-labelledby="focus-history-heading">
        <div className="focus-history-heading">
          <div>
            <h2 id="focus-history-heading">Focus history</h2>
            <p>Completed sessions are kept in this browser.</p>
          </div>
          <div className="focus-history-actions">
            <CopyButton text={historySummary} toolSlug="pomodoro-focus-timer" ariaLabel="Copy focus summary">
              Copy summary
            </CopyButton>
            <DownloadButton content={history.length ? historyCsv : ""} filename="pomodoro-focus-history.csv" mimeType="text/csv;charset=utf-8" toolSlug="pomodoro-focus-timer">
              Download CSV
            </DownloadButton>
            {history.length && !confirmClear ? (<button type="button" className="text-button danger" onClick={() => setConfirmClear(true)}>
                Clear history
              </button>) : null}
          </div>
        </div>

        {confirmClear ? (<div className="pomodoro-clear-confirm" role="alert">
            <span>Delete all saved focus sessions?</span>
            <button type="button" className="danger-button" onClick={() => {
                setHistory([]);
                setConfirmClear(false);
            }}>
              Delete history
            </button>
            <button type="button" className="secondary-button" onClick={() => setConfirmClear(false)}>
              Cancel
            </button>
          </div>) : null}

        <div className="focus-summary">
          <div>
            <span>Today</span>
            <strong>{summary.todayMinutes} min</strong>
          </div>
          <div>
            <span>This week</span>
            <strong>{summary.weekMinutes} min</strong>
          </div>
          <div>
            <span>Saved sessions</span>
            <strong>{summary.sessions}</strong>
          </div>
          <div className="focus-goal-summary">
            <span>Daily goal</span>
            <strong>
              {summary.todayMinutes} / {settings.dailyGoal} min
            </strong>
            <span className="focus-goal-track" aria-hidden="true">
              <span style={{ width: `${goalProgress}%` }}/>
            </span>
          </div>
        </div>

        {history.length ? (<ul className="focus-history-list">
            {history.slice(0, 10).map((entry, index) => (<li key={`${entry.completedAt}-${entry.focusMinutes}-${index}`}>
                <span>
                  <strong>{entry.label || "Focus session"}</strong>
                  <small>
                    {new Intl.DateTimeFormat("en-GB", {
                    dateStyle: "medium",
                    timeStyle: "short",
                }).format(new Date(entry.completedAt))}
                  </small>
                </span>
                <strong>{entry.focusMinutes} min</strong>
              </li>))}
          </ul>) : (<p className="focus-history-empty">
            Complete a focus session to start your history.
          </p>)}
      </section>
    </div>);
}

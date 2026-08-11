import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach } from "vitest";
import { App } from "./App";

const SETTINGS_KEY = "pomodoro-focus-timer:settings:v2";
const TIMER_KEY = "pomodoro-focus-timer:timer:v2";
const HISTORY_KEY = "pomodoro-focus-timer:history:v1";

describe("Pomodoro & Focus Timer", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("restores settings and recovers a completed focus deadline", async () => {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        focus: 1,
        shortBreak: 2,
        longBreak: 3,
        sessionsBeforeLong: 4,
        dailyGoal: 30,
        autoStartBreaks: false,
        autoStartFocus: false,
        sound: false,
      }),
    );
    window.localStorage.setItem(
      TIMER_KEY,
      JSON.stringify({
        phase: "focus",
        remainingSeconds: 1,
        running: true,
        endTime: Date.now() - 1_000,
        completedFocus: 0,
        focusLabel: "Recovered task",
      }),
    );
    render(<App />);

    expect(
      await screen.findByRole("tab", { name: /Short break 2 min/u }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByText("Recovered task")).toHaveLength(2);
    await waitFor(() => {
      expect(
        JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? "[]"),
      ).toHaveLength(1);
    });
  });

  it("applies presets and supports start, pause, and keyboard phase changes", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Quick sprint" }));
    expect(screen.getByRole("spinbutton", { name: "Focus" })).toHaveValue(
      15,
    );
    await user.type(
      screen.getByRole("textbox", { name: /Task/u }),
      "Public repository",
    );
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pause" }));

    fireEvent.keyDown(window, { key: "s" });
    expect(screen.getByRole("tab", { name: /Short break/u })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("requires confirmation before clearing bounded history", async () => {
    const user = userEvent.setup();
    const history = Array.from({ length: 12 }, (_, index) => ({
      completedAt: new Date(2026, 6, index + 1).toISOString(),
      focusMinutes: 25,
      label: `Task ${index + 1}`,
    }));
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    render(<App />);

    await screen.findByText("Task 1");
    const list = document.querySelector<HTMLUListElement>(".focus-history-list");
    expect(list).not.toBeNull();
    if (!list) throw new Error("Focus history list was not rendered.");
    expect(within(list).getAllByRole("listitem")).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "Clear history" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Delete all sessions?",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

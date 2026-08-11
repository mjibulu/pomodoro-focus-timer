import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { IntlProvider, type AbstractIntlMessages } from "use-intl";
import { Tool } from "../tool/Tool";
import messages from "../tool/messages.json";

type Theme = "light" | "dark";

function preferredTheme(): Theme {
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function App() {
  const [theme, setTheme] = useState<Theme>(preferredTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="site-title" href="./" aria-label="Pomodoro & Focus Timer home">
          Pomodoro & Focus Timer
        </a>
        <button
          className="icon-button"
          type="button"
          aria-label={`Use ${theme === "light" ? "dark" : "light"} theme`}
          onClick={() =>
            setTheme((current) => (current === "light" ? "dark" : "light"))
          }
        >
          {theme === "light" ? <Moon aria-hidden /> : <Sun aria-hidden />}
        </button>
      </header>

      <main>
        <section className="tool-introduction" aria-labelledby="tool-title">
          <p className="eyebrow">Browser-local utility</p>
          <h1 id="tool-title">Pomodoro & Focus Timer</h1>
          <p>Plan focus and break cycles with configurable durations, resilient deadlines, task labels, daily goals, and bounded local history.</p>
        </section>

        <section className="tool-workspace" aria-label="Tool workspace">
          <IntlProvider
            locale="en"
            messages={messages as unknown as AbstractIntlMessages}
          >
            <Tool />
          </IntlProvider>
        </section>

        <details className="information-section">
          <summary>How to use this tool</summary>
          <div className="information-content">
            <ol>
            <li>{"Choose a schedule preset or set the focus, short-break, long-break, cycle, and daily-goal values."}</li>
            <li>{"Add an optional task or study label and select whether cycles and sounds should run automatically."}</li>
            <li>{"Select a phase and start the timer; use pause, resume, reset, skip, or the displayed keyboard shortcuts as needed."}</li>
            <li>{"Follow the cycle indicators and daily-goal progress while completed focus sessions are recorded."}</li>
            <li>{"Review the daily and weekly summary, then copy, export, or clear the saved history."}</li>
            </ol>
          </div>
        </details>
      </main>

      <footer className="site-footer">
        <span>Open-source software under the MIT Licence.</span>
        <span>
          Created by Mujeeb for{" "}
          <a href="https://eburp.com/">eBURP</a>.
        </span>
      </footer>
    </div>
  );
}

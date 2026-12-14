import { useState } from "react";
import { duration, type Profile, type Stats } from "./model";
import { Empty } from "./Studio";
export default function Activity({ s, p }: { s: Stats; p: Profile }) {
  const [selection, inspect] = useState(s.today);
  const day = s.week.includes(selection) ? selection : s.today;
  const events = s.history.filter(
    (r) => s.day(r.data.at) === day && r.data.status === "success",
  );
  const completed = s.done.filter((r) => s.day(r.data.done!) === day);
  const sessions = s.sessions.filter(
    ({ data: t }) =>
      t.ended && !t.mode.endsWith("break") && s.day(t.ended) === day,
  );
  const max = Math.max(1, ...s.daily);
  const targets = [
    [
      "Focus time",
      s.weekly,
      p.hours * 3600000,
      duration(s.weekly) + " / " + p.hours + "h",
    ],
    ["Repositories", s.weekRepos, p.repos, s.weekRepos + " / " + p.repos],
    ["Tasks", s.weekTasks, p.tasks, s.weekTasks + " / " + p.tasks],
  ] as const;
  return (
    <div className="sheet stack activity">
      <div className="line">
        <div>
          <i>progress over perfection.</i>
          <h2>This week</h2>
        </div>
        <a href="#settings">Edit goals ↗</a>
      </div>
      {targets.map(
        ([x, n, g, txt]) =>
          g > 0 && (
            <label key={x}>
              <div className="line">
                {x}
                <code>{txt}</code>
              </div>
              <progress value={n} max={g} />
            </label>
          ),
      )}
      <div className="plot" role="group" aria-label="Inspect daily focus">
        {s.week.map((d, i) => (
          <button
            key={d}
            onClick={() => inspect(d)}
            aria-pressed={day === d}
            aria-label={d + " · " + duration(s.daily[i])}
          >
            <span>{duration(s.daily[i])}</span>
            <b style={{ height: Math.max(2, (106 * s.daily[i]) / max) }} />
            {["M", "T", "W", "T", "F", "S", "S"][i]}
          </button>
        ))}
      </div>
      <div className="readout" aria-live="polite">
        <small>
          {new Date(day + "T12:00Z").toLocaleDateString("en-GB", {
            timeZone: "UTC",
            weekday: "long",
            day: "numeric",
            month: "short",
          })}
        </small>
        <p>
          {sessions.length} focus sessions · {completed.length} tasks completed
          · {events.length} successful analyses
        </p>
        {[
          ...events.map((e) => e.data.repo),
          ...completed.map((e) => e.data.title),
          ...sessions.map(
            (e) => e.data.label + " · " + duration(e.data.elapsed),
          ),
        ].map((x, i) => (
          <div key={i}>↳ {x}</div>
        ))}
      </div>
      {!s.explored && !s.done.length && !s.weekly && !s.sessions.length && (
        <Empty kind="learning" title="Every developer starts somewhere.">
          <a href="#focus-timer">Begin your first session →</a>
        </Empty>
      )}
      {p.goals.length > 0 && (
        <div>
          <small>Learning goals</small>
          {p.goals.join(" · ")}
        </div>
      )}
    </div>
  );
}

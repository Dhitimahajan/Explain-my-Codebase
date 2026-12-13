import { Empty } from "./Studio";
import Activity from "./Activity";
import { useEffect, useRef, useState } from "react";
import { Pencil, Play, Plus, Timer as Clock, Trash2 } from "lucide-react";
import {
  duration,
  elapsed,
  stop,
  type Profile,
  type Row,
  type Stats,
  type Task,
  type Timer,
} from "./model";
import type { Save } from "./store";

type Props = {
  page: number;
  p: Profile;
  s: Stats;
  busy: boolean;
  save: Save;
  error: string;
  request: string;
  consume: () => void;
};
const filters = ["Today", "This week", "Upcoming", "Completed", "All"];
function watch(ms: number) {
  const sec = Math.floor(ms / 1000);
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export default function Focus({
  page,
  p,
  s,
  busy,
  save,
  error,
  request,
  consume,
}: Props) {
  const { active, tasks, today, week } = s;
  const [filter, choose] = useState(0),
    [asc, sort] = useState(true),
    [editing, edit] = useState<Row<"task">>(),
    [draft, write] = useState<Task>();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, switchMode] = useState("Pomodoro"),
    [minutes, setMinutes] = useState(p.minutes),
    [label, describe] = useState(""),
    [repo, link] = useState(""),
    [task, pick] = useState("");
  const [now, tick] = useState(Date.now);
  const t = active?.data,
    ms = t ? elapsed(t, now) : 0;
  const previous = useRef<string | undefined>(undefined);
  const [receipt, announce] = useState("");
  useEffect(() => {
    if (active) announce("");
    else if (previous.current) {
      const finished = s.sessions.find((r) => r.item_key === previous.current);
      if (finished?.data.ended)
        announce("Session recorded · " + watch(finished.data.elapsed));
    }
    previous.current = active?.item_key;
  }, [active, s.sessions]);
  const expired = !!t?.limit && ms >= t.limit;
  useEffect(() => {
    tick(Date.now());
    if (!t?.started) return;
    const id = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(id);
  }, [t?.started]);
  useEffect(() => {
    if (active && expired && !busy && !error)
      save("session", active.item_key, stop(active.data, Date.now()), active);
  }, [expired, busy, error, active]);
  function editor(row?: Row<"task">, repo = "") {
    edit(row);
    write(
      row?.data || {
        title: "",
        priority: "Normal",
        due: today,
        repo,
        done: null,
        description: "",
      },
    );
    dialog.current?.showModal();
  }
  useEffect(() => {
    if (request) {
      editor(undefined, request);
      consume();
    }
  }, [request]);
  const modes: Record<string, number> = {
    Pomodoro: p.minutes,
    Stopwatch: 0,
    Custom: minutes,
    "Short break": p.short,
    "Long break": p.long,
  };
  async function start(row?: Row<"task">) {
    if (active || busy) return;
    const choice = row ? "Pomodoro" : mode;
    const selected = row || tasks.find((r) => r.item_key === task);
    const data: Timer = {
      mode: choice,
      limit: modes[choice] * 60000,
      elapsed: 0,
      started: Date.now(),
      ended: null,
      label: selected?.data.title || label.trim() || choice,
      task: selected?.item_key || "",
      repo: selected?.data.repo || repo.trim(),
    };
    await save("session", crypto.randomUUID(), data);
  }
  const update = (data: Timer | null) =>
    active && save("session", active.item_key, data, active);
  const groups = filters.map((_, i) =>
    tasks.filter(
      ({ data: d }) =>
        [
          !d.done && (!d.due || d.due <= today),
          !d.done && (!d.due || week.includes(d.due)),
          !d.done && d.due > today,
          !!d.done,
          true,
        ][i],
    ),
  );
  const ordered = groups[filter].sort(
    (a, b) =>
      (asc ? 1 : -1) * (a.data.due || "z").localeCompare(b.data.due || "z"),
  );
  const list = (
    <div className="sheet checklist">
      <div className="line">
        <div>
          {page === 0 ? (
            <i>one thing at a time.</i>
          ) : (
            <small>
              {s.done.length} of {tasks.length} complete
            </small>
          )}
          <h2>Your focus list</h2>
        </div>
        <button className="solid" onClick={() => editor()}>
          <Plus />
          Add task
        </button>
      </div>
      <div className="line filters">
        {filters.map((x, i) => (
          <button key={x} aria-pressed={filter === i} onClick={() => choose(i)}>
            {x} · {groups[i].length}
          </button>
        ))}
        <button onClick={() => sort(!asc)}>Due {asc ? "↑" : "↓"}</button>
      </div>
      {!ordered.length && (
        <Empty
          kind="tasks"
          title={
            tasks.length
              ? "No tasks in this view."
              : "Your focus list is clear. What’s next?"
          }
        >
          <button onClick={() => editor()}>+ Add a task</button>
        </Empty>
      )}
      {ordered.map((r) => {
        const d = r.data;
        return (
          <div key={r.item_key} className="taskLine">
            <input
              type="checkbox"
              aria-label={d.title}
              disabled={busy}
              checked={!!d.done}
              onChange={() =>
                save(
                  "task",
                  r.item_key,
                  { ...d, done: d.done ? null : Date.now() },
                  r,
                )
              }
            />
            <div>
              <strong>{d.title}</strong>
              <div>
                {d.repo && <code>{d.repo} · </code>}
                <span
                  className={!d.done && d.due && d.due < today ? "due" : ""}
                >
                  {d.done
                    ? "Completed " + s.day(d.done)
                    : d.due === today
                      ? "Due today"
                      : d.due
                        ? "Due " + d.due
                        : "No deadline"}
                </span>{" "}
                {d.priority !== "Normal" && <mark>{d.priority}</mark>}
              </div>
            </div>
            <button aria-label={"Edit " + d.title} onClick={() => editor(r)}>
              <Pencil />
            </button>
            {!d.done && (
              <button
                title={
                  active ? "Stop the current session first" : "Focus on task"
                }
                aria-label={"Focus on " + d.title}
                disabled={busy || !!active}
                onClick={() => start(r)}
              >
                <Play />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
  const limit = t?.limit ?? modes[mode] * 60000;
  const timer = (
    <div
      data-state={!t ? "idle" : t.started ? "running" : "paused"}
      data-break={(t?.mode || mode).endsWith("break")}
      className={"sheet timer stack" + (page === 4 ? " large" : "")}
    >
      <div className="line">
        <small>
          <Clock />{" "}
          {t ? (t.started ? "Currently tracking" : "Paused") : "Focus timer"}
        </small>
        <a href="#settings">Settings</a>
      </div>
      <div className="dial">
        <svg viewBox="0 0 110 110" aria-hidden="true">
          <circle cx="55" cy="55" r="49" />
          {limit > 0 && (
            <circle
              cx="55"
              cy="55"
              r="49"
              pathLength="100"
              strokeDasharray={100 * (1 - ms / limit) + " 100"}
            />
          )}
          {Array.from({ length: 60 }, (_, i) => (
            <line
              key={i}
              x1="55"
              x2="55"
              y1="12"
              y2={i % 5 === 0 ? 16 : 13.5}
              transform={"rotate(" + i * 6 + " 55 55)"}
            />
          ))}
        </svg>
        <div>
          <small>{t?.mode || mode}</small>
          <strong>
            {watch(limit ? Math.ceil((limit - ms) / 1000) * 1000 : ms)}
          </strong>
        </div>
      </div>
      {receipt && <div role="status">{receipt}</div>}
      {t ? (
        <>
          <div>
            {tasks.find((r) => r.item_key === t.task)?.data.title || t.label}{" "}
            {t.repo && " · " + t.repo}
          </div>
          <div className="line">
            <button
              disabled={busy || expired}
              className="solid"
              onClick={() =>
                update(
                  t.started
                    ? stop(t, Date.now(), false)
                    : { ...t, started: Date.now() },
                )
              }
            >
              {t.started ? "Pause" : "Resume"}
            </button>
            <button disabled={busy} onClick={() => update(stop(t, Date.now()))}>
              Stop
            </button>
            <button
              disabled={busy}
              onClick={() =>
                confirm("Discard this session without recording time?") &&
                update(null)
              }
            >
              Reset
            </button>
          </div>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <select
            aria-label="Timer mode"
            className="control"
            value={mode}
            onChange={(e) => switchMode(e.target.value)}
          >
            {Object.keys(modes).map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          {mode === "Custom" && (
            <label>
              Minutes
              <input
                required
                type="number"
                min={1}
                max={480}
                value={minutes || ""}
                onChange={(e) => setMinutes(+e.target.value)}
              />
            </label>
          )}
          <details open={page === 4}>
            <summary>
              {tasks.find((r) => r.item_key === task)?.data.title ||
                label ||
                repo ||
                "Link task or activity"}
            </summary>
            <select
              className="control"
              aria-label="Session task"
              value={task}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Custom activity</option>
              {tasks
                .filter((r) => !r.data.done)
                .map((r) => (
                  <option key={r.item_key} value={r.item_key}>
                    {r.data.title}
                  </option>
                ))}
            </select>
            {!task && (
              <>
                <input
                  className="control"
                  aria-label="Activity"
                  placeholder="Activity"
                  maxLength={160}
                  value={label}
                  onChange={(e) => describe(e.target.value)}
                />
                <input
                  className="control"
                  list="projects"
                  aria-label="Session repository"
                  placeholder="Repository"
                  maxLength={160}
                  value={repo}
                  onChange={(e) => link(e.target.value)}
                />
              </>
            )}
          </details>
          <button className="solid" disabled={busy}>
            <Play /> Start
          </button>
        </form>
      )}
    </div>
  );
  const history = (
    <div className="sheet sessions">
      <h2>Session history</h2>
      <div>
        Today {duration(s.focus)} · This week {duration(s.weekly)}
      </div>
      {!s.sessions.some((r) => r.data.ended) && (
        <Empty kind="timer" title="Make room for a little focus.">
          {page === 4 ? (
            "Start the timer above to record your first session."
          ) : (
            <a href="#focus-timer">Open the timer →</a>
          )}
        </Empty>
      )}
      {s.sessions
        .filter((r) => r.data.ended)
        .sort((a, b) => b.data.ended! - a.data.ended!)
        .map(({ item_key, data: d }) => (
          <div key={item_key} className="taskLine">
            <div>
              {d.label} {d.repo}
              <div>
                {d.mode} ·{" "}
                {new Date(d.ended!).toLocaleString("en-GB", {
                  timeZone: p.zone,
                })}
              </div>
            </div>
            <code>{watch(d.elapsed)}</code>
          </div>
        ))}
    </div>
  );
  return (
    <>
      {[0, 3, 4, 9].includes(page) && (
        <div className="focusGrid">
          {page === 9 || page === 4 ? <Activity {...{ s, p }} /> : list}
          {page === 9 ? history : timer}
        </div>
      )}
      {(page === 3 || page === 4) && history}
      <datalist id="projects">
        {s.library.map((a) => (
          <option key={a.repo} value={a.repo} />
        ))}
      </datalist>
      <dialog ref={dialog} aria-label="Task editor">
        {draft && (
          <form
            className="sheet stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await save(
                  "task",
                  editing?.item_key || crypto.randomUUID(),
                  { ...draft, title: draft.title.trim() },
                  editing,
                )
              ) {
                dialog.current?.close();
                if (!editing) choose(4);
              }
            }}
          >
            <h2>{editing ? "Edit task" : "New task"}</h2>
            <label>
              Task title
              <input
                autoFocus
                required
                maxLength={160}
                value={draft.title}
                onChange={(e) => write({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Description
              <textarea
                maxLength={2000}
                value={draft.description}
                onChange={(e) =>
                  write({ ...draft, description: e.target.value })
                }
              />
            </label>
            <label>
              Repository
              <input
                list="projects"
                maxLength={160}
                value={draft.repo}
                onChange={(e) => write({ ...draft, repo: e.target.value })}
              />
            </label>
            <div className="line">
              <label>
                Deadline
                <input
                  type="date"
                  value={draft.due}
                  onChange={(e) => write({ ...draft, due: e.target.value })}
                />
              </label>
              <label>
                Priority
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    write({ ...draft, priority: e.target.value })
                  }
                >
                  <option>Normal</option>
                  <option>High</option>
                  <option>Low</option>
                </select>
              </label>
            </div>
            {error && <span role="alert">{error}</span>}
            <div className="line">
              {editing && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      confirm("Delete this task?") &&
                      (await save("task", editing.item_key, null, editing))
                    )
                      dialog.current?.close();
                  }}
                >
                  <Trash2 /> Delete
                </button>
              )}
              <button type="button" onClick={() => dialog.current?.close()}>
                Cancel
              </button>
              <button className="solid" disabled={busy || !draft.title.trim()}>
                Save task
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

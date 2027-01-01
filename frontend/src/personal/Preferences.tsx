import { useState } from "react";
import { Atlas } from "./Studio";
import {
  GraduationCap,
  Code2,
  Briefcase,
  GitBranch,
  Compass,
  Layers,
  Check,
} from "lucide-react";
import "./account.css";
import { Brand } from "../Brand";
import { defaults, type Profile, type Row } from "./model";
import type { Save } from "./store";

const choices = [
  [
    "Student",
    "Software developer",
    "Intern",
    "Open-source contributor",
    "Just curious",
  ],
  ["Beginner", "Intermediate", "Advanced"],
  [
    "Understand unfamiliar repositories",
    "Learn software architecture",
    "Improve development skills",
    "Prepare for interviews",
    "Contribute to open source",
    "Understand an existing project",
  ],
];
const titles = [
  "Tell us about yourself",
  "Coding experience",
  "Main learning goals",
  "Personal learning target",
];
const targets = [
  ["hours", "Weekly focus hours", 1, 168],
  ["repos", "Repositories per week (0 disables)", 0, 500],
  ["minutes", "Focus minutes", 1, 240],
  ["tasks", "Tasks per week (0 disables)", 0, 500],
  ["short", "Short break minutes", 1, 60],
  ["long", "Long break minutes", 1, 120],
] as const;

export default function Preferences({
  row,
  name,
  save,
  busy,
  logout,
}: {
  row?: Row<"profile">;
  name: string;
  save: Save;
  busy: boolean;
  logout: () => void;
}) {
  const [p, set] = useState<Profile>({ ...defaults, name, ...row?.data }),
    [step, next] = useState(0),
    [saved, notify] = useState(false);
  const first = !row;
  function edit(part: Partial<Profile>) {
    notify(false);
    set({ ...p, ...part });
  }
  async function finish(value: Profile) {
    if (await save("profile", "me", value, row)) notify(true);
  }
  return (
    <div className={first ? "setup" : "preferences"}>
      {first && (
        <>
          <div className="line">
            <Brand />
            <button onClick={logout}>Log out</button>
          </div>
          <div className="intro">
            <i>everyone explores code differently.</i>
            <h1>Let's make this workspace yours.</h1>
            <div className="blueprint">
              <small>Workspace preview</small>
              <Atlas step={step} />
              <code aria-live="polite">
                {[
                  p.role || "Your role",
                  p.level || "Experience",
                  p.goals.length + " goals",
                  step === 3 && (p.hours || 0) + "h / week",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </code>
            </div>
          </div>
        </>
      )}
      <form
        className="sheet stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (first && step < 3) next(step + 1);
          else finish({ ...p, name: p.name.trim() || name });
        }}
      >
        {first ? (
          <div className="line">
            <small>Step {step + 1} / 4</small>
            <progress aria-label="Workspace setup" value={step + 1} max="4" />
          </div>
        ) : (
          <label>
            Display name
            <input
              value={p.name}
              required
              maxLength={64}
              onChange={(e) => edit({ name: e.target.value })}
            />
          </label>
        )}
        {titles.map((title, index) =>
          first && step !== index ? null : (
            <div className="prefBlock" key={title}>
              <div>
                <h2>{title}</h2>
                <p>
                  {
                    [
                      "Pick the role that fits you best.",
                      "How familiar are you with reading code?",
                      "Select as many as you like.",
                      "Set weekly targets and session lengths.",
                    ][index]
                  }
                </p>
              </div>
              {index < 3 ? (
                <div className="choices">
                  {choices[index].map((x) => {
                    const Icon =
                      index === 0
                        ? [GraduationCap, Code2, Briefcase, GitBranch, Compass][
                            choices[index].indexOf(x)
                          ]
                        : index === 1
                          ? Layers
                          : Check;
                    const selected =
                      index === 0
                        ? p.role === x
                        : index === 1
                          ? p.level === x
                          : p.goals.includes(x);
                    return (
                      <button
                        key={x}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          edit(
                            index === 0
                              ? { role: x }
                              : index === 1
                                ? { level: x }
                                : {
                                    goals: selected
                                      ? p.goals.filter((g) => g !== x)
                                      : [...p.goals, x],
                                  },
                          )
                        }
                      >
                        <Icon />
                        {x}
                        <span aria-hidden="true">{selected ? "✓" : "+"}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="choices">
                  {targets
                    .slice(0, first ? 3 : 6)
                    .map(([k, label, min, max]) => (
                      <label key={k}>
                        {label}
                        <input
                          type="number"
                          required
                          min={min}
                          max={max}
                          value={Number.isNaN(p[k]) ? "" : p[k]}
                          onChange={(e) =>
                            edit({ [k]: e.target.valueAsNumber })
                          }
                        />
                      </label>
                    ))}
                </div>
              )}
            </div>
          ),
        )}
        {!first && (
          <>
            <h2>Appearance & calendar</h2>
            <label>
              Time zone
              <select
                value={p.zone}
                onChange={(e) => edit({ zone: e.target.value })}
              >
                {[
                  ...new Set([
                    p.zone,
                    "UTC",
                    ...Intl.supportedValuesOf("timeZone"),
                  ]),
                ].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={p.reduced}
                onChange={(e) => edit({ reduced: e.target.checked })}
              />{" "}
              Reduce motion
            </label>
          </>
        )}
        <div className="line">
          {first && (
            <button
              type="button"
              disabled={busy}
              onClick={() => finish({ ...defaults, name })}
            >
              Skip onboarding
            </button>
          )}
          {first && step > 0 && (
            <button type="button" onClick={() => next(step - 1)}>
              Back
            </button>
          )}
          <button
            className="solid"
            disabled={
              busy ||
              (first && [!p.role, !p.level, !p.goals.length, false][step])
            }
          >
            {busy
              ? "Saving…"
              : first
                ? step === 3
                  ? "Enter workspace →"
                  : "Continue →"
                : "Save preferences"}
          </button>
          {saved && <span role="status">Preferences saved</span>}
          {!first && <a href="#profile">Account & security →</a>}
        </div>
      </form>
    </div>
  );
}

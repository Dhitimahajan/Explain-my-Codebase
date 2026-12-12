import { useEffect, useRef, useState, type PointerEvent } from "react";
import Preview, { files, flow } from "./Preview";
const positions = [
  [209, 34],
  [209, 130],
  [69, 215],
  [349, 215],
  [209, 302],
];
const layers = files.map(
  (file, i) =>
    [
      file.name,
      file.path,
      file.code[file.line - 1].trim(),
      file.answer,
      positions[i][0],
      positions[i][1],
    ] as const,
);
const edges = [
  [0, 1],
  [1, 2],
  [1, 3],
  [3, 4],
];
const steps = flow.map((stage) => stage.file);
type Props = {
  demo?: boolean;
  compact?: boolean;
  field?: string;
  invalid?: boolean;
};
export default function Example({
  demo = false,
  compact = false,
  field = "",
  invalid = false,
}: Props) {
  const [active, set] = useState(0),
    [hover, point] = useState<number | null>(null),
    [step, advance] = useState<number | null>(null);
  const paper = useRef<HTMLElement>(null);
  useEffect(() => {
    if (field) {
      scanning(false);
      advance(null);
      point(null);
      set(field === "email" || field === "name" ? 2 : 3);
    }
  }, [field, invalid]);
  useEffect(() => {
    if (step === null) return;
    set(steps[step]);
    const timer = setTimeout(
      () => advance(step < steps.length - 1 ? step + 1 : null),
      720,
    );
    return () => clearTimeout(timer);
  }, [step]);
  const selected = step === null ? (hover ?? active) : steps[step];
  const nodes = layers.map((row, i) =>
    compact && i === 0
      ? ([
          "Form",
          "ui/account.ts",
          "const form = new FormData(event.currentTarget);",
          "The form collects account details at submission.",
          row[4],
          row[5],
        ] as const)
      : compact && i === 1
        ? ([
            "Auth client",
            "auth/client.ts",
            "const auth = client.auth;",
            "The Supabase client manages authentication.",
            row[4],
            row[5],
          ] as const)
        : compact && i === 4
          ? ([
              "Session",
              "auth/session.ts",
              "const result = await auth.getSession();",
              "A restored session supplies the access token for the workspace.",
              row[4],
              row[5],
            ] as const)
          : compact && i === 2
            ? ([
                "Identity",
                "auth/identity.ts",
                "const identity = form.email.trim();",
                "The email identifies the account. Passwords stay out of this illustration.",
                row[4],
                row[5],
              ] as const)
            : compact && i === 3
              ? ([
                  "Security",
                  "auth/password.ts",
                  "await auth.signInWithPassword(form);",
                  "Supabase verifies the submitted credentials.",
                  row[4],
                  row[5],
                ] as const)
              : row,
  );
  const stage = step !== null && !compact ? flow[step] : null;
  const item = nodes[step === null ? active : selected];
  const snippet = stage
    ? files[stage.file].code[stage.line - 1].trim()
    : item[2];
  const [scan, scanning] = useState(false);
  useEffect(() => {
    if (!scan) return;
    const timer = setTimeout(() => {
      scanning(false);
      advance(0);
    }, 700);
    return () => clearTimeout(timer);
  }, [scan]);
  function choose(i: number) {
    scanning(false);
    advance(null);
    set(i);
  }
  function tilt(e: PointerEvent<HTMLElement>) {
    if (
      e.pointerType !== "mouse" ||
      compact ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const r = e.currentTarget.getBoundingClientRect();
    paper.current?.style.setProperty(
      "--dx",
      ((e.clientX - r.left) / r.width) * 4 - 2 + "px",
    );
    paper.current?.style.setProperty(
      "--dy",
      ((e.clientY - r.top) / r.height) * 4 - 2 + "px",
    );
  }
  return (
    <>
      <figure
        ref={paper}
        onPointerMove={tilt}
        onPointerLeave={() => {
          paper.current?.style.removeProperty("--dx");
          paper.current?.style.removeProperty("--dy");
          point(null);
        }}
        className={"example " + (compact ? "compact" : "")}
      >
        <figcaption>
          <span className="lights">● ● ●</span>{" "}
          {compact ? "identity-lab" : "todo-lab"} / architecture{" "}
          <small>SAMPLE</small>
        </figcaption>
        <svg
          viewBox="0 0 450 365"
          role="group"
          aria-label="Interactive sample application layers"
        >
          <defs>
            <pattern
              id={"dots" + compact}
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r=".8" fill="#b7c2ae" />
            </pattern>
          </defs>
          <rect width="450" height="365" fill={"url(#dots" + compact + ")"} />
          <g fill="none">
            {edges.map(([a, b]) => {
              const path =
                "M" +
                nodes[a][4] +
                " " +
                nodes[a][5] +
                " L" +
                nodes[b][4] +
                " " +
                nodes[b][5];
              const previous = step !== null && step > 0 ? steps[step - 1] : -1;
              const moving =
                step !== null &&
                [a, b].includes(previous) &&
                [a, b].includes(selected);
              return (
                <g key={a + "-" + b}>
                  <path
                    d={path}
                    className={
                      "wire " + ([a, b].includes(selected) ? "live" : "")
                    }
                  />
                  {moving && (
                    <circle
                      key={step}
                      className="packet"
                      r="4"
                      fill="var(--clay)"
                    >
                      <animateMotion
                        dur=".8s"
                        path={
                          previous === a
                            ? path
                            : "M" +
                              nodes[b][4] +
                              " " +
                              nodes[b][5] +
                              " L" +
                              nodes[a][4] +
                              " " +
                              nodes[a][5]
                        }
                        fill="freeze"
                      />
                    </circle>
                  )}
                </g>
              );
            })}
          </g>
          {nodes.map(([name, , , , x, y], i) => (
            <g
              key={name}
              className={
                "node " +
                (selected === i
                  ? "selected"
                  : edges.some((e) => e.includes(i) && e.includes(selected))
                    ? "neighbor"
                    : "")
              }
              transform={`translate(${x} ${y})`}
              tabIndex={0}
              role="button"
              aria-label={name}
              aria-pressed={active === i}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") point(i);
              }}
              onPointerLeave={() => point(null)}
              onFocus={() => point(i)}
              onBlur={() => point(null)}
              onClick={() => {
                point(null);
                choose(i);
              }}
              onKeyDown={(e) => {
                if (["Enter", " "].includes(e.key)) {
                  e.preventDefault();
                  choose(i);
                }
              }}
            >
              <path className="depth" d="M-45 -1l44-23 51 24v12L4 37l-49-25Z" />
              <path className="slab" d="M-45 -4l46-24L50-4 4 21Z" />
              <path
                d={
                  [
                    "M-12 -12h24v14h-24zM0 2v5m-7 0H7",
                    "M-12 -12h24v8h-24zM-12 -1h24v8h-24zM-8 -8h4M-8 3h4",
                    "M0 -16l11 5v7Q10 4 0 9Q-10 4 -11 -4v-7Z M-5 -4l4 4 6-7",
                    "M-8 -10h16M-8 2h16M-8 -14v8M7 -2v8",
                    "M-11 -11a11 4 0 1 0 22 0a11 4 0 1 0 -22 0v14a11 4 0 0 0 22 0v-14M-11 -4a11 4 0 0 0 22 0",
                  ][i]
                }
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <text textAnchor="middle" y="52">
                {name}
              </text>
            </g>
          ))}
        </svg>
        <div className="snippet">
          <small>{scan ? "Scanning five sample files…" : item[1]}</small>
          <code key={snippet}>{snippet}</code>
        </div>
        <div className="trace">
          <span>
            {invalid
              ? "Check the highlighted form field."
              : (stage?.answer ?? nodes[selected][3])}
          </span>
          <button
            onClick={() => {
              point(null);
              scanning(true);
            }}
            disabled={scan || step !== null}
          >
            {scan
              ? "Scanning…"
              : step === null
                ? "Replay Flow ↗"
                : step + 1 + " / " + steps.length}
          </button>
        </div>
      </figure>
      {demo && (
        <Preview
          key={active}
          selected={step === null ? active : steps[step]}
          onChoose={choose}
          step={step}
        />
      )}
    </>
  );
}

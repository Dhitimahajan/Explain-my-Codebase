import { useState } from "react";

export const files = [
  {
    name: "Frontend",
    path: "ui/tasks.ts",
    code: [
      "export async function loadTasks() {",
      '  const res = await fetch("/api/tasks");',
      "  return res.json();",
      "}",
    ],
    line: 2,
    answer: "The task list requests the signed-in user’s tasks.",
  },
  {
    name: "Backend",
    path: "api/tasks.py",
    code: [
      "from services.tasks import list_tasks",
      "from auth.session import require_user",
      "",
      "def get_tasks(req):",
      "    user = require_user(req)",
      "    return list_tasks(user.id)",
    ],
    line: 5,
    answer: "The handler checks the session before it asks for tasks.",
  },
  {
    name: "Authentication",
    path: "auth/session.py",
    code: [
      "from auth import sessions",
      "",
      "def require_user(req):",
      "    return sessions.verify(req.token)",
    ],
    line: 4,
    answer: "The session check returns the user or rejects the request.",
  },
  {
    name: "Services",
    path: "services/tasks.py",
    code: [
      "from db import store",
      "",
      "def list_tasks(owner):",
      '    return store.query("tasks.sql", owner)',
    ],
    line: 4,
    answer: "The service supplies the owner ID as the query parameter.",
  },
  {
    name: "Database",
    path: "db/tasks.sql",
    code: ["SELECT title FROM tasks WHERE owner = $1;"],
    line: 1,
    answer: "The query reads task titles for the selected owner.",
  },
];
export const flow = [
  { file: 0, line: 2 },
  { file: 1, line: 5 },
  { file: 2, line: 4 },
  {
    file: 1,
    line: 6,
    answer: "The verified user ID goes to the task service.",
  },
  { file: 3, line: 4 },
  { file: 4, line: 1 },
  { file: 3, line: 4, answer: "The service returns the matching rows." },
  { file: 1, line: 6, answer: "The API returns the list to the browser." },
  { file: 0, line: 3, answer: "The frontend reads the JSON response." },
];
type Props = {
  selected?: number;
  onChoose?: (index: number) => void;
  step?: number | null;
};
export default function Preview({ selected, onChoose, step = null }: Props) {
  const [local, setLocal] = useState(1);
  const [cited, setCited] = useState<{
    path: string;
    line: number;
    answer: string;
  } | null>(null);
  const [asked, ask] = useState("");
  const file = files[selected ?? local];
  const stage = step === null ? null : flow[step];
  const pinned = cited?.path === file.path ? cited : null;
  const line = stage?.line ?? pinned?.line ?? file.line;
  const key = file.path + ":" + line;
  const demo = selected !== undefined;
  return (
    <section id="preview" className={demo ? "demoSource" : ""}>
      {!demo && (
        <>
          <p className="eyebrow">PRODUCT PREVIEW · INTERACTIVE EXAMPLE</p>
          <h2>Follow the evidence.</h2>
        </>
      )}
      <div className="preview">
        <aside role="presentation">
          <small>todo-lab / files</small>
          {files.map((f, i) => (
            <button
              key={f.path}
              className={f === file ? "picked" : ""}
              aria-pressed={f === file}
              onClick={() => {
                setLocal(i);
                onChoose?.(i);
                setCited(null);
                ask("");
              }}
            >
              {f.path}
            </button>
          ))}
        </aside>
        <div>
          <small>{file.path}</small>
          <pre>
            {file.code.map((s, i) => (
              <span
                className={(stage || pinned) && line === i + 1 ? "cited" : ""}
                key={i}
              >
                {i + 1} {s}
                {"\n"}
              </span>
            ))}
          </pre>
          <button className="outline" onClick={() => ask(key)}>
            {file.name === "Database"
              ? "Explain this query"
              : "Explain this function"}{" "}
            ↗
          </button>
          {(asked === key || stage) && (
            <p aria-live="polite">
              <strong>Sample Copilot</strong>
              <br />
              {stage?.answer ?? pinned?.answer ?? file.answer}{" "}
              <button
                onClick={() => {
                  onChoose?.(selected ?? local);
                  ask(key);
                  setCited({
                    path: file.path,
                    line,
                    answer: stage?.answer ?? file.answer,
                  });
                  document
                    .querySelector("#preview pre")
                    ?.scrollIntoView({ block: "nearest" });
                }}
              >
                {key}
              </button>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

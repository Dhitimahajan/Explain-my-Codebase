import { useState } from "react";
const files = [
  {
    path: "api/tasks.py",
    code: [
      "from services.tasks import list_tasks",
      "",
      "def get_tasks(user):",
      "    return list_tasks(user.id)",
    ],
    answer: "get_tasks passes the current user ID to list_tasks.",
    line: 4,
  },
  {
    path: "services/tasks.py",
    code: [
      "from db import store",
      "",
      "def list_tasks(owner):",
      "    return store.find(owner=owner)",
    ],
    answer:
      "list_tasks asks the store for tasks belonging to the supplied owner.",
    line: 4,
  },
  {
    path: "ui/tasks.ts",
    code: [
      "export async function loadTasks() {",
      '  const res = await fetch("/api/tasks");',
      "  return res.json();",
      "}",
    ],
    answer: "loadTasks requests the API and reads its JSON response.",
    line: 2,
  },
];
export default function Preview() {
  const [file, setFile] = useState(files[0]),
    [line, setLine] = useState(false),
    [answer, ask] = useState(false);
  return (
    <section id="preview">
      <p className="eyebrow">PRODUCT PREVIEW · INTERACTIVE EXAMPLE</p>
      <h2>Follow the evidence.</h2>
      <div className="preview">
        <aside>
          <small>todo-lab / files</small>
          {files.map((f) => (
            <button
              className={file === f ? "picked" : ""}
              key={f.path}
              onClick={() => {
                setFile(f);
                setLine(false);
                ask(false);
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
                className={line && file.line === i + 1 ? "cited" : ""}
                key={i}
              >
                {i + 1} {s}
                {"\n"}
              </span>
            ))}
          </pre>
          <button className="outline" onClick={() => ask(true)}>
            Explain this function ↗
          </button>
          {answer && (
            <p aria-live="polite">
              {file.answer}{" "}
              <button onClick={() => setLine(true)}>
                {file.path}:{file.line}
              </button>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

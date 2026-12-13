import { useState, useRef } from "react";
import { Bookmark, FolderGit2 } from "lucide-react";
import RepositoryForm from "../RepositoryForm";
import type { Analysis, Stats } from "./model";
import type { Save } from "./store";

type Props = {
  s: Stats;
  page: number;
  zone: string;
  save: Save;
  open: (url: string, cache?: string, target?: number) => void;
  add: (repo: string) => void;
  busy: boolean;
};
export default function Library({
  s,
  page,
  zone,
  save,
  open,
  add,
  busy,
}: Props) {
  const [query, search] = useState(""),
    [filter, set] = useState("All"),
    [language, choose] = useState(""),
    [order, sort] = useState("Recent"),
    [detail, select] = useState<Analysis>(),
    [notice, tell] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const date = (at: number) =>
    new Date(at).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: zone,
    });
  const url = (slug: string) => "https://github.com/" + slug;
  const saved = (slug: string) => s.bookmarks.find((r) => r.item_key === slug);
  const history = page === 5,
    home = page === 0,
    bookmarks = page === 2;
  async function toggle(slug: string, onlySave = false) {
    const old = saved(slug);
    if (old && onlySave) {
      tell("Already saved");
      return;
    }
    if (await save("bookmark", slug, old ? null : { at: Date.now() }, old))
      tell(old ? "Bookmark removed" : "Repository saved");
  }
  const items: (Analysis | { repo: string; at: number; status: "saved" })[] =
    history
      ? s.history.map((r) => r.data)
      : bookmarks
        ? s.bookmarks.map(
            (r) =>
              s.library.find((a) => a.repo === r.item_key) || {
                repo: r.item_key,
                at: r.data.at,
                status: "saved" as const,
              },
          )
        : s.library;
  const options = history
    ? ["All", "success", "failed", "cancelled", "Reanalysis"]
    : ["All", "Analyzed", "Saved"];
  const repeat = (a: (typeof items)[number]) =>
    s.history.some(
      (r) =>
        r.data.repo === a.repo &&
        r.data.at < a.at &&
        r.data.status === "success",
    );
  const filtered = items.filter(
    (a) =>
      a.repo.includes(query.trim().toLowerCase()) &&
      (!language || ("language" in a && a.language === language)) &&
      (filter === "All" ||
        filter === a.status ||
        (filter === "Saved" && saved(a.repo)) ||
        (filter === "Analyzed" && a.status === "success") ||
        (filter === "Reanalysis" && repeat(a))),
  );
  if (order === "Name") filtered.sort((a, b) => a.repo.localeCompare(b.repo));
  if (order === "Analyzed") filtered.sort((a, b) => b.at - a.at);
  if (bookmarks && order === "Recent")
    filtered.sort(
      (a, b) => (saved(b.repo)?.data.at || 0) - (saved(a.repo)?.data.at || 0),
    );
  function launch(a: Analysis, target?: number) {
    open(url(a.repo), a.status === "success" ? a.id : undefined, target);
  }
  return (
    <div className="sheet stack">
      {home ? (
        <div className="line">
          <h2>Recently explored</h2>
          <a href="#my-repositories">View all →</a>
        </div>
      ) : (
        <>
          {bookmarks && (
            <RepositoryForm
              caption="Save"
              open={(u) =>
                toggle(new URL(u).pathname.slice(1).toLowerCase(), true)
              }
            />
          )}
          <div className="choices">
            <input
              className="control"
              placeholder="Search repositories"
              aria-label="Search repositories"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              className="control"
              aria-label="Filter status"
              value={filter}
              onChange={(e) => set(e.target.value)}
            >
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              className="control"
              aria-label="Language"
              value={language}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All languages</option>
              {[
                ...new Set(s.library.map((a) => a.language).filter(Boolean)),
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              className="control"
              aria-label="Sort repositories"
              value={order}
              onChange={(e) => sort(e.target.value)}
            >
              <option>Recent</option>
              <option>Name</option>
              <option>Analyzed</option>
            </select>
          </div>
        </>
      )}
      {notice && <span role="status">{notice}</span>}
      {!filtered.length && (
        <div>
          {items.length
            ? "No matching repositories."
            : bookmarks
              ? "Save a public GitHub link to explore later."
              : history
                ? "Your analysis attempts will appear here."
                : "Map a public GitHub repository to start exploring."}
        </div>
      )}
      {filtered.slice(0, home ? 3 : undefined).map((a) => (
        <div className="taskLine repoRow" key={a.repo + a.at}>
          <FolderGit2 />
          <div>
            {a.status === "success" ? (
              <button
                onClick={() => {
                  select(a);
                  dialog.current?.showModal();
                }}
              >
                <strong>{a.repo}</strong>
              </button>
            ) : (
              a.repo
            )}
            <div>
              {history && repeat(a) ? "Reanalysis · " : ""}
              {a.status === "success" ? "Analyzed" : a.status} · {date(a.at)}{" "}
              {"files" in a &&
                a.files !== undefined &&
                " · " + a.files + " files"}{" "}
              {"language" in a && a.language}
            </div>
          </div>
          <button
            disabled={busy}
            aria-label={(saved(a.repo) ? "Unsave " : "Save ") + a.repo}
            onClick={() => toggle(a.repo)}
          >
            <Bookmark fill={saved(a.repo) ? "currentColor" : "none"} />
          </button>
          <button
            className="solid"
            onClick={() =>
              a.status === "saved" ? open(url(a.repo)) : launch(a)
            }
          >
            {a.status === "success"
              ? "Resume"
              : a.status === "saved"
                ? "Analyze"
                : "Retry"}
          </button>
        </div>
      ))}
      <dialog ref={dialog} aria-label="Repository details">
        {detail && (
          <div className="sheet stack" style={{ maxWidth: 620 }}>
            <div className="line">
              <h2>{detail.repo}</h2>
              <button onClick={() => dialog.current?.close()}>Close</button>
            </div>
            <div>
              {detail.language} · {detail.files} files · {detail.lines} lines
              <br />
              Last analyzed {date(detail.at)}
              <br />
              Last explored {date(s.recent(detail))}
            </div>
            {detail.summary}
            <small>Architecture · detected modules</small>
            <div className="line">
              {detail.modules?.map((m) => (
                <span key={m}>↳ {m}</span>
              ))}
            </div>
            <div className="line">
              <button className="solid" onClick={() => launch(detail)}>
                Resume analysis
              </button>
              <button onClick={() => open(url(detail.repo))}>Reanalyze</button>
              {[6, 7, 8].map((n, i) => (
                <button key={n} onClick={() => launch(detail, n)}>
                  {
                    [
                      "Open Architecture Lab",
                      "Open Code Explorer",
                      "Ask Codebase Copilot",
                    ][i]
                  }
                </button>
              ))}
              <button onClick={() => add(detail.repo)}>
                Add to focus list
              </button>
              <button
                disabled={busy}
                onClick={async () => {
                  if (
                    confirm(
                      "Remove from My repositories? History and bookmarks will remain.",
                    ) &&
                    (await save(
                      "visit",
                      detail.repo,
                      { at: Date.now(), hidden: true },
                      s.visits.get(detail.repo),
                    ))
                  )
                    dialog.current?.close();
                }}
              >
                Remove from library
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

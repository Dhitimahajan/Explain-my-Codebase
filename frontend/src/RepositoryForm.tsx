import { useState, type FormEvent } from "react";

export default function RepositoryForm({
  open,
  caption,
}: { caption?: string; open?: (url: string) => void } = {}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = String(
      new FormData(event.currentTarget).get("repository"),
    ).trim();
    const match =
      /^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([\w.-]+)\/?$/i.exec(
        input,
      );
    const repo = match?.[2].replace(/\.git$/i, "");
    if (!match || !repo || /^\.+$/.test(repo)) {
      setError(
        "Enter a public GitHub repository link, such as github.com/pypa/sampleproject.",
      );
      return;
    }
    if (!navigator.onLine) {
      setError("You’re offline. Reconnect and try again.");
      return;
    }
    if (open) return open("https://github.com/" + match[1] + "/" + repo);
    try {
      sessionStorage.setItem(
        "pendingRepository",
        "https://github.com/" + match[1] + "/" + repo,
      );
      setBusy(true);
      location.assign("/workspace");
    } catch {
      setError(
        "Allow site storage to keep your repository link during sign-in.",
      );
    }
  }
  return (
    <form className="repoForm" onSubmit={submit} aria-busy={busy}>
      <div className="repoBar">
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          aria-hidden="true"
          fill="currentColor"
        >
          <path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.79-.25.79-.56v-2.16c-3.23.7-3.91-1.38-3.91-1.38-.53-1.34-1.29-1.7-1.29-1.7-1.06-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.38.97.1-.75.41-1.27.75-1.56-2.58-.29-5.29-1.29-5.29-5.73 0-1.27.45-2.3 1.2-3.12-.12-.29-.52-1.47.12-3.07 0 0 .98-.31 3.19 1.19a11.1 11.1 0 0 1 5.81 0c2.22-1.5 3.19-1.19 3.19-1.19.64 1.6.24 2.78.12 3.07.75.82 1.2 1.85 1.2 3.12 0 4.45-2.72 5.43-5.3 5.72.42.36.79 1.07.79 2.16v3.2c0 .31.21.67.8.55A11.6 11.6 0 0 0 12 .7Z" />
        </svg>
        <input
          name="repository"
          aria-label="Public GitHub repository"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="github.com/owner/repository"
          aria-invalid={!!error}
          onChange={() => setError("")}
        />
        <button className="btn" disabled={busy}>
          {busy ? "Opening…" : caption || "Map it →"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!open && (
        <a className="tryDemo" href="/demo">
          ▷ &nbsp;Try the demo
        </a>
      )}
    </form>
  );
}

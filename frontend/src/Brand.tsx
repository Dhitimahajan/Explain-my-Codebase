import { useState } from "react";
export function Brand() {
  return (
    <a href="/" className="brand">
      <img src="/mark.svg" alt="" />
      Explain My Codebase
    </a>
  );
}
export function Header({ session = false }: { session?: boolean }) {
  const [open, toggle] = useState(false);
  return (
    <header>
      <Brand />
      <button
        className="mobile"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        Menu
      </button>
      <nav onClick={() => toggle(false)} className={open ? "open" : ""}>
        <a href="/#features">Features</a>
        <a href="/#process">How it works</a>
        <a href="/#preview">Product preview</a>
        <a href={session ? "/workspace" : "/login"}>
          {session ? "Workspace" : "Log in"}
        </a>
        <a className="btn" href={session ? "/workspace" : "/signup"}>
          {session ? "Open analyzer" : "Get started"} ↗
        </a>
      </nav>
    </header>
  );
}

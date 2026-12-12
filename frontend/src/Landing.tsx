import Preview from "./Preview";
import { useEffect, useState } from "react";
import { Brand, Header } from "./Brand";
import Example from "./Example";
const features = [
  [
    "Layered categorization",
    "Find the UI, services and data files in a repository by their architectural role.",
  ],
  [
    "Interactive architecture maps",
    "Explore grouped files on a zoomable system map.",
  ],
  [
    "Codebase Copilot",
    "Ask about an identifier and open the exact lines used in the answer.",
  ],
  [
    "Execution flow tracing",
    "Inspect a supported Python call site and see when the source cannot establish a flow.",
  ],
];
export default function Landing({ session = false }: { session?: boolean }) {
  const demo = location.pathname === "/demo";
  const [feature, select] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          observer.unobserve(entry.target);
        }
      }),
    );
    document
      .querySelectorAll("main>section:not(.hero)")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <Header session={session} />
      <main>
        <section className="hero">
          <div>
            <div className="eyebrow">
              <i /> {demo ? "INTERACTIVE EXAMPLE" : "CODEBASE INTELLIGENCE"}
            </div>
            <h1>
              {demo ? (
                <>
                  Inside a little <em>todo app.</em>
                </>
              ) : (
                <>
                  Understand any codebase <em>in seconds.</em>
                </>
              )}
            </h1>
            <p className="lead">
              {demo
                ? "Select a layer in the sample map to read its source and follow the request."
                : "Explore unfamiliar repositories, visualize their architecture, and follow questions back to real source code."}
            </p>
            <div className="actions">
              <a className="btn" href="/workspace">
                Analyze a repository ↗
              </a>
              <a className="outline" href={demo ? "#process" : "/demo"}>
                ▷ {demo ? "How it works" : "See demo"}
              </a>
            </div>
            <p className="mono">
              Public GitHub repositories · Source citations
            </p>
          </div>
          <div className="plate">
            <div className="annotation">a repository, unfolded ↴</div>
            <Example />
          </div>
        </section>
        <section className="features" id="features">
          <div>
            <p className="eyebrow">THE TOOLKIT</p>
            <h2>
              Read the structure.
              <br />
              <em>Then the source.</em>
            </h2>
          </div>
          <div>
            {features.map(([title, body], i) => (
              <div className="feature" key={title}>
                <button
                  aria-expanded={feature === i}
                  onClick={() => select(feature === i ? -1 : i)}
                >
                  <small>0{i + 1}</small>
                  {title}
                  <b>{feature === i ? "−" : "+"}</b>
                </button>
                {feature === i && <p>{body}</p>}
              </div>
            ))}
          </div>
        </section>
        <section id="process">
          <p className="eyebrow">HOW IT WORKS</p>
          <h2>From link to understanding.</h2>
          <div className="steps">
            {[
              ["Connect", "Paste a public GitHub repository URL."],
              ["Understand", "Inspect files grouped by responsibility."],
              ["Explore", "Open a file, trace a call, or ask a question."],
            ].map(([t, b], i) => (
              <article key={t}>
                <small>0{i + 1} ─────</small>
                <h3>{t}</h3>
                <p>{b}</p>
              </article>
            ))}
          </div>
        </section>
        <Preview />
        <section className="ending">
          <p>
            For students reading their first real project, contributors finding
            a starting point, and developers joining a team.
          </p>
          <h2>
            Every codebase has a story.
            <br />
            <em>Understand yours.</em>
          </h2>
          <a className="btn" href="/signup">
            Start exploring ↗
          </a>{" "}
          <a href="/login">Sign in</a>
        </section>
      </main>
      <footer>
        <Brand />
        <a href="https://github.com/Dhitimahajan/Explain-my-Codebase">
          GitHub ↗
        </a>
        <small>© Explain My Codebase</small>
      </footer>
    </>
  );
}

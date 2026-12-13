import RepositoryForm from "./RepositoryForm";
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
        <section className={demo ? "hero demoHero" : "hero"}>
          <div>
            <div className="note">
              {demo
                ? "go ahead, break your curiosity loose."
                : "I hate getting lost in new repos too."}
            </div>
            {demo ? (
              <>
                <h1>Go ahead. Click around.</h1>
                <p className="lead">
                  Follow a request through todo-lab. Pick a file or a layer to
                  see the code behind it.
                </p>
              </>
            ) : (
              <>
                <h1 className="headline">
                  <span>New repo?</span> <span>I'll show you</span>{" "}
                  <span>
                    <mark>where things</mark> live.
                  </span>
                </h1>
                <p className="lead">
                  One GitHub link. A visual map of the codebase. Answers
                  grounded in the actual source.
                </p>
                <RepositoryForm />
              </>
            )}
          </div>
          <div className="plate">
            <Example demo={demo} />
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
        {!demo && <Preview />}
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

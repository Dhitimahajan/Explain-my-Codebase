import { useState, type ReactNode } from "react";
import {
  BookOpen,
  Braces,
  GitBranch,
  Layers,
  Timer,
  Check,
  Bookmark,
  FolderGit2,
  MessagesSquare,
} from "lucide-react";

// A navigation diagram, never a representation of repository dependencies.
const destinations = [
  ["#my-repositories", "Projects", FolderGit2],
  ["#focus-list", "Tasks", Check],
  ["#learning-lab", "Learning", BookOpen],
] as const;
export function Atlas({ step }: { step?: number }) {
  const [hover, set] = useState(0);
  const current = step ?? hover;
  return (
    <div
      className="atlas"
      aria-label={
        step === undefined ? "Studio shortcuts" : "Onboarding progress"
      }
    >
      <svg viewBox="0 0 320 136" aria-hidden="true">
        <g stroke="currentColor" fill="none" strokeWidth="1.1">
          <path
            d="M160 36V57L62 89M160 57L258 89M160 57V98"
            strokeDasharray="4 4"
          />
          <path
            d={
              [
                "M160 36V57L62 89",
                "M160 36V98",
                "M160 36V57L258 89",
                "M62 89L160 57L258 89M160 36V98",
              ][current]
            }
            strokeWidth="2"
          />
          <circle cx="160" cy="57" r="3" fill="currentColor" />
        </g>
      </svg>
      <span className="hub">
        <Braces />
      </span>
      {destinations.map(([url, title, Icon], i) =>
        step === undefined ? (
          <a
            key={url}
            href={url}
            data-active={i === current}
            onFocus={() => set(i)}
            onMouseEnter={() => set(i)}
          >
            <Icon />
            {title}
          </a>
        ) : (
          <span key={url} data-active={i <= step}>
            <Icon />
            {["Role", "Level", "Goals"][i]}
          </span>
        ),
      )}
    </div>
  );
}
const motifs = {
  tasks: Check,
  timer: Timer,
  library: FolderGit2,
  history: GitBranch,
  saved: Bookmark,
  architecture: Layers,
  code: Braces,
  chat: MessagesSquare,
  learning: BookOpen,
};
export function Empty({
  heading: Heading = "h3",
  kind,
  title,
  children,
}: {
  heading?: "h2" | "h3";
  kind: keyof typeof motifs;
  title: string;
  children: ReactNode;
}) {
  const Icon = motifs[kind];
  return (
    <div className="blank" data-motif={kind}>
      {["architecture","code","chat","library"].includes(kind) &&
        <img className="surveyBridge" src="/static/survey.svg" alt="" />}
      <div className="sketch" aria-hidden="true">
        <svg viewBox="0 0 204 86" fill="none" stroke="currentColor">
          <path
            d="M15 47H38L60 32H98M108 48H147L165 34H190"
            strokeDasharray="3 4"
          />
          <circle cx="15" cy="47" r="4" />
          <circle cx="190" cy="34" r="4" />
          <path d="M62 54l40-23 40 23-40 23z" fill="#dce4d4" />
          <path d="M62 43l40-23 40 23-40 23z" fill="#fffdf6" />
          <path d="M62 32l40-23 40 23-40 23z" fill="#294635" />
        </svg>
        <Icon />
      </div>
      <Heading>{title}</Heading>
      {children}
    </div>
  );
}

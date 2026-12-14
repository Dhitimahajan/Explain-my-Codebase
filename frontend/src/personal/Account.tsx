import type { Profile, Stats } from "./model";
import { duration } from "./model";
import { ArrowUpRight, Settings2 } from "lucide-react";
export default function Account({
  p,
  s,
  name,
  email,
}: {
  p: Profile;
  s: Stats;
  name: string;
  email?: string;
}) {
  return (
    <div className="portrait">
      <div className="idPage">
        <div className="monogram">
          {name
            .split(/\s+/)
            .slice(0, 2)
            .map((x) => x[0])
            .join("")
            .toUpperCase()}
        </div>
        <h2>{name}</h2>
        <div>{email}</div>
        <p>
          {[p.role, p.level].filter(Boolean).join(" · ") ||
            "Choose your role and experience in settings."}
        </p>
        <a className="action" href="#settings">
          <Settings2 /> Edit profile
        </a>
      </div>
      <div className="sheet stack">
        <small>Learning interests</small>
        {p.goals.length ? (
          p.goals.map((goal, i) => (
            <div className="interest" key={goal}>
              <code>0{i + 1}</code>
              {goal}
            </div>
          ))
        ) : (
          <a href="#settings">Choose what you want to learn →</a>
        )}
        <div className="line">
          <h2>This week</h2>
          <a href="#learning-lab">
            Learning lab <ArrowUpRight />
          </a>
        </div>
        {[
          ["Focus", duration(s.weekly) + " / " + p.hours + "h"],
          [
            "Repositories explored",
            s.weekRepos + (p.repos ? " / " + p.repos : ""),
          ],
          ["Tasks completed", s.weekTasks + (p.tasks ? " / " + p.tasks : "")],
        ].map(([label, value]) => (
          <div key={label} className="line">
            <span>{label}</span>
            <code>{value}</code>
          </div>
        ))}
        <small>Account security</small>
        <a href="/forgot-password">Request a password reset →</a>
      </div>
    </div>
  );
}

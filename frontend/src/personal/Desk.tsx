import Account from "./Account";
import { useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  LayoutDashboard,
  FolderGit2,
  ListChecks,
  Bookmark,
  Timer,
  History,
  Workflow,
  FileCode2,
  MessagesSquare,
  GraduationCap,
  Settings,
  UserRound,
  LogOut,
  PanelLeft,
  Flame,
  Menu,
  Sun,
  ChevronUp,
  Clock3,
} from "lucide-react";
import { Brand } from "../Brand";
import { settings } from "../auth";
import RepositoryForm from "../RepositoryForm";
import Workspace from "../Workspace";
import { defaults, statistics, duration, type Row } from "./model";
import { useStore } from "./store";
import Library from "./Library";
import Focus from "./Focus";
import "./desk.css";
import "./focus.css";
import "./studio.css";
import "./rhythm.css";
import { Atlas } from "./Studio";
import Preferences from "./Preferences";

const links = [
  ["Dashboard", LayoutDashboard, "another day, another codebase."],
  ["My repositories", FolderGit2, "all your explored codebases in one place."],
  ["Saved repositories", Bookmark, "good code deserves another visit."],
  ["Focus list", ListChecks, "one thing at a time."],
  ["Focus timer", Timer, "small sessions, big understanding."],
  ["Analysis history", History, "look how far you've explored."],
  ["Architecture lab", Workflow, "everything connects. let's find out how."],
  ["Code explorer", FileCode2, "the answers are in the lines."],
  ["Codebase Copilot", MessagesSquare, "no question is too basic."],
  ["Learning lab", GraduationCap, "understanding is better than memorizing."],
  ["Settings", Settings, "make this space work for you."],
  ["Profile", UserRound, "your learning profile."],
] as const;
const hash = (n: number) =>
  "#" + links[n][0].toLowerCase().replaceAll(" ", "-");
const route = () =>
  Math.max(
    0,
    links.findIndex((_, i) => hash(i) === location.hash),
  );
export default function Desk({ user }: { user: User }) {
  const { rows, error, report, save, refresh, busy } = useStore(user.id);
  const resumeKey = "studio:" + user.id;
  const [previous] = useState(() => {
    if (![6,7,8,9].includes(route()) || sessionStorage.getItem("pendingRepository")) return;
    try { return JSON.parse(sessionStorage.getItem(resumeKey) || "null") as {repo:string,id:string}|null }
    catch { return null }
  });
  const [repo, select] = useState(
    () => sessionStorage.getItem("pendingRepository") || previous?.repo || "",
  );
  const [page, show] = useState(() => (repo && !previous ? 6 : route())),
    [mini, collapse] = useState(false),
    [menu, toggle] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const change = () => {
      show(route());
      toggle(false);
      drawer.current?.close();
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    const clock = setInterval(() => tick(Date.now()), 30000);
    return () => {
      window.removeEventListener("hashchange", change);
      clearInterval(clock);
    };
  }, []);
  const [study, setStudy] = useState("");
  const [request, taskFor] = useState("");
  const profile = rows?.find((r) => r.kind === "profile") as
    Row<"profile"> | undefined;
  const name =
    String(
      profile?.data.name ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Explorer",
    ).trim() || "Explorer";
  const p = { ...defaults, ...profile?.data };
  const s = useMemo(
    () => statistics(rows || [], p.zone, now),
    [rows, p.zone, now],
  );
  async function logout() {
    try {
      const { client } = await settings;
      if (!client || (await client.auth.signOut({ scope: "local" })).error)
        throw Error();
      sessionStorage.removeItem("pendingRepository");
      location.replace("/");
    } catch {
      report("Sign-out failed. Please try again.");
    }
  }
  function go(n: number) {
    show(n);
    location.hash = hash(n);
    drawer.current?.close();
    toggle(false);
  }
  const [cache, restore] = useState<string | undefined>(previous?.id),
    [attempt, reload] = useState(0);
  function open(
    url: string,
    cache?: string,
    target = page >= 6 && page <= 9 ? page : 6,
  ) {
    setStudy("");
    select(url);
    restore(cache);
    reload((n) => n + 1);
    go(target);
  }
  const alert = error && (
    <div className="warning" role="alert">
      {error}{" "}
      <button
        onClick={() => {
          report("");
          refresh();
        }}
      >
        Refresh
      </button>
    </div>
  );
  if (!rows || !profile)
    return (
      <div className="desk">
        {alert}
        {rows ? (
          <Preferences {...{ name, save, busy, logout }} />
        ) : (
          <div className="setup" role="status">
            {!error && <div className="skeleton">Opening your workspaceâ€¦</div>}{" "}
            <button onClick={logout}>Log out</button>
          </div>
        )}
      </div>
    );
  const hour = Number(
    new Date(now).toLocaleString("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: p.zone,
    }),
  );
  const percent = Math.min(100, Math.floor(s.weekly / 36000 / p.hours));
  const counts: Record<number, number> = {
    1: s.library.length,
    2: s.bookmarks.length,
    3: s.tasks.length - s.done.length,
  };
  const sidebar = (
    <div className="rail">
      <div className="line">
        <Brand />
        <button
          aria-label="Toggle sidebar"
          onClick={() =>
            drawer.current?.open ? drawer.current.close() : collapse(!mini)
          }
        >
          <PanelLeft />
        </button>
      </div>
      <div className="railLinks" role="navigation" aria-label="Workspace">
        {links.map(([label, Icon], i) => (
          <div key={label}>
            {[0, 6, 10].includes(i) && (
              <small>
                {i === 0
                  ? "Workspace"
                  : i === 6
                    ? "Explore & learn"
                    : "Account"}
              </small>
            )}
            <a
              title={label}
              aria-current={page === i ? "page" : undefined}
              href={hash(i)}
              onClick={() => go(i)}
            >
              <Icon />
              <span>{label}</span>
              {!!counts[i] && <b>{counts[i]}</b>}
            </a>
          </div>
        ))}
        <button onClick={logout} title="Log out">
          <LogOut />
          <span>Log out</span>
        </button>
      </div>
      <a className="goal" href={hash(9)} onClick={() => go(9)}>
        <div className="line">
          <small>This week</small>
          {percent}%
        </div>
        <strong>{duration(s.weekly)}</strong> / {p.hours}h
        <progress max={100} value={percent} />
        {percent === 100
          ? "Weekly goal met"
          : duration(p.hours * 3600000 - s.weekly) + " to your goal"}
      </a>
      <button
        className="identity"
        aria-expanded={menu}
        title={name}
        onClick={() => toggle(!menu)}
      >
        <b>
          {name
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")
            .toUpperCase()}
        </b>
        <span>
          {name}
          <br />
          <em>{p.role || "Explorer"}</em>
        </span>
        <ChevronUp />
      </button>
      {menu && (
        <div className="sheet stack accountLinks">
          <button onClick={() => go(11)}>View profile</button>
          <button onClick={() => go(10)}>Edit preferences</button>
        </div>
      )}
    </div>
  );
  const lab = page >= 6 && page <= 9;
  const metrics = [
    [FolderGit2, s.explored, "Repositories explored"],
    [ListChecks, s.done.length, "Tasks completed"],
    [Clock3, duration(s.focus), "Focus time today"],
    [Flame, s.streak + "d", "Learning streak"],
  ] as const;
  return (
    <div
      className={
        "desk gridDesk" + (mini ? " mini" : "") + (p.reduced ? " still" : "")
      }
    >
      <aside>{sidebar}</aside>
      <dialog ref={drawer} aria-label="Navigation">
        {sidebar}
      </dialog>
      <div className="canvas" data-page={page}>
        {alert}
        <div className="line top">
          <button
            className="hamb"
            aria-label="Open navigation"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu />
          </button>
          <span>
            <Sun />{" "}
            {new Date(now).toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: p.zone,
            })}
          </span>
          <a href={hash(0)}>Workspace</a> / {links[page][0]}{" "}
          <a
            className="quickProfile"
            aria-label="My account"
            title={name}
            href={hash(11)}
          >
            <UserRound />
          </a>
        </div>
        <div
          key={"welcome-" + page}
          className={
            page === 0
              ? "welcome heroMap"
              : "line welcome" + (lab ? " labHeading" : "")
          }
        >
          <div>
            <i>{links[page][2]}</i>
            <h1>
              {page === 0 ? (
                <>
                  Good{" "}
                  {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"},{" "}
                  <span>{name.split(/\s/)[0]}.</span>
                </>
              ) : page === 3 ? (
                "Your focus workspace"
              ) : (
                links[page][0]
              )}
            </h1>
            {!page && (
              <>
                What are we exploring today?
                <RepositoryForm open={open} />
              </>
            )}
          </div>
                      {lab && repo && <svg className="studioEtching" viewBox="0 0 300 84" aria-hidden="true" fill="none" stroke="currentColor">
              <path d="M0 74Q42 46 84 63T155 65Q222 21 300 48M36 77Q85 55 132 77M173 74Q229 35 300 56M212 73Q268 43 300 62" opacity=".45"/>
              <path d="M60 30H275M73 34H263M87 62V31M248 32V43M91 62v-3a18 18 0 0 1 36 0v14m4-2V59a18 18 0 0 1 36 0v2m4-2v-2a18 18 0 0 1 35-6M211 46a18 18 0 0 1 30-2"/>
              <path d="M65 71Q54 58 66 22Q75 54 68 67M50 68Q43 56 50 38Q58 60 52 66M271 46Q264 35 271 8Q279 32 273 46" fill="currentColor"/>
              <g stroke="#aa7049"><path d="M36 24H282M109 14V78M149 14V78M189 14V68M229 14V59" opacity=".4" strokeDasharray="3 4"/><circle cx="188" cy="14" r="9"/><path d="M119 21q5-6 10 0q5-6 10 0"/></g>
            </svg>}
            {!page && <Atlas />}
          {(page === 1 || (lab && !repo)) && <RepositoryForm open={open} />}
        </div>
        <div hidden={!lab || !repo} className="lab">
          <Workspace
            navigate={go}
            onStudy={setStudy}
            resumeKey={resumeKey}
            level={p.level}
            key={attempt}
            {...{ repo, page, cache }}
            record={(a, cached) => {
              if (a.status==="success" && a.id) sessionStorage.setItem(resumeKey, JSON.stringify({repo:"https://github.com/"+a.repo,id:a.id}));
              if (cached)
                save("visit", a.repo, { at: a.at }, s.visits.get(a.repo));
              else save("analysis", crypto.randomUUID(), a);
            }}
          />
        </div>
        {(page === 0 || page === 9) && (
          <div className="metrics">
            {metrics.map(([Icon, value, label], index) => (
              <a key={label} href={hash([1, 3, 4, 9][index])}>
                <Icon />
                <strong>{value}</strong>
                <span>{label}</span>
              </a>
            ))}
          </div>
        )}
        {(page === 9 || (page === 0 && study)) && (
          <section className="studyRecap">
            <strong>Learning rhythm</strong>
            {study && <a href={hash(9)}>{study}</a>}
            <span>{duration(s.weekly)} of {p.hours}h this week</span>
            <a href={hash(4)}>Open focus timer</a>
          </section>
        )}
        <Focus
          {...{ page, p, s, busy, save, error, request }}
          consume={() => taskFor("")}
        />
        {([0, 1, 2, 5].includes(page) || (lab && !repo)) && (
          <Library
            key={page}
            {...{ s, page, save, open, busy }}
            zone={p.zone}
            add={(slug) => {
              taskFor(slug);
              go(3);
            }}
          />
        )}

        {page === 10 && (
          <Preferences {...{ name, save, busy, logout }} row={profile} />
        )}
        {page === 11 && <Account {...{ name, p, s, email: user.email }} />}
      </div>
    </div>
  );
}

export const defaults = {
  name: "",
  role: "",
  level: "",
  goals: [] as string[],
  hours: 5,
  repos: 0,
  tasks: 0,
  minutes: 25,
  short: 5,
  long: 15,
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  reduced: false,
};
export type Profile = typeof defaults;
export type Task = {
  title: string;
  description: string;
  priority: string;
  repo: string;
  due: string;
  done: number | null;
};
export type Timer = {
  mode: string;
  label: string;
  repo: string;
  task: string;
  limit: number;
  elapsed: number;
  started: number | null;
  ended: number | null;
};
export type Analysis = {
  repo: string;
  status: "success" | "failed" | "cancelled";
  at: number;
  id?: string;
  files?: number;
  language?: string;
  modules?: string[];
  summary?: string;
  lines?: number;
};
export type Items = {
  profile: Profile;
  task: Task;
  session: Timer;
  analysis: Analysis;
  bookmark: { at: number };
  visit: { at: number; hidden?: boolean };
};
export type Kind = keyof Items;
export type Row<K extends Kind = Kind> = {
  kind: K;
  item_key: string;
  revision: number;
  data: Items[K];
};
export function elapsed(t: Timer, now: number) {
  return Math.min(
    t.limit || Infinity,
    t.elapsed + (t.started === null ? 0 : Math.max(0, now - t.started)),
  );
}
export function stop(t: Timer, now: number, finish = true): Timer {
  const ms = elapsed(t, now);
  const end =
    t.started !== null && t.limit && ms === t.limit
      ? t.started + t.limit - t.elapsed
      : now;
  return { ...t, elapsed: ms, started: null, ended: finish ? end : null };
}
export function duration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  return minutes >= 60
    ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
    : minutes
      ? minutes + "m"
      : Math.floor(ms / 1000) + "s";
}
export function calendar(zone: string, now: number) {
  const fmt = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
  const day = (ms: number) => fmt.format(ms);
  const today = day(now),
    midnight = Date.parse(today);
  const offset = (n: number) =>
    new Date(midnight + n * 86400000).toISOString().slice(0, 10);
  const monday = offset(-((new Date(midnight).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) =>
    offset(i - ((new Date(midnight).getUTCDay() + 6) % 7)),
  );
  return { day, today, monday, week, offset };
}
export function statistics(rows: Row[], zone: string, now: number) {
  const { day, today, week, offset } = calendar(zone, now);
  const items = <K extends Kind>(kind: K) =>
    rows.filter((r): r is Row<K> => r.kind === kind);
  const sessions = items("session"),
    active = sessions.find((r) => r.data.ended === null);
  const tasks = items("task"),
    done = tasks.filter((r) => r.data.done !== null);
  const history = items("analysis").sort((a, b) => b.data.at - a.data.at);
  const successful = history.filter((r) => r.data.status === "success");
  const visits = new Map(items("visit").map((r) => [r.item_key, r]));
  const latest = new Map<string, Analysis>();
  for (const { data: a } of successful) {
    const visit = visits.get(a.repo)?.data;
    if (!latest.has(a.repo) && !(visit?.hidden && visit.at >= a.at))
      latest.set(a.repo, a);
  }
  const recent = (a: Analysis) =>
    Math.max(a.at, visits.get(a.repo)?.data.at || 0);
  const library = [...latest.values()].sort((a, b) => recent(b) - recent(a));
  const days = new Set(successful.map((r) => day(r.data.at)));
  const totals = new Map<string, number>();
  for (const { data: t } of sessions) {
    if (!t.ended || !t.elapsed || t.mode.endsWith("break")) continue;
    const d = day(t.ended);
    days.add(d);
    totals.set(d, (totals.get(d) || 0) + t.elapsed);
  }
  let streak = 0;
  const start = days.has(today) ? 0 : -1;
  while (days.has(offset(start - streak))) streak++;
  const daily = week.map((d) => totals.get(d) || 0);
  const unique = (weekly: boolean) =>
    new Set(
      successful
        .filter((r) => !weekly || week.includes(day(r.data.at)))
        .map((r) => r.data.repo),
    ).size;
  return {
    tasks,
    done,
    sessions,
    active,
    history,
    library,
    recent,
    visits,
    bookmarks: items("bookmark"),
    streak,
    daily,
    week,
    day,
    today,
    focus: totals.get(today) || 0,
    weekly: daily.reduce((a, b) => a + b, 0),
    explored: unique(false),
    weekRepos: unique(true),
    weekTasks: done.filter((r) => week.includes(day(r.data.done!))).length,
  };
}
export type Stats = ReturnType<typeof statistics>;

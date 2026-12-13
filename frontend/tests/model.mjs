import assert from "node:assert/strict";
import { calendar, statistics, stop, elapsed } from "../src/personal/model.ts";
const now = Date.parse("2026-03-09T01:00Z");
assert.equal(calendar("America/New_York", now).today, "2026-03-08");
assert.equal(calendar("Asia/Kolkata", now).monday, "2026-03-09");
const t = {
  mode: "Pomodoro",
  limit: 60000,
  started: now,
  elapsed: 0,
  ended: null,
};
const paused = stop(t, now + 5000, false);
assert.equal(elapsed(paused, now + 70000), 5000);
const ended = stop({ ...paused, started: now + 20000 }, now + 150000);
assert.equal(ended.ended, now + 75000);
assert.equal(ended.elapsed, 60000);
const stats = statistics(
  [ended, { ...ended, mode: "Short break" }, paused]
    .map((data) => ({ kind: "session", data }))
    .concat(
      [1, 2, 2, 4].map((n) => ({
        kind: "analysis",
        data: { at: now - n * 86400000, status: "success", repo: "a/b" },
      })),
    ),
  "UTC",
  now + 150000,
);
assert.equal(stats.streak, 3);
assert.equal(stats.weekly, 60000);
assert.equal(stats.explored, 1);
assert.equal(stats.weekRepos, 0);
assert.equal(stats.active.data, paused);
console.log(
  "Calendar, pause, overdue completion, activity and deduplication passed",
);

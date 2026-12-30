import { useCallback, useEffect, useRef, useState } from "react";
import { settings } from "../auth";
import type { Row, Kind, Items } from "./model";

export function useStore(owner: string) {
  const [rows, set] = useState<Row[] | null>(null),
    [error, report] = useState(""),
    [pending, count] = useState(0);
  const generation = useRef(0),
    channel = useRef<BroadcastChannel | null>(null);
  const table = useCallback(async () => {
    const { client } = await settings;
    const session = (await client?.auth.getSession())?.data.session;
    if (!client || session?.user.id !== owner) throw Error();
    // Bind the request to this render's owner even if another tab signs in.
    return {
      db: client.from("workspace_items"),
      token: "Bearer " + session.access_token,
    };
  }, [owner]);
  const refresh = useCallback(async () => {
    const id = ++generation.current;
    try {
      const all: Row[] = [];
      while (true) {
        const { db, token } = await table();
        const { data, error } = await db
          .select("*")
          .setHeader("Authorization", token)
          .eq("owner_id", owner)
          .order("kind")
          .order("item_key")
          .range(all.length, all.length + 499)
          .abortSignal(AbortSignal.timeout(20000));
        if (error) throw error;
        all.push(...(data as Row[]));
        if (data.length < 500) break;
      }
      if (id === generation.current) set(all);
    } catch {
      if (id === generation.current)
        report(
          "Couldn’t sync your workspace. Check your connection and retry.",
        );
    }
  }, [table, owner]);
  useEffect(() => {
    const bus = (channel.current = new BroadcastChannel("workspace:" + owner));
    bus.onmessage = refresh;
    window.addEventListener("focus", refresh);
    refresh();
    return () => {
      bus.close();
      channel.current = null;
      window.removeEventListener("focus", refresh);
    };
  }, [owner, refresh]);
  async function save<K extends Kind>(
    kind: K,
    key: string,
    data: Items[K] | null,
    old?: Row<K>,
  ) {
    count((n) => n + 1);
    try {
      const { db, token } = await table();
      const query = old
        ? (data ? db.update({ data, revision: old.revision + 1 }) : db.delete())
            .eq("owner_id", owner)
            .eq("kind", kind)
            .eq("item_key", key)
            .eq("revision", old.revision)
        : db.insert({ kind, item_key: key, data });
      const result = await query
        .select()
        .setHeader("Authorization", token)
        .single();
      if (result.error) throw result.error;
      generation.current++;
      set((prev) => {
        const rest = (prev || []).filter(
          (r) => r.kind !== kind || r.item_key !== key,
        );
        return data ? [result.data as Row, ...rest] : rest;
      });
      channel.current?.postMessage("changed");
      return true;
    } catch {
      report(
        "Change not saved. Check your connection or refresh to see changes from another tab.",
      );
      refresh();
      return false;
    } finally {
      count((n) => n - 1);
    }
  }
  return { rows, error, report, refresh, save, busy: pending > 0 };
}
export type Save = ReturnType<typeof useStore>["save"];

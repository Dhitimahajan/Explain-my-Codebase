import { useEffect, useRef } from "react";
import { settings } from "./auth";
import type { Analysis } from "./personal/model";
export default function Workspace({
  repo,
  page,
  cache,
  record, onStudy,
  navigate, resumeKey, level,
}: {
  onStudy: (summary:string) => void;
  resumeKey: string;
  level: string;
  navigate: (page: number) => void;
  repo: string;
  page: number;
  cache?: string;
  record: (a: Analysis, cached: boolean) => void;
}) {
  const destination = useRef(navigate);
  destination.current = navigate;
  const receive = useRef(record);
  receive.current = record;
  useEffect(() => {
    if (page >= 6 && page <= 9)
      frame.current?.contentWindow?.postMessage({ kind: "section", page }, "*");
  }, [page]);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const pending = new Set<AbortController>();
    async function bridge(event: MessageEvent) {
      if (event.source === frame.current?.contentWindow && event.data?.kind === "navigate" && [6,7,8,9].includes(event.data.page)) {
        destination.current(event.data.page);
        return;
      }
      if (
        event.source === frame.current?.contentWindow &&
        event.data?.kind === "analysis"
      ) {
        const { result, cached } = event.data;
        const slug = String(result.repo)
          .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
          .replace(/\/?$/, "")
          .replace(/\.git$/i, "")
          .toLowerCase();
        if (/^[a-z0-9-]{1,39}\/[\w.-]{1,100}$/.test(slug))
          receive.current({ ...result, repo: slug }, cached);
        return;
      }
      if (event.source === frame.current?.contentWindow && event.data?.kind === "source") {
        const {id,path,start,end}=event.data;
        if (/^[a-f0-9]{32}$/.test(id) && typeof path==="string" && path.length<=1024)
          sessionStorage.setItem(resumeKey+":"+id,JSON.stringify({path,start,end}));
        return;
      }
      if (event.source === frame.current?.contentWindow && event.data?.kind === "study") {
        const {modules, correct, attempts} = event.data;
        if ([modules,correct,attempts].every(n => Number.isInteger(n) && n >= 0 && n <= 200))
          onStudy(modules + " studied · " + correct + " of " + attempts + " practice answers correct");
        return;
      }
      const port = event.ports[0];
      if (
        event.source !== frame.current?.contentWindow ||
        event.data?.kind !== "analyzer-api" ||
        !port
      )
        return;
      const controller = new AbortController();
      pending.add(controller);
      port.onmessage = () => controller.abort();
      try {
        const url = new URL(event.data.path, location.origin);
        if (
          url.origin !== location.origin ||
          !/^\/api\/(status$|repo\/|chat\/)/.test(url.pathname)
        )
          throw Error();
        const { client } = await settings;
        const session = (await client?.auth.getSession())?.data.session;
        if (controller.signal.aborted) return;
        if (!session) {
          location.replace("/login");
          return;
        }
        const ingest = url.pathname === "/api/repo/ingest";
        const streaming = ingest || url.pathname === "/api/chat/query";
        const response = await fetch(url, {
          method: event.data.method === "POST" ? "POST" : "GET",
          signal: controller.signal,
          redirect: "error",
          headers: {
            Accept: streaming ? "application/x-ndjson" : "application/json",
            Authorization: "Bearer " + session.access_token,
            "Content-Type": "application/json",
          },
          body: event.data.body,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          location.replace("/login?expired=1");
          return;
        }
        if (ingest) sessionStorage.removeItem("pendingRepository");
        if (streaming && response.ok && response.body) {
          const reader = response.body
            .pipeThrough(new TextDecoderStream())
            .getReader();
          let buffer = "";
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const lines = (buffer + value).split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              const update = JSON.parse(line);
              if (update.stage) port.postMessage({ progress: update });
              else if (update.result || update.error) {
                port.postMessage({
                  status: update.error ? (update.status || 400) : 200,
                  body: JSON.stringify(
                    update.result ?? { detail: update.error },
                  ),
                });
                return;
              }
            }
          }
          throw new Error("Incomplete analysis");
        }
        port.postMessage({
          status: response.status,
          body: await response.text(),
        });
      } catch {
        port.postMessage({
          status: 503,
          body: '{"detail":"Workspace request unavailable."}',
        });
      } finally {
        pending.delete(controller);
        port.close();
      }
    }
    window.addEventListener("message", bridge);
    return () => {
      window.removeEventListener("message", bridge);
      pending.forEach((controller) => controller.abort());
    };
  }, []);
  return (
    <iframe
      ref={frame}
      onLoad={() => {
        if (repo)
          frame.current?.contentWindow?.postMessage(
            { kind: "resume", repo, page, cache, level, source: cache && sessionStorage.getItem(resumeKey+":"+cache) },
            "*",
          );
      }}
      title="Repository analyzer"
      src={repo?"/analyzer-shell":"about:blank"}
      sandbox="allow-scripts allow-downloads"
    />
  );
}

import { useEffect, useRef, useState } from "react";
import { settings } from "./auth";
import { Brand } from "./Brand";
export default function Workspace({ email }: { email: string }) {
  const frame = useRef<HTMLIFrameElement>(null),
    [error, say] = useState("");
  useEffect(() => {
    const pending = new Set<AbortController>();
    async function bridge(event: MessageEvent) {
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
        if (!session) {
          location.replace("/login");
          return;
        }
        const streaming = url.pathname === "/api/repo/ingest";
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
        if (response.status === 401) {
          location.replace("/login?expired=1");
          return;
        }
        if (streaming) sessionStorage.removeItem("pendingRepository");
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
                  status: update.error ? 400 : 200,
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
  async function logout() {
    try {
      const { client } = await settings;
      const result = await client?.auth.signOut({ scope: "local" });
      if (result?.error) throw Error();
      location.replace("/");
    } catch {
      say("Sign-out failed. Please try again.");
    }
  }
  return (
    <div className="workspace">
      <header>
        <Brand />
        <span>{email}</span>
        <button className="outline" onClick={logout}>
          Log out
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <iframe
        ref={frame}
        onLoad={() => {
          const saved = sessionStorage.getItem("pendingRepository");
          if (saved && /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(saved)) {
            frame.current?.contentWindow?.postMessage(
              { kind: "resume", repo: saved },
              "*",
            );
          }
        }}
        title="Repository analyzer"
        src="/analyzer-shell"
        sandbox="allow-scripts allow-downloads"
      />
    </div>
  );
}

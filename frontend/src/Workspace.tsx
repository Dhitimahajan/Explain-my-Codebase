import { useEffect, useRef, useState } from "react";
import { settings } from "./auth";
import { Brand } from "./Brand";
export default function Workspace({ email }: { email: string }) {
  const frame = useRef<HTMLIFrameElement>(null),
    [error, say] = useState("");
  useEffect(() => {
    async function bridge(event: MessageEvent) {
      const port = event.ports[0];
      if (
        event.source !== frame.current?.contentWindow ||
        event.data?.kind !== "analyzer-api" ||
        !port
      )
        return;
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
        const response = await fetch(url, {
          method: event.data.method === "POST" ? "POST" : "GET",
          redirect: "error",
          headers: {
            Authorization: "Bearer " + session.access_token,
            "Content-Type": "application/json",
          },
          body: event.data.body,
        });
        if (response.status === 401) {
          location.replace("/login?expired=1");
          return;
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
        port.close();
      }
    }
    window.addEventListener("message", bridge);
    return () => window.removeEventListener("message", bridge);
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
        title="Repository analyzer"
        src="/analyzer-shell"
        sandbox="allow-scripts allow-downloads"
      />
    </div>
  );
}

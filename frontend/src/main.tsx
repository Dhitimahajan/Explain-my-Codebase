import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import { settings } from "./auth";
import Landing from "./Landing";
import AuthPage from "./AuthPage";
const Workspace=lazy(()=>import("./personal/Desk"));
import "./style.css";

function App() {
  const path = location.pathname;
  const expiredLink = path === "/auth/callback" &&
    [location.search, location.hash.slice(1)].some(
      (params) => new URLSearchParams(params).get("error_code") === "otp_expired",
    );
  const [ready, setReady] = useState(false),
    [session, setSession] = useState<Session | null>(null),
    [configured, configure] = useState(false),
    [providers, setProviders] = useState<string[]>([]),
    [error, fail] = useState("");
  const loggingOut = useRef(false);
  const [exit, setExit] = useState<"pending" | "failed" | null>(null);

  async function logout() {
    if (loggingOut.current) return;
    loggingOut.current = true;
    setExit("pending");
    try {
      const { client } = await settings;
      if (!client || (await client.auth.signOut({ scope: "local" })).error)
        throw Error();
      location.replace("/");
    } catch {
      setExit("failed");
    }
  }

  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setDelayed(true), 12000);
    return () => window.clearTimeout(timer);
  }, [ready]);
  useEffect(() => {
    let unsubscribe = () => {};
    async function start() {
      const { client, providers, unavailable } = await settings;
      if (unavailable && path !== "/auth/callback") throw Error();
      configure(!!client);
      setProviders(providers);
      if (path === "/auth/callback") {
        const code = new URLSearchParams(location.search).get("code");
        if (!client || !code) throw Error();
        // Supabase binds the recovery event to the PKCE flow started here.
        let recovery = false;
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === "PASSWORD_RECOVERY") recovery = true;
        });
        const result = await client.auth.exchangeCodeForSession(code)
          .finally(() => data.subscription.unsubscribe());
        if (result.error || !result.data.session) throw Error();
        const user = result.data.session.user.id;
        if (recovery) {
          sessionStorage.setItem("recovery", user);
        } else {
          const saved = localStorage.getItem("verificationRepository");
          if (saved) {
            localStorage.removeItem("verificationRepository");
            try {
              const pending = JSON.parse(saved);
              if (pending.user === user && pending.expires > Date.now() &&
                  !sessionStorage.getItem("pendingRepository")) {
                sessionStorage.setItem("pendingRepository", pending.repo);
              }
            } catch {
              // An unreadable hint must never block an authenticated session.
            }
          }
        }
        location.replace(recovery ? "/reset-password" : "/workspace");
        return;
      }
      if (client) {
        const { data } = client.auth.onAuthStateChange((event, next) => {
          if (event === "SIGNED_OUT") {
            sessionStorage.removeItem("recovery");
            sessionStorage.removeItem("pendingRepository");
            localStorage.removeItem("verificationRepository");
            // Local sign-out emits this event before the server revokes the
            // refresh token. Navigating now would cancel that request.
            setSession(null);
            if (path === "/workspace") {
              if (!loggingOut.current) location.replace("/");
              return;
            }
          }
          setSession(next);
        });
        unsubscribe = () => data.subscription.unsubscribe();
        const result = await client.auth.getSession();
        setSession(result.data.session);
      }
      setReady(true);
    }
    start().catch(() => {
      fail(
        "This session or email link could not be opened. Request a fresh link or sign in again.",
      );
      setReady(true);
    });
    return () => unsubscribe();
  }, [path]);
  useEffect(() => {
    if (ready && !error && !loggingOut.current && path === "/workspace" && !session)
      location.replace("/login");
  }, [ready, path, session, error]);
  if (exit === "pending") return <p role="status">Signing out…</p>;
  if (exit === "failed")
    return (
      <main><section>
        <p role="alert">We couldn’t confirm sign-out with the server. Check your connection before using this device again.</p>
        <a className="btn" href="/workspace">Check session</a>
      </section></main>
    );
  if (path === "/" || path === "/demo") return <Landing session={!!session} />;
  if (path !== "/auth/callback" && (error || (!ready && delayed)))
    return (
      <main><section>
        <p role="status">{error ? "Unable to open your session." : "Your session is taking longer than usual."} Check your connection and try again.</p>
        <button className="btn" onClick={() => location.reload()}>Retry</button>{" "}
        <a href="/">Return home</a>
      </section></main>
    );
  if (
    error ||
    (path === "/reset-password" &&
      ready &&
      (!session || sessionStorage.getItem("recovery") !== session.user.id))
  )
    return (
      <main>
        <section>
          <h2>Link unavailable.</h2>
          {expiredLink ? (
            <>
              <p>This email link has expired or was already used. If you confirmed your email, try signing in. For a password reset, request a fresh link.</p>
              <a className="btn" href="/login">Sign in</a>{" "}
              <a href="/forgot-password">Request a recovery link</a>
            </>
          ) : (
            <>
              <p>{error || "Open the recovery link from your email."}</p>
              <a className="btn" href="/forgot-password">
                Request a recovery link
              </a>{" "}
              <a href="/login">Sign in</a>
            </>
          )}
        </section>
      </main>
    );
  if (!ready || path === "/auth/callback")
    return <p role="status">Opening your session…</p>;
  if (path === "/workspace")
    return session ? (
      <Suspense fallback={<p role="status">Opening your workspace…</p>}><Workspace key={session.user.id} user={session.user} logout={logout} /></Suspense>
    ) : null;
  if (
    ["/login", "/signup", "/forgot-password", "/reset-password"].includes(path)
  )
    return <AuthPage configured={configured} providers={providers} />;
  return <a href="/">Page unavailable · Return home</a>;
}
createRoot(document.getElementById("root")!).render(<App />);

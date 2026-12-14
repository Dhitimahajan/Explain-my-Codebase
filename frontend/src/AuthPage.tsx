import { useState, type FormEvent } from "react";
import { Brand } from "./Brand";
import Example from "./Example";
import { settings, callback } from "./auth";
import "./blueprint.css";

const brands = {
  google: {
    label: "Google",
    logo: new URL("./brands/google.svg", import.meta.url).href,
  },
  github: {
    label: "GitHub",
    logo: new URL("./brands/github.svg", import.meta.url).href,
  },
};

const steps = {
  name: "00. Profile",
  email: "01. Identity",
  password: "02. Security",
  confirm: "03. Confirmation",
};
function Field({
  name,
  title,
  type = "text",
  auto,
  mismatch = false,
}: {
  name: keyof typeof steps;
  mismatch?: boolean;
  title: string;
  type?: string;
  auto: string;
}) {
  const [visible, set] = useState(false);
  const blueprint =
    location.pathname === "/login" || location.pathname === "/signup";
  const [touched, touch] = useState(false);
  const [valid, validate] = useState(false);
  function inspect(input: HTMLInputElement) {
    validate(input.validity.valid && (name !== "name" || !!input.value.trim()));
  }
  const problem = blueprint && (mismatch || (touched && !valid));
  return (
    <div
      className={blueprint ? "moduleRow" : undefined}
      data-error={problem || undefined}
    >
      <label htmlFor={name}>
        {blueprint && (
          <span className="moduleTab" aria-hidden="true">
            {steps[name]}
          </span>
        )}
        <span className={blueprint ? "fieldCaption" : undefined}>{title}</span>
      </label>
      <div className="field">
        <input
          required
          id={name}
          name={name}
          autoComplete={auto}
          placeholder={blueprint ? title : undefined}
          aria-invalid={problem || undefined}
          aria-describedby={mismatch ? "auth-error" : undefined}
          onInvalid={() => touch(true)}
          onBlur={(e) => {
            inspect(e.currentTarget);
            touch(true);
          }}
          onInput={(e) => inspect(e.currentTarget)}
          type={visible ? "text" : type}
          minLength={auto === "new-password" ? 8 : undefined}
        />
        {type === "password" && (
          <button
            className="show"
            aria-controls={name}
            type="button"
            aria-label={(visible ? "Hide " : "Show ") + title}
            onClick={() => set(!visible)}
          >
            {visible ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </div>
  );
}
export default function AuthPage({
  configured,
  providers,
}: {
  configured: boolean;
  providers: string[];
}) {
  const path = location.pathname,
    signup = path === "/signup",
    forgot = path === "/forgot-password",
    reset = path === "/reset-password",
    login = path === "/login";
  const title = signup
    ? "Create your account."
    : forgot
      ? "Recover your account."
      : reset
        ? "Choose a new password."
        : "Welcome back.";
  const [field, focus] = useState(""),
    [strength, rate] = useState(0),
    [invalid, mark] = useState(false),
    [success, confirm] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [connecting, connect] = useState<keyof typeof brands | null>(null);
  const [busy, wait] = useState(false),
    [message, say] = useState(""),
    [error, fail] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    mark(false);
    fail("");
    say("");
    const data = new FormData(e.currentTarget),
      value = (n: string) => String(data.get(n) || ""),
      email = value("email").trim(),
      password = value("password");
    if (signup && !value("name").trim()) {
      fail("Enter your full name.");
      return;
    }
    if ((signup || reset) && password !== value("confirm")) {
      setMismatch(true);
      focus("confirm");
      mark(true);
      fail("The passwords must match.");
      return;
    }
    const { client } = await settings;
    if (!client) {
      fail(
        "Account access requires a configured Supabase project. You can explore the public demo.",
      );
      return;
    }
    wait(true);
    try {
      if (forgot) {
        const r = await client.auth.resetPasswordForEmail(email, {
          redirectTo: callback + "?flow=recovery",
        });
        if (r.error) throw r.error;
        say("If an account exists, check your email for a recovery link.");
      } else if (reset) {
        const r = await client.auth.updateUser({ password });
        if (r.error) throw r.error;
        sessionStorage.removeItem("recovery");
        location.replace("/workspace");
      } else if (signup) {
        const r = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: callback,
            data: { full_name: value("name").trim() },
          },
        });
        if (r.error) throw r.error;
        if (r.data.session) location.replace("/workspace");
        else {
          // Verification emails can open a new tab, which has separate session storage.
          const repo = sessionStorage.getItem("pendingRepository");
          if (repo && r.data.user?.id) {
            localStorage.setItem(
              "verificationRepository",
              JSON.stringify({
                repo,
                user: r.data.user.id,
                expires: Date.now() + 3600000,
              }),
            );
          }
          say("Check your email to continue if verification is required.");
        }
      } else {
        const r = await client.auth.signInWithPassword({ email, password });
        if (r.error || !r.data.session) throw Error();
        confirm(true);
        await new Promise((resolve) => setTimeout(resolve, 220));
        location.replace("/workspace");
      }
    } catch {
      mark(true);
      fail(
        login
          ? "Sign-in failed. Check your details and connection."
          : "This request could not be completed. Check your details or request a fresh link.",
      );
    } finally {
      wait(false);
    }
  }
  async function social(provider: "google" | "github") {
    wait(true);
    connect(provider);
    fail("");
    try {
      const { client } = await settings;
      if (!client) throw Error();
      const r = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callback },
      });
      if (r.error) throw r.error;
    } catch {
      connect(null);
      fail("Provider sign-in is unavailable.");
      wait(false);
    }
  }
  return (
    <main className={success ? "auth connected" : "auth"}>
      <aside className="story">
        <Brand />
        <div className="note">
          {signup
            ? "every developer starts somewhere."
            : login
              ? "back for another deep dive?"
              : "happens to the best of us."}
        </div>
        <h1>
          {signup ? (
            <>
              Start exploring codebases <em>with clarity.</em>
            </>
          ) : (
            <>
              Turn unfamiliar repositories into <em>visual understanding.</em>
            </>
          )}
        </h1>
        <p className="lead">
          Explore the architecture, follow the code and see how software works
          from the inside.
        </p>
        <Example compact field={field} invalid={invalid} />
      </aside>
      <div className="formside">
        <form
          aria-busy={busy}
          className={success ? "confirmed" : ""}
          onSubmit={submit}
          onInvalid={(e) => {
            focus((e.target as HTMLInputElement).name);
            mark(true);
          }}
          onFocus={(e) => {
            if (e.target instanceof HTMLInputElement) focus(e.target.name);
          }}
          onInput={(e) => {
            const input = e.target as HTMLInputElement;
            const form = e.currentTarget;
            const confirmation = form.elements.namedItem(
              "confirm",
            ) as HTMLInputElement | null;
            const password = form.elements.namedItem(
              "password",
            ) as HTMLInputElement | null;
            const mismatch =
              !!confirmation?.value && confirmation.value !== password?.value;
            setMismatch(mismatch);
            mark(mismatch);
            fail(mismatch ? "The passwords must match." : "");
            if (input.name === "password") {
              const v = input.value;
              rate(
                v.length < 8
                  ? 0
                  : 1 +
                      Number(v.length >= 12) +
                      Number(/[a-z]/i.test(v) && /[^a-z]/i.test(v)),
              );
            }
          }}
        >
          <h2>{title}</h2>
          {location.search === "?expired=1" && (
            <p role="alert">Your session expired. Sign in to continue.</p>
          )}
          <p>
            {forgot
              ? "Enter the email address associated with your account."
              : reset
                ? "Use at least eight characters."
                : signup
                  ? "Create a workspace for exploring public repositories."
                  : "Sign in to your repository workspace."}
          </p>
          <div className={signup || login ? "moduleFlow" : undefined}>
            {signup && <Field name="name" title="Full name" auto="name" />}
            {!reset && (
              <Field
                name="email"
                title="Email address"
                type="email"
                auto="email"
              />
            )}
            {!forgot && (
              <Field
                name="password"
                title="Password"
                type="password"
                auto={login ? "current-password" : "new-password"}
              />
            )}
            {(signup || reset) && (
              <>
                <div className="strength">
                  <meter
                    min="0"
                    max="3"
                    value={strength}
                    aria-label="Password strength"
                  />
                  <small>
                    {
                      ["At least 8 characters", "Basic", "Moderate", "Strong"][
                        strength
                      ]
                    }
                  </small>
                </div>
                <Field
                  name="confirm"
                  mismatch={mismatch}
                  title="Confirm password"
                  type="password"
                  auto="new-password"
                />
              </>
            )}
          </div>
          {login && (
            <p>
              <a href="/forgot-password">Forgot password?</a>
            </p>
          )}
          <button className="btn" disabled={busy}>
            {success
              ? "Signed in"
              : busy && !connecting
                ? "Please wait…"
                : signup
                  ? "Create account"
                  : forgot
                    ? "Send recovery link"
                    : reset
                      ? "Save password"
                      : "Sign in"}{" "}
            →
          </button>
          {error && (
            <p id="auth-error" role="alert" className="error">
              {error}
            </p>
          )}
          {message && <p role="status">{message}</p>}
          {(signup || login) && (
            <>
              <div className="divider connectDivider">
                <span>or connect with</span>
              </div>
              {(["google", "github"] as const).map((p) => (
                <button
                  key={p}
                  disabled={busy || !providers.includes(p)}
                  className="social providerButton"
                  aria-busy={connecting === p}
                  type="button"
                  onClick={() => social(p)}
                >
                  <img width="20" height="20" src={brands[p].logo} alt="" />
                  <span>
                    {connecting === p ? "Connecting to" : "Continue with"}{" "}
                    {brands[p].label}
                  </span>
                  {connecting === p && (
                    <span className="connectionSpinner" aria-hidden="true" />
                  )}
                </button>
              ))}
            </>
          )}
          {!configured && (
            <p className="notice">
              Account access is awaiting configuration.{" "}
              <a href="/demo">Explore the demo</a>
            </p>
          )}
          <p>
            <a href={login ? "/signup" : "/login"}>
              {login ? "Create an account" : "Back to sign in"}
            </a>
          </p>
        </form>
      </div>
    </main>
  );
}

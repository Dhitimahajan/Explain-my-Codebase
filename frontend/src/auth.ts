import { createClient } from "@supabase/supabase-js";
async function configure() {
  const response = await fetch("/api/auth/config", { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("Authentication service unavailable.");
  const config = await response.json();
  const client =
    config.url && config.key
      ? createClient(config.url, config.key, {
          auth: { flowType: "pkce", detectSessionInUrl: false },
        })
      : null;
  return { client, unavailable: false, providers: (config.providers || []) as string[] };
}
export const settings = configure().catch(() => ({
  client: null,
  unavailable: true,
  providers: [] as string[],
}));
export const callback = location.origin + "/auth/callback";

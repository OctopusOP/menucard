import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

let client;

function getClient() {
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client;
}

// Service-role client: bypasses Row Level Security. The database grants the
// public (anon) key nothing, so ALL access control lives in this server code.
// Never import this from a "use client" file — "server-only" fails the build.
export const db = new Proxy(
  {},
  {
    get(_target, prop) {
      const target = getClient();
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  }
);

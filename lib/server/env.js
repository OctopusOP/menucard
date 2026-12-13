import "server-only";

function required(name) {
  const value = process.env[name];
  if (!value || value.includes("your-")) {
    throw new Error(`Missing environment variable ${name}. See .env.example.`);
  }
  return value;
}

const isProd = process.env.NODE_ENV === "production";

export const env = {
  isProd,
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  get supabaseKey() {
    return required("SUPABASE_SERVICE_ROLE_KEY");
  },
};

// Public base URL printed into table QR codes. Taken from config, never from
// the request's Host header (which a client controls).
export function appUrl() {
  const raw = process.env.APP_URL;
  if (!raw) {
    if (isProd) throw new Error("Set APP_URL (e.g. https://order.mycafe.com) in production.");
    return "http://localhost:3000";
  }
  const url = new URL(raw);
  if (isProd && url.protocol !== "https:") throw new Error("APP_URL must use https in production.");
  return url.origin;
}

// Creates the first admin account (or adds another) from the command line.
// There is deliberately no web page for this — no bootstrap backdoor.
//
//   npm run create-admin -- <username> "<Display Name>"
//
// A strong random password is printed once. Sign in and change it under
// "Your account".
import { createClient } from "@supabase/supabase-js";
import { generatePassword, hashPassword } from "../lib/password-core.mjs";

const [username, ...nameParts] = process.argv.slice(2);
const displayName = nameParts.join(" ").trim() || username;

if (!username || !/^[a-z0-9._-]{3,32}$/.test(username.toLowerCase())) {
  console.error('Usage: npm run create-admin -- <username> "<Display Name>"');
  console.error("Username: 3–32 characters, letters, numbers, . _ -");
  process.exit(1);
}
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see .env.example).");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const password = generatePassword();
const { error } = await db.from("staff").insert({
  username: username.toLowerCase(),
  display_name: displayName.slice(0, 60),
  role: "admin",
  password_hash: await hashPassword(password),
});

if (error) {
  console.error(error.code === "23505" ? "That username already exists." : `Failed: ${error.message}`);
  process.exit(1);
}
await db.from("audit_log").insert({ action: "staff.create_admin_cli", details: { username: username.toLowerCase() } });

console.log(`Admin "${username.toLowerCase()}" created.`);
console.log(`Temporary password: ${password}`);
console.log("Sign in at /staff/login and change it under “Your account”.");

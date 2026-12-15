// CLI: `npm run user:create -- <username> <email>` then type the password (hidden).
// Login uses the username; the email is kept for registration and later Google login (G-01).
// Single-user app: creates the one user, or resets the password if the same username already exists.
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import readline from "node:readline";
import { Pool } from "pg";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/auth/password";
import * as schema from "../src/lib/db/schema";

// Reads one line without echoing it. Uses raw mode on a real terminal; readline's own
// refresh escape codes erased the prompt on Windows terminals, so it is not used there.
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, terminal: false });
      rl.question("", (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }
    let buf = "";
    const finish = (value: string) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write("\n");
      resolve(value);
    };
    const onData = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") return finish(buf);
        if (c === "\u0003") {
          stdin.setRawMode(false);
          process.stdout.write("\n");
          process.exit(130);
        }
        if (c === "\u007f" || c === "\b") buf = buf.slice(0, -1);
        else buf += c;
      }
    };
    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

const username = process.argv[2]?.trim().toLowerCase();
const email = process.argv[3]?.trim().toLowerCase();
const url = process.env.DATABASE_URL;
const usage = "usage: npm run user:create -- <username> <email>";
if (!username || !/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error(`Username 3 sampai 30 karakter: huruf kecil, angka, titik, garis bawah, strip. ${usage}`);
if (!email || !email.includes("@")) throw new Error(usage);
if (!url) throw new Error("DATABASE_URL is not set");

const fromEnv = process.env.NEW_USER_PASSWORD; // optional, for automation
const password = fromEnv ?? (await askHidden("Password: "));
const confirm = fromEnv ?? (await askHidden("Ulangi password: "));
if (password !== confirm) throw new Error("Password tidak sama.");
if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);

const pool = new Pool({ connectionString: url, max: 1 });
const db = drizzle(pool, { schema });
try {
  const existing = await db.select().from(schema.user);
  const passwordHash = await hashPassword(password);
  if (existing.length === 0) {
    await db.insert(schema.user).values({ username, email, passwordHash });
    console.log(`User dibuat: ${username} (${email})`);
  } else if (existing[0].username === username) {
    await db.update(schema.user).set({ email, passwordHash, updatedAt: new Date() }).where(eq(schema.user.id, existing[0].id));
    await db.delete(schema.session).where(eq(schema.session.userId, existing[0].id));
    console.log(`Password diubah untuk ${username}. Semua sesi lama dicabut.`);
  } else {
    throw new Error(`Aplikasi ini single-user. User yang ada: ${existing[0].username}`);
  }
} finally {
  await pool.end();
}

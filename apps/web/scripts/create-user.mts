// CLI: `npm run user:create -- you@example.com` then type the password (hidden).
// Single-user app: creates the one user, or resets the password if the same email already exists.
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import readline from "node:readline";
import { Pool } from "pg";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/auth/password";
import * as schema from "../src/lib/db/schema";

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const muted = rl as unknown as { _writeToOutput: (s: string) => void };
    muted._writeToOutput = (s) => {
      if (s.includes("\n") || s.includes("\r")) process.stdout.write(s);
    };
    process.stdout.write(question);
    rl.question("", (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

const email = process.argv[2]?.trim().toLowerCase();
const url = process.env.DATABASE_URL;
if (!email || !email.includes("@")) throw new Error("usage: npm run user:create -- you@example.com");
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
    await db.insert(schema.user).values({ email, passwordHash });
    console.log(`User dibuat: ${email}`);
  } else if (existing[0].email === email) {
    await db.update(schema.user).set({ passwordHash, updatedAt: new Date() }).where(eq(schema.user.id, existing[0].id));
    await db.delete(schema.session).where(eq(schema.session.userId, existing[0].id));
    console.log(`Password diubah untuk ${email}. Semua sesi lama dicabut.`);
  } else {
    throw new Error(`Aplikasi ini single-user. User yang ada: ${existing[0].email}`);
  }
} finally {
  await pool.end();
}

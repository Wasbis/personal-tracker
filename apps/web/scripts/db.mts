// CLI: `npm run db:migrate` and `npm run db:seed` (reads DATABASE_URL, use --env-file).
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { seed } from "../src/lib/db/seed";
import * as schema from "../src/lib/db/schema";

const command = process.argv[2];
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const pool = new Pool({ connectionString: url, max: 1 });
const db = drizzle(pool, { schema });

try {
  if (command === "migrate") {
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("migrations applied");
  } else if (command === "seed") {
    await seed(db, { logosDir: "./public/logos" });
    console.log("seed applied");
  } else {
    throw new Error("usage: tsx scripts/db.mts <migrate|seed>");
  }
} finally {
  await pool.end();
}

import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

// Public, no sensitive data (docs/08-API-SPEC.md).
export async function GET() {
  let db = false;
  if (process.env.DATABASE_URL) {
    try {
      await getDb().execute(sql`select 1`);
      db = true;
    } catch {
      db = false;
    }
  }
  return NextResponse.json({ status: "ok", db });
}

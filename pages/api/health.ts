import { sql } from "drizzle-orm";
import { apiRoute } from "@/lib/server/api";
import { db } from "@/lib/server/db";

export default apiRoute({
  GET: async (_req, res) => {
    await db.execute(sql`select 1`);
    res.status(200).json({ ok: true });
  },
});

import { vi } from "vitest";

// Every test file gets its own in-memory Postgres, so tests never reach the real database.
vi.mock("@/lib/server/db", async () => {
  const { createTestDatabase } = await import("./database");
  return { db: await createTestDatabase() };
});

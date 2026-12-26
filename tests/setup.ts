import { vi } from "vitest";

// A key in the developer's shell must not make tests call the real, billed API.
delete process.env.OPENAI_API_KEY;

// Every test file gets its own in-memory Postgres, so tests never reach the real database.
vi.mock("@/lib/server/db", async () => {
  const { createTestDatabase } = await import("./database");
  return { db: await createTestDatabase() };
});

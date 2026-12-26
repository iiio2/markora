import { existsSync } from "node:fs";

/** Loads env files for scripts that run outside Next.js. Variables already set are kept. */
export const loadEnv = () => {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
};

import { apiRoute, parseBody } from "@/lib/server/api";
import { listAttempts, startAttempt } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";
import { startAttemptSchema } from "@/lib/validation";

export default apiRoute({
  GET: async (req, res) => {
    const user = await requireUser(req);
    res.status(200).json(await listAttempts(user.id));
  },
  POST: async (req, res) => {
    const user = await requireUser(req);
    const { mode } = parseBody(req, startAttemptSchema);
    const attempt = await startAttempt(user, mode);
    res.status(attempt.resumed ? 200 : 201).json(attempt);
  },
});

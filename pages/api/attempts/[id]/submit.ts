import { apiRoute, parseId } from "@/lib/server/api";
import { submitAttempt } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";

export default apiRoute({
  POST: async (req, res) => {
    const user = await requireUser(req);
    await submitAttempt(user.id, parseId(req));
    res.status(200).json({ ok: true });
  },
});

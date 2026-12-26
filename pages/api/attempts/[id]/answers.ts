import { apiRoute, parseBody, parseId } from "@/lib/server/api";
import { saveAnswer } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";
import { saveAnswerSchema } from "@/lib/validation";

export default apiRoute({
  PATCH: async (req, res) => {
    const user = await requireUser(req);
    await saveAnswer(user.id, parseId(req), parseBody(req, saveAnswerSchema));
    res.status(200).json({ ok: true });
  },
});

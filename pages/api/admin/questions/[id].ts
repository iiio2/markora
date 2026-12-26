import { rowIdSchema, updateQuestionSchema } from "@/lib/admin-validation";
import { deactivateQuestion, getQuestion, updateQuestion } from "@/lib/server/admin/questions";
import { apiRoute, parseBody, parseQuery } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    const { id } = parseQuery(req, rowIdSchema);
    res.status(200).json({ question: await getQuestion(id) });
  },
  PATCH: async (req, res) => {
    await requireAdmin(req);
    const { id } = parseQuery(req, rowIdSchema);
    const question = await updateQuestion(id, parseBody(req, updateQuestionSchema));
    res.status(200).json({ question });
  },
  DELETE: async (req, res) => {
    await requireAdmin(req);
    const { id } = parseQuery(req, rowIdSchema);
    await deactivateQuestion(id);
    res.status(200).json({ ok: true });
  },
});

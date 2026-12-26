import { createQuestionSchema, questionFilterSchema } from "@/lib/admin-validation";
import { createQuestion, listQuestions } from "@/lib/server/admin/questions";
import { apiRoute, parseBody, parseQuery } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json(await listQuestions(parseQuery(req, questionFilterSchema)));
  },
  POST: async (req, res) => {
    await requireAdmin(req);
    const question = await createQuestion(parseBody(req, createQuestionSchema));
    res.status(201).json({ question });
  },
});

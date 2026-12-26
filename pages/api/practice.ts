import { apiRoute, parseBody, parseQuery } from "@/lib/server/api";
import { requireNoActiveAttempt } from "@/lib/server/attempts";
import { answerPracticeQuestion, getPracticeQuestion } from "@/lib/server/practice";
import { requireUser } from "@/lib/server/session";
import { practiceAnswerSchema, practiceFilterSchema } from "@/lib/validation";

export default apiRoute({
  GET: async (req, res) => {
    const user = await requireUser(req);
    const filter = parseQuery(req, practiceFilterSchema);
    await requireNoActiveAttempt(user.id);
    res.status(200).json(await getPracticeQuestion(user, filter));
  },
  POST: async (req, res) => {
    const user = await requireUser(req);
    const answer = parseBody(req, practiceAnswerSchema);
    await requireNoActiveAttempt(user.id);
    res.status(200).json(await answerPracticeQuestion(user, answer));
  },
});

import { explainMistake } from "@/lib/server/ai/explanations";
import { apiRoute, parseBody } from "@/lib/server/api";
import { outsideExam } from "@/lib/server/attempts";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { requirePro } from "@/lib/server/session";
import { explainSchema } from "@/lib/validation";

/** Leaves room for the model's own 40-second limit. */
export const config = { maxDuration: 60 };

export default apiRoute({
  POST: async (req, res) => {
    const user = await requirePro(req);
    const { questionId, attemptId } = parseBody(req, explainSchema);
    const explanation = await outsideExam(user.id, async () => {
      await enforceRateLimit(res, { name: "ai-explain", id: user.id, max: 40, windowMinutes: 60 });
      return explainMistake(user.id, questionId, attemptId);
    });
    res.status(200).json(explanation);
  },
});

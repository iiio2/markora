import { createStudyPlan } from "@/lib/server/ai/study-plan";
import { apiRoute, parseBody } from "@/lib/server/api";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { requirePro } from "@/lib/server/session";
import { studyPlanSchema } from "@/lib/validation";

/** Leaves room for the model's own 40-second limit. */
export const config = { maxDuration: 60 };

export default apiRoute({
  POST: async (req, res) => {
    const user = await requirePro(req);
    const { language } = parseBody(req, studyPlanSchema);
    await enforceRateLimit(res, { name: "ai-plan", id: user.id, max: 10, windowMinutes: 60 });
    res.status(200).json(await createStudyPlan(user.id, language));
  },
});

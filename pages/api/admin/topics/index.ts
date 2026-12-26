import { createTopicSchema } from "@/lib/admin-validation";
import { createTopic } from "@/lib/server/admin/subjects";
import { apiRoute, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  POST: async (req, res) => {
    await requireAdmin(req);
    res.status(201).json({ topic: await createTopic(parseBody(req, createTopicSchema)) });
  },
});

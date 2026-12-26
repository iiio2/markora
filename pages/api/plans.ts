import { apiRoute } from "@/lib/server/api";
import { getPlans } from "@/lib/server/subscriptions";

export default apiRoute({
  GET: async (_req, res) => {
    res.status(200).json(await getPlans());
  },
});

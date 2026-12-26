import { subscriptionFilterSchema } from "@/lib/admin-validation";
import { listSubscriptions } from "@/lib/server/admin/people";
import { apiRoute, parseQuery } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json(await listSubscriptions(parseQuery(req, subscriptionFilterSchema)));
  },
});

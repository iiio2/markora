import { attemptFilterSchema } from "@/lib/admin-validation";
import { listResults } from "@/lib/server/admin/people";
import { apiRoute, parseQuery } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json(await listResults(parseQuery(req, attemptFilterSchema)));
  },
});

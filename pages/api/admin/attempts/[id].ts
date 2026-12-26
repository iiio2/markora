import { apiRoute, parseId } from "@/lib/server/api";
import { getResultForAdmin } from "@/lib/server/attempts";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json(await getResultForAdmin(parseId(req)));
  },
});

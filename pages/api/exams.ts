import { apiRoute } from "@/lib/server/api";
import { listExams } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    res.status(200).json(await listExams(await requireUser(req)));
  },
});

import { apiRoute } from "@/lib/server/api";
import { listSubjects } from "@/lib/server/practice";
import { requireUser } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireUser(req);
    res.status(200).json({ subjects: await listSubjects() });
  },
});

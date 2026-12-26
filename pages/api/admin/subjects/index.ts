import { nameInputSchema } from "@/lib/admin-validation";
import { createSubject, listSubjectsForAdmin } from "@/lib/server/admin/subjects";
import { apiRoute, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json({ subjects: await listSubjectsForAdmin() });
  },
  POST: async (req, res) => {
    await requireAdmin(req);
    res.status(201).json({ subject: await createSubject(parseBody(req, nameInputSchema)) });
  },
});

import { rowIdSchema, nameInputSchema } from "@/lib/admin-validation";
import { deleteTopic, renameTopic } from "@/lib/server/admin/subjects";
import { apiRoute, parseBody, parseQuery } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  PATCH: async (req, res) => {
    await requireAdmin(req);
    const { id } = parseQuery(req, rowIdSchema);
    res.status(200).json({ topic: await renameTopic(id, parseBody(req, nameInputSchema)) });
  },
  DELETE: async (req, res) => {
    await requireAdmin(req);
    const { id } = parseQuery(req, rowIdSchema);
    await deleteTopic(id);
    res.status(200).json({ ok: true });
  },
});

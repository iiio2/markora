import { apiRoute, parseQuery } from "@/lib/server/api";
import { outsideExam } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";
import { listVault } from "@/lib/server/vault";
import { vaultFilterSchema } from "@/lib/validation";

export default apiRoute({
  GET: async (req, res) => {
    const user = await requireUser(req);
    const filter = parseQuery(req, vaultFilterSchema);
    res.status(200).json(await outsideExam(user.id, () => listVault(user.id, filter)));
  },
});

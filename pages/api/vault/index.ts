import { apiRoute, parseQuery } from "@/lib/server/api";
import { requireNoActiveAttempt } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";
import { listVault } from "@/lib/server/vault";
import { vaultFilterSchema } from "@/lib/validation";

export default apiRoute({
  GET: async (req, res) => {
    const user = await requireUser(req);
    const filter = parseQuery(req, vaultFilterSchema);
    await requireNoActiveAttempt(user.id);
    res.status(200).json(await listVault(user.id, filter));
  },
});

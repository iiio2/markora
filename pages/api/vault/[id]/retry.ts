import { apiRoute, parseBody, parseId } from "@/lib/server/api";
import { requireNoActiveAttempt } from "@/lib/server/attempts";
import { requirePro } from "@/lib/server/session";
import { retryVaultEntry } from "@/lib/server/vault";
import { vaultRetrySchema } from "@/lib/validation";

export default apiRoute({
  POST: async (req, res) => {
    const user = await requirePro(req);
    const answer = parseBody(req, vaultRetrySchema);
    await requireNoActiveAttempt(user.id);
    res.status(200).json(await retryVaultEntry(user.id, parseId(req), answer));
  },
});

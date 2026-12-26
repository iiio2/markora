import { apiRoute, parseId } from "@/lib/server/api";
import { getAttemptState } from "@/lib/server/attempts";
import { requireUser } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    const user = await requireUser(req);
    res.status(200).json(await getAttemptState(user.id, parseId(req)));
  },
});

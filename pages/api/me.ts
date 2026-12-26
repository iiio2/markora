import { apiRoute, parseBody } from "@/lib/server/api";
import { requireUser } from "@/lib/server/session";
import { updateProfile } from "@/lib/server/users";
import { updateProfileSchema } from "@/lib/validation";

export default apiRoute({
  GET: async (req, res) => {
    res.status(200).json({ user: await requireUser(req) });
  },
  PATCH: async (req, res) => {
    const user = await requireUser(req);
    const changes = parseBody(req, updateProfileSchema);
    await updateProfile(user.id, changes);
    res.status(200).json({ user: { ...user, ...changes } });
  },
});

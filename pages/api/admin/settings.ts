import { updateSettingsSchema } from "@/lib/admin-validation";
import { getSettings, updateSettings } from "@/lib/server/admin/settings";
import { apiRoute, parseBody } from "@/lib/server/api";
import { requireAdmin } from "@/lib/server/session";

export default apiRoute({
  GET: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json(await getSettings());
  },
  PATCH: async (req, res) => {
    await requireAdmin(req);
    res.status(200).json(await updateSettings(parseBody(req, updateSettingsSchema)));
  },
});

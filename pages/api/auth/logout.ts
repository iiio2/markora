import { apiRoute } from "@/lib/server/api";
import { endSession } from "@/lib/server/session";

export default apiRoute({
  POST: async (req, res) => {
    await endSession(req, res);
    res.status(200).json({ ok: true });
  },
});

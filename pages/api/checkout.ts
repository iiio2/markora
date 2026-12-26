import { apiRoute, parseBody } from "@/lib/server/api";
import { requireUser } from "@/lib/server/session";
import { checkOut } from "@/lib/server/subscriptions";
import { checkoutSchema } from "@/lib/validation";

export default apiRoute({
  POST: async (req, res) => {
    const user = await requireUser(req);
    parseBody(req, checkoutSchema);
    const result = await checkOut(user.id);
    res.status(result.alreadyActive ? 200 : 201).json(result);
  },
});

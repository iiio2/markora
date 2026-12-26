import { apiRoute, parseBody } from "@/lib/server/api";
import { clientIp, enforceRateLimit } from "@/lib/server/rate-limit";
import { startSession } from "@/lib/server/session";
import { registerUser } from "@/lib/server/users";
import { registerSchema } from "@/lib/validation";

export default apiRoute({
  POST: async (req, res) => {
    const input = parseBody(req, registerSchema);
    // Generous, because mobile carriers put many users behind one address.
    await enforceRateLimit(res, {
      name: "register",
      id: clientIp(req),
      max: 20,
      windowMinutes: 60,
    });
    await startSession(res, await registerUser(input));
    res.status(201).json({ ok: true });
  },
});

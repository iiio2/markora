import { apiRoute, parseBody } from "@/lib/server/api";
import { clearRateLimit, clientIp, enforceRateLimit } from "@/lib/server/rate-limit";
import { startSession } from "@/lib/server/session";
import { checkCredentials } from "@/lib/server/users";
import { loginSchema } from "@/lib/validation";

export default apiRoute({
  POST: async (req, res) => {
    const input = parseBody(req, loginSchema);
    const ip = clientIp(req);
    // Keyed by address and email together, so a stranger cannot lock someone out.
    const account = { name: "login-account", id: `${ip}:${input.email}` };
    await enforceRateLimit(res, { name: "login-ip", id: ip, max: 50, windowMinutes: 15 });
    await enforceRateLimit(res, { ...account, max: 10, windowMinutes: 15 });

    const userId = await checkCredentials(input);
    await clearRateLimit(account);
    await startSession(res, userId);
    res.status(200).json({ ok: true });
  },
});

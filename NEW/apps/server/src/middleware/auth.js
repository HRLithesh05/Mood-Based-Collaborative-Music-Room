import { verifyAuthToken } from "../token.js";

export function authenticateRequest(req, res, next) {
  const raw = String(req.headers.authorization || "");
  const [scheme, token] = raw.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ ok: false, message: "Authentication required" });
  }

  try {
    req.user = verifyAuthToken(token);
    return next();
  } catch {
    return res.status(401).json({ ok: false, message: "Invalid or expired token" });
  }
}

import { verifyAuthToken } from "../utils/jwt.js";

export function authenticateRequest(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      ok: false,
      message: "Authentication required",
    });
  }

  try {
    req.user = verifyAuthToken(token);
    return next();
  } catch {
    return res.status(401).json({
      ok: false,
      message: "Invalid or expired token",
    });
  }
}

import jwt from "jsonwebtoken";

function getSecret() {
  return process.env.JWT_SECRET || "mood-room-dev-secret";
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      displayName: user.displayName,
      tokenType: "access",
    },
    getSecret(),
    { expiresIn: "7d" },
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getSecret());
}

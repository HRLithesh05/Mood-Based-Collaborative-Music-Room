import express from "express";
import { z } from "zod";
import { signAuthToken } from "../token.js";
import { authenticateRequest } from "../middleware/auth.js";

const router = express.Router();

const guestSchema = z.object({
  displayName: z.string().min(2).max(40),
});

router.post("/guest", (req, res) => {
  const parsed = guestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const user = {
    id: `guest:${crypto.randomUUID()}`,
    displayName: parsed.data.displayName.trim(),
  };

  return res.status(200).json({
    ok: true,
    accessToken: signAuthToken(user),
    user,
  });
});

router.get("/me", authenticateRequest, (req, res) => {
  return res.status(200).json({
    ok: true,
    user: {
      id: req.user.sub,
      displayName: req.user.displayName,
    },
  });
});

export default router;

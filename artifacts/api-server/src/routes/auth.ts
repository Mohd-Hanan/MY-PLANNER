import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { requireAuth, signToken, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

function userResponse(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    notificationsEnabled: user.notificationsEnabled,
    darkMode: user.darkMode,
    createdAt: user.createdAt,
  };
}

router.post("/register", async (req, res) => {
  const { username, email, password, confirmPassword } = req.body as {
    username?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  };

  if (!username || username.length < 3) {
    res.status(400).json({ error: "Username must be at least 3 characters" });
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "Valid email is required" });
    return;
  }
  if (!password || password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: "Passwords do not match" });
    return;
  }

  try {
    const existing = await db
      .select()
      .from(usersTable)
      .where(or(eq(usersTable.username, username), eq(usersTable.email, email)))
      .limit(1);

    if (existing.length > 0) {
      res.status(400).json({ error: "Username or email already in use" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [user] = await db
      .insert(usersTable)
      .values({ username, email, passwordHash })
      .returning();

    const token = signToken(user.id);
    res.status(201).json({ user: userResponse(user), token });
  } catch (err) {
    logger.error({ err }, "Register error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login", async (req, res) => {
  const { identifier, password } = req.body as {
    identifier?: string;
    password?: string;
  };

  if (!identifier || !password) {
    res.status(400).json({ error: "Identifier and password are required" });
    return;
  }

  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(or(eq(usersTable.username, identifier), eq(usersTable.email, identifier)))
      .limit(1);

    if (!user) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const token = signToken(user.id);
    res.json({ user: userResponse(user), token });
  } catch (err) {
    logger.error({ err }, "Login error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/logout", (_req, res) => {
  res.json({ message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }
    res.json(userResponse(user));
  } catch (err) {
    logger.error({ err }, "Get me error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/me/settings", requireAuth, async (req: AuthenticatedRequest, res) => {
  const { username, email, password, notificationsEnabled, darkMode } = req.body as {
    username?: string;
    email?: string;
    password?: string;
    notificationsEnabled?: boolean;
    darkMode?: boolean;
  };

  try {
    const updates: Partial<{
      username: string;
      email: string;
      passwordHash: string;
      notificationsEnabled: boolean;
      darkMode: boolean;
    }> = {};
    if (username) updates.username = username;
    if (email) updates.email = email;
    if (password) updates.passwordHash = await bcrypt.hash(password, 12);
    if (notificationsEnabled !== undefined) updates.notificationsEnabled = notificationsEnabled;
    if (darkMode !== undefined) updates.darkMode = darkMode;

    const [user] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.id, req.userId!))
      .returning();
    res.json(userResponse(user));
  } catch (err) {
    logger.error({ err }, "Update settings error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { db, dailyGoalsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

router.get("/goals", async (req: AuthenticatedRequest, res) => {
  const date = (req.query.date as string) ?? new Date().toISOString().slice(0, 10);
  try {
    const [goals] = await db.select().from(dailyGoalsTable)
      .where(and(eq(dailyGoalsTable.userId, req.userId!), eq(dailyGoalsTable.date, date)))
      .limit(1);
    if (!goals) {
      res.json({ id: 0, userId: req.userId!, date, goals: "", notes: "", createdAt: new Date().toISOString() });
      return;
    }
    res.json(goals);
  } catch (err) {
    logger.error({ err }, "Get daily goals error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/goals", async (req: AuthenticatedRequest, res) => {
  const { date, goals, notes } = req.body as { date?: string; goals?: string; notes?: string };
  if (!date) {
    res.status(400).json({ error: "Date is required" });
    return;
  }
  try {
    const existing = await db.select().from(dailyGoalsTable)
      .where(and(eq(dailyGoalsTable.userId, req.userId!), eq(dailyGoalsTable.date, date)))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db.update(dailyGoalsTable)
        .set({ goals: goals ?? "", notes: notes ?? "" })
        .where(eq(dailyGoalsTable.id, existing[0].id))
        .returning();
      res.json(updated);
    } else {
      const [created] = await db.insert(dailyGoalsTable)
        .values({ userId: req.userId!, date, goals: goals ?? "", notes: notes ?? "" })
        .returning();
      res.json(created);
    }
  } catch (err) {
    logger.error({ err }, "Upsert daily goals error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

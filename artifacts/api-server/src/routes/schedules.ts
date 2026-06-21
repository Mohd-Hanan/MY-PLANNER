import { Router } from "express";
import { db, schedulesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

router.get("/", async (req: AuthenticatedRequest, res) => {
  const { date, month, year } = req.query as Record<string, string>;
  try {
    if (month && year) {
      const schedules = await db.select().from(schedulesTable)
        .where(and(
          eq(schedulesTable.userId, req.userId!),
          sql`EXTRACT(MONTH FROM ${schedulesTable.date}::date) = ${parseInt(month)} AND EXTRACT(YEAR FROM ${schedulesTable.date}::date) = ${parseInt(year)}`
        ))
        .orderBy(schedulesTable.date, schedulesTable.startTime);
      res.json(schedules);
      return;
    }
    const conditions = [eq(schedulesTable.userId, req.userId!)];
    if (date) conditions.push(eq(schedulesTable.date, date));
    const schedules = await db.select().from(schedulesTable)
      .where(and(...conditions))
      .orderBy(schedulesTable.date, schedulesTable.startTime);
    res.json(schedules);
  } catch (err) {
    logger.error({ err }, "Get schedules error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthenticatedRequest, res) => {
  const { title, date, startTime, endTime, notes, color } = req.body as {
    title?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
    notes?: string;
    color?: string;
  };
  if (!title || !date || !startTime) {
    res.status(400).json({ error: "Title, date, and startTime are required" });
    return;
  }
  try {
    const [schedule] = await db.insert(schedulesTable)
      .values({ userId: req.userId!, title, date, startTime, endTime, notes, color, completed: false })
      .returning();
    res.status(201).json(schedule);
  } catch (err) {
    logger.error({ err }, "Create schedule error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  const { title, date, startTime, endTime, notes, color } = req.body as {
    title?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
    notes?: string;
    color?: string;
  };
  try {
    const updates: Partial<typeof schedulesTable.$inferInsert> = {};
    if (title !== undefined) updates.title = title;
    if (date !== undefined) updates.date = date;
    if (startTime !== undefined) updates.startTime = startTime;
    if (endTime !== undefined) updates.endTime = endTime;
    if (notes !== undefined) updates.notes = notes;
    if (color !== undefined) updates.color = color;
    const [schedule] = await db.update(schedulesTable).set(updates)
      .where(and(eq(schedulesTable.id, id), eq(schedulesTable.userId, req.userId!)))
      .returning();
    if (!schedule) { res.status(404).json({ error: "Schedule not found" }); return; }
    res.json(schedule);
  } catch (err) {
    logger.error({ err }, "Update schedule error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    await db.delete(schedulesTable)
      .where(and(eq(schedulesTable.id, id), eq(schedulesTable.userId, req.userId!)));
    res.json({ message: "Schedule deleted" });
  } catch (err) {
    logger.error({ err }, "Delete schedule error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/complete", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    const [schedule] = await db.update(schedulesTable)
      .set({ completed: true })
      .where(and(eq(schedulesTable.id, id), eq(schedulesTable.userId, req.userId!)))
      .returning();
    if (!schedule) { res.status(404).json({ error: "Schedule not found" }); return; }
    res.json(schedule);
  } catch (err) {
    logger.error({ err }, "Complete schedule error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

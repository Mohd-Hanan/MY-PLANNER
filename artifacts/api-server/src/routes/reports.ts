import { Router } from "express";
import { db, tasksTable, schedulesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

router.get("/daily", async (req: AuthenticatedRequest, res) => {
  const date = (req.query.date as string) ?? new Date().toISOString().slice(0, 10);
  try {
    const tasks = await db.select().from(tasksTable)
      .where(and(eq(tasksTable.userId, req.userId!), eq(tasksTable.dueDate, date)));

    const completed = tasks.filter((t) => t.status === "completed").length;
    const inProgress = tasks.filter((t) => t.status === "in_progress").length;
    const pending = tasks.filter((t) => t.status === "pending").length;
    const total = tasks.length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const score = Math.min(100, completed * 10 + inProgress * 5);

    const schedules = await db.select().from(schedulesTable)
      .where(and(eq(schedulesTable.userId, req.userId!), eq(schedulesTable.date, date)));
    const completedEvents = schedules.filter((s) => s.completed).length;

    res.json({
      date,
      tasksCompleted: completed,
      tasksPending: pending,
      tasksInProgress: inProgress,
      completionPercentage: completionPct,
      productivityScore: score,
      scheduledEvents: schedules.length,
      completedEvents,
    });
  } catch (err) {
    logger.error({ err }, "Daily report error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/monthly", async (req: AuthenticatedRequest, res) => {
  const month = parseInt(req.query.month as string);
  const year = parseInt(req.query.year as string);
  if (!month || !year) {
    res.status(400).json({ error: "month and year are required" });
    return;
  }

  try {
    const allTasks = await db.select().from(tasksTable)
      .where(and(
        eq(tasksTable.userId, req.userId!),
        sql`EXTRACT(MONTH FROM ${tasksTable.dueDate}::date) = ${month} AND EXTRACT(YEAR FROM ${tasksTable.dueDate}::date) = ${year}`
      ));

    const created = allTasks.length;
    const completedAll = allTasks.filter((t) => t.status === "completed");
    const completionRate = created > 0 ? Math.round((completedAll.length / created) * 100) : 0;

    const priorityBreakdown = {
      high: allTasks.filter((t) => t.priority === "high").length,
      medium: allTasks.filter((t) => t.priority === "medium").length,
      low: allTasks.filter((t) => t.priority === "low").length,
    };

    const catCounts = new Map<number | null, { name: string; count: number; color: string | null }>();
    for (const t of allTasks) {
      const key = t.categoryId;
      const existing = catCounts.get(key);
      if (existing) {
        existing.count++;
      } else {
        catCounts.set(key, { name: "Uncategorized", count: 1, color: null });
      }
    }
    const categoryBreakdown = Array.from(catCounts.entries()).map(([id, v]) => ({
      categoryId: id,
      categoryName: v.name,
      count: v.count,
      color: v.color,
    }));

    const dayMap = new Map<string, { completed: number; created: number }>();
    for (const t of allTasks) {
      if (!t.dueDate) continue;
      const d = t.dueDate;
      const existing = dayMap.get(d) ?? { completed: 0, created: 0 };
      existing.created++;
      if (t.status === "completed") existing.completed++;
      dayMap.set(d, existing);
    }
    const dailyCompletion = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, completed: v.completed, created: v.created, score: Math.min(100, v.completed * 10) }));

    const mostProductiveDay = dailyCompletion.reduce((best, d) => (!best || d.completed > best.completed ? d : best), null as typeof dailyCompletion[0] | null);
    const score = Math.min(100, completionRate);

    res.json({
      month,
      year,
      totalTasksCreated: created,
      totalTasksCompleted: completedAll.length,
      completionRate,
      mostProductiveDay: mostProductiveDay?.date ?? null,
      monthlyProductivityScore: score,
      priorityBreakdown,
      categoryBreakdown,
      dailyCompletion,
    });
  } catch (err) {
    logger.error({ err }, "Monthly report error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

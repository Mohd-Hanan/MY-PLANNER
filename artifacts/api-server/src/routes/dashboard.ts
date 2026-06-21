import { Router } from "express";
import { db, tasksTable, schedulesTable, categoriesTable } from "@workspace/db";
import { eq, and, sql, count } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

router.get("/summary", async (req: AuthenticatedRequest, res) => {
  try {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    const allTasks = await db.select().from(tasksTable).where(eq(tasksTable.userId, req.userId!));
    const tasksDueToday = allTasks.filter((t) => t.dueDate === today && t.status !== "completed" && t.status !== "archived").length;
    const highPriority = allTasks.filter((t) => t.priority === "high" && t.status !== "completed" && t.status !== "archived").length;
    const pending = allTasks.filter((t) => t.status === "pending" || t.status === "in_progress").length;
    const total = allTasks.filter((t) => t.status !== "archived").length;

    const monthlyTasks = allTasks.filter((t) => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate + "T00:00:00");
      return d.getMonth() + 1 === month && d.getFullYear() === year;
    });
    const completedMonth = monthlyTasks.filter((t) => t.status === "completed").length;
    const monthlyRate = monthlyTasks.length > 0 ? Math.round((completedMonth / monthlyTasks.length) * 100) : 0;

    const upcoming = await db.select().from(schedulesTable)
      .where(and(
        eq(schedulesTable.userId, req.userId!),
        sql`${schedulesTable.date} >= ${today}`,
        eq(schedulesTable.completed, false)
      ));

    const streakDays = Math.min(7, completedMonth);

    res.json({
      tasksDueToday,
      highPriorityTasks: highPriority,
      completedThisMonth: completedMonth,
      monthlyCompletionRate: monthlyRate,
      upcomingEvents: upcoming.length,
      totalTasks: total,
      pendingTasks: pending,
      streakDays,
    });
  } catch (err) {
    logger.error({ err }, "Dashboard summary error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/productivity-trend", async (req: AuthenticatedRequest, res) => {
  try {
    const days: { date: string; completed: number; created: number; score: number }[] = [];
    const allTasks = await db.select().from(tasksTable).where(
      and(
        eq(tasksTable.userId, req.userId!),
        sql`${tasksTable.dueDate} >= (CURRENT_DATE - INTERVAL '30 days')::text`
      )
    );

    const dayMap = new Map<string, { completed: number; created: number }>();
    for (const t of allTasks) {
      if (!t.dueDate) continue;
      const d = t.dueDate;
      const existing = dayMap.get(d) ?? { completed: 0, created: 0 };
      existing.created++;
      if (t.status === "completed") existing.completed++;
      dayMap.set(d, existing);
    }

    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const data = dayMap.get(dateStr) ?? { completed: 0, created: 0 };
      days.push({ date: dateStr, completed: data.completed, created: data.created, score: Math.min(100, data.completed * 10) });
    }

    res.json(days);
  } catch (err) {
    logger.error({ err }, "Productivity trend error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/category-breakdown", async (req: AuthenticatedRequest, res) => {
  try {
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.userId, req.userId!));
    const taskCounts = await db
      .select({ categoryId: tasksTable.categoryId, count: count() })
      .from(tasksTable)
      .where(and(eq(tasksTable.userId, req.userId!), sql`${tasksTable.status} != 'archived'`))
      .groupBy(tasksTable.categoryId);

    const countMap = new Map(taskCounts.map((c) => [c.categoryId, Number(c.count)]));
    const catMap = new Map(categories.map((c) => [c.id, c]));

    const result: { categoryId: number | null; categoryName: string; count: number; color: string | null }[] = [];
    for (const [catId, cnt] of countMap.entries()) {
      const cat = catId ? catMap.get(catId) : null;
      result.push({
        categoryId: catId,
        categoryName: cat?.name ?? "Uncategorized",
        count: cnt,
        color: cat?.color ?? null,
      });
    }

    res.json(result.sort((a, b) => b.count - a.count));
  } catch (err) {
    logger.error({ err }, "Category breakdown error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

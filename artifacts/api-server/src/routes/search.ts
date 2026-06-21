import { Router } from "express";
import { db, tasksTable, schedulesTable, categoriesTable } from "@workspace/db";
import { eq, and, or, ilike } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

router.get("/", async (req: AuthenticatedRequest, res) => {
  const q = (req.query.q as string)?.trim();
  if (!q) {
    res.json({ tasks: [], schedules: [], total: 0 });
    return;
  }

  try {
    const pattern = `%${q}%`;
    const [tasks, schedules, categories] = await Promise.all([
      db.select().from(tasksTable).where(
        and(
          eq(tasksTable.userId, req.userId!),
          or(ilike(tasksTable.title, pattern), ilike(tasksTable.description ?? tasksTable.title, pattern), ilike(tasksTable.tags, pattern))
        )
      ).limit(20),
      db.select().from(schedulesTable).where(
        and(
          eq(schedulesTable.userId, req.userId!),
          or(ilike(schedulesTable.title, pattern), ilike(schedulesTable.notes ?? schedulesTable.title, pattern))
        )
      ).limit(20),
      db.select().from(categoriesTable).where(eq(categoriesTable.userId, req.userId!)),
    ]);

    const catMap = new Map(categories.map((c) => [c.id, c]));
    const enrichedTasks = tasks.map((t) => ({
      ...t,
      categoryName: t.categoryId ? (catMap.get(t.categoryId)?.name ?? null) : null,
    }));

    res.json({ tasks: enrichedTasks, schedules, total: enrichedTasks.length + schedules.length });
  } catch (err) {
    logger.error({ err }, "Search error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

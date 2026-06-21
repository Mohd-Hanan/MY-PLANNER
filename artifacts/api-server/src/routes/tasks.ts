import { Router } from "express";
import { db, tasksTable, categoriesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

async function enrichTasks(tasks: (typeof tasksTable.$inferSelect)[], userId: number) {
  if (tasks.length === 0) return [];
  const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.userId, userId));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  return tasks.map((t) => ({
    ...t,
    categoryName: t.categoryId ? (catMap.get(t.categoryId)?.name ?? null) : null,
  }));
}

router.get("/", async (req: AuthenticatedRequest, res) => {
  const { priority, status, categoryId, date, month, year } = req.query as Record<string, string>;
  try {
    const conditions: ReturnType<typeof eq>[] = [eq(tasksTable.userId, req.userId!)];
    if (priority) conditions.push(eq(tasksTable.priority, priority));
    if (status) conditions.push(eq(tasksTable.status, status));
    if (categoryId) conditions.push(eq(tasksTable.categoryId, parseInt(categoryId)));
    if (date) conditions.push(eq(tasksTable.dueDate, date));
    if (month && year) {
      const tasks2 = await db.select().from(tasksTable)
        .where(and(...conditions, sql`EXTRACT(MONTH FROM ${tasksTable.dueDate}::date) = ${parseInt(month)} AND EXTRACT(YEAR FROM ${tasksTable.dueDate}::date) = ${parseInt(year)}`))
        .orderBy(tasksTable.createdAt);
      res.json(await enrichTasks(tasks2, req.userId!));
      return;
    }
    const tasks = await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt);
    res.json(await enrichTasks(tasks, req.userId!));
  } catch (err) {
    logger.error({ err }, "Get tasks error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthenticatedRequest, res) => {
  const { title, description, dueDate, priority, status, categoryId, tags, color } = req.body as {
    title?: string;
    description?: string;
    dueDate?: string;
    priority?: string;
    status?: string;
    categoryId?: number;
    tags?: string;
    color?: string;
  };

  if (!title || title.trim().length === 0) {
    res.status(400).json({ error: "Title is required" });
    return;
  }

  try {
    const [task] = await db.insert(tasksTable).values({
      userId: req.userId!,
      title: title.trim(),
      description,
      dueDate,
      priority: (priority as "high" | "medium" | "low") ?? "medium",
      status: (status as "pending" | "in_progress" | "completed") ?? "pending",
      categoryId,
      tags: tags ?? "",
      color,
    }).returning();
    const [enriched] = await enrichTasks([task], req.userId!);
    res.status(201).json(enriched);
  } catch (err) {
    logger.error({ err }, "Create task error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    const [task] = await db.select().from(tasksTable)
      .where(and(eq(tasksTable.id, id), eq(tasksTable.userId, req.userId!)))
      .limit(1);
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    const [enriched] = await enrichTasks([task], req.userId!);
    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Get task error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  const { title, description, dueDate, priority, status, categoryId, tags, color } = req.body as {
    title?: string;
    description?: string;
    dueDate?: string;
    priority?: string;
    status?: string;
    categoryId?: number | null;
    tags?: string;
    color?: string;
  };

  try {
    const updates: Partial<typeof tasksTable.$inferInsert> = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (dueDate !== undefined) updates.dueDate = dueDate;
    if (priority !== undefined) updates.priority = priority;
    if (status !== undefined) updates.status = status;
    if (categoryId !== undefined) updates.categoryId = categoryId ?? undefined;
    if (tags !== undefined) updates.tags = tags;
    if (color !== undefined) updates.color = color;

    const [task] = await db.update(tasksTable).set(updates)
      .where(and(eq(tasksTable.id, id), eq(tasksTable.userId, req.userId!)))
      .returning();
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    const [enriched] = await enrichTasks([task], req.userId!);
    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Update task error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    await db.delete(tasksTable).where(and(eq(tasksTable.id, id), eq(tasksTable.userId, req.userId!)));
    res.json({ message: "Task deleted" });
  } catch (err) {
    logger.error({ err }, "Delete task error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/complete", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    const [task] = await db.update(tasksTable)
      .set({ status: "completed", completedAt: new Date() })
      .where(and(eq(tasksTable.id, id), eq(tasksTable.userId, req.userId!)))
      .returning();
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    const [enriched] = await enrichTasks([task], req.userId!);
    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Complete task error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id/archive", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    const [task] = await db.update(tasksTable)
      .set({ status: "archived" })
      .where(and(eq(tasksTable.id, id), eq(tasksTable.userId, req.userId!)))
      .returning();
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    const [enriched] = await enrichTasks([task], req.userId!);
    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Archive task error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

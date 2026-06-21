import { Router } from "express";
import { db, categoriesTable, tasksTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
router.use(requireAuth);

async function withTaskCount(categories: (typeof categoriesTable.$inferSelect)[], userId: number) {
  const counts = await db
    .select({ categoryId: tasksTable.categoryId, count: count() })
    .from(tasksTable)
    .where(eq(tasksTable.userId, userId))
    .groupBy(tasksTable.categoryId);
  const countMap = new Map(counts.map((c) => [c.categoryId, Number(c.count)]));
  return categories.map((cat) => ({ ...cat, taskCount: countMap.get(cat.id) ?? 0 }));
}

router.get("/", async (req: AuthenticatedRequest, res) => {
  try {
    const cats = await db.select().from(categoriesTable)
      .where(eq(categoriesTable.userId, req.userId!))
      .orderBy(categoriesTable.name);
    res.json(await withTaskCount(cats, req.userId!));
  } catch (err) {
    logger.error({ err }, "Get categories error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthenticatedRequest, res) => {
  const { name, color } = req.body as { name?: string; color?: string };
  if (!name || name.trim().length === 0) {
    res.status(400).json({ error: "Name is required" });
    return;
  }
  try {
    const [cat] = await db.insert(categoriesTable)
      .values({ userId: req.userId!, name: name.trim(), color })
      .returning();
    res.status(201).json({ ...cat, taskCount: 0 });
  } catch (err) {
    logger.error({ err }, "Create category error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  const { name, color } = req.body as { name?: string; color?: string };
  try {
    const updates: Partial<typeof categoriesTable.$inferInsert> = {};
    if (name) updates.name = name.trim();
    if (color !== undefined) updates.color = color;
    const [cat] = await db.update(categoriesTable).set(updates)
      .where(and(eq(categoriesTable.id, id), eq(categoriesTable.userId, req.userId!)))
      .returning();
    if (!cat) { res.status(404).json({ error: "Category not found" }); return; }
    const [enriched] = await withTaskCount([cat], req.userId!);
    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Update category error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const id = parseInt(String(req.params.id));
  try {
    await db.delete(categoriesTable)
      .where(and(eq(categoriesTable.id, id), eq(categoriesTable.userId, req.userId!)));
    res.json({ message: "Category deleted" });
  } catch (err) {
    logger.error({ err }, "Delete category error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

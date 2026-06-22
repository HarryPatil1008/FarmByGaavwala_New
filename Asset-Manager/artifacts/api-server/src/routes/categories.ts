import { Router } from "express";
import { db, categoriesTable } from "@workspace/db";

const router = Router();

router.get("/categories", async (_req, res): Promise<void> => {
  const cats = await db.select().from(categoriesTable);
  res.json(
    cats.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description ?? null,
      emoji: c.emoji ?? null,
    }))
  );
});

router.get("/categories/:slug", async (req, res): Promise<void> => {
  const { eq } = await import("drizzle-orm");
  const [cat] = await db
    .select()
    .from(categoriesTable)
    .where(eq(categoriesTable.slug, req.params.slug))
    .limit(1);
  if (!cat) { res.status(404).json({ error: "Category not found" }); return; }
  res.json({ id: cat.id, name: cat.name, slug: cat.slug, description: cat.description ?? null, emoji: cat.emoji ?? null });
});

export default router;

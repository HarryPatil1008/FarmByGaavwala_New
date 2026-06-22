import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, contactMessagesTable } from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";
import { notifyNewContactMessage } from "../services/notify.js";

const router = Router();

router.post("/contact", async (req, res): Promise<void> => {
  const parsed = z.object({
    name: z.string().min(1).max(100),
    email: z.string().email().max(200),
    phone: z.string().max(20).optional().nullable(),
    message: z.string().min(1).max(2000),
  }).safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const [msg] = await db.insert(contactMessagesTable).values({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone ?? null,
    message: parsed.data.message,
  }).returning();

  notifyNewContactMessage({ name: msg.name, email: msg.email, phone: msg.phone ?? null, message: msg.message, messageId: msg.id }).catch(() => {});

  res.status(201).json({ success: true, id: msg.id });
});

router.get("/admin/messages", authenticate, requireAdmin, async (_req, res): Promise<void> => {
  const messages = await db.select().from(contactMessagesTable).orderBy(desc(contactMessagesTable.createdAt));
  res.json(messages);
});

router.patch("/admin/messages/:id/read", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.update(contactMessagesTable).set({ read: true }).where(eq(contactMessagesTable.id, id));
  res.json({ success: true });
});

router.delete("/admin/messages/:id", authenticate, requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(contactMessagesTable).where(eq(contactMessagesTable.id, id));
  res.json({ success: true });
});

export default router;

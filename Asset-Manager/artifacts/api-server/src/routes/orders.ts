import { Router } from "express";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, cartTable, cartItemsTable, ordersTable, orderItemsTable, productsTable, couponsTable, couponUsagesTable } from "@workspace/db";
import { authenticate } from "../middlewares/authenticate.js";
import { validateCoupon } from "./coupons.js";

const router = Router();

const shippingSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(1),
  line1: z.string().min(1),
  line2: z.string().nullable().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  pincode: z.string().min(1),
});

const orderInputSchema = z.object({
  shippingAddress: shippingSchema,
  paymentMethod: z.string(),
  notes: z.string().optional(),
  couponCode: z.string().optional().nullable(),
});

export async function buildOrderResponse(order: typeof ordersTable.$inferSelect) {
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
  const o = order as typeof ordersTable.$inferSelect & { discount_amount?: number; coupon_code?: string };
  return {
    id: order.id,
    userId: order.userId,
    status: order.status,
    subtotal: order.subtotal,
    discountAmount: (o as Record<string, unknown>).discountAmount as number ?? 0,
    couponCode: (o as Record<string, unknown>).couponCode as string ?? null,
    total: order.total,
    shippingAddress: order.shippingAddress as { name: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string },
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    razorpayOrderId: order.razorpayOrderId ?? null,
    razorpayPaymentId: order.razorpayPaymentId ?? null,
    notes: order.notes ?? null,
    items: items.map((i) => ({
      id: i.id,
      orderId: i.orderId,
      productId: i.productId,
      quantity: i.quantity,
      price: i.price,
      name: i.name,
      emoji: i.emoji ?? null,
      size: i.size ?? "100g",
    })),
    createdAt: order.createdAt.toISOString(),
  };
}

router.get("/orders", authenticate, async (req, res): Promise<void> => {
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.userId, req.user!.userId));
  res.json(await Promise.all(orders.map(buildOrderResponse)));
});

router.post("/orders", authenticate, async (req, res): Promise<void> => {
  const parsed = orderInputSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  const [cart] = await db.select().from(cartTable).where(eq(cartTable.userId, req.user!.userId)).limit(1);
  if (!cart) { res.status(400).json({ error: "Cart is empty" }); return; }

  const cartItems = await db.select().from(cartItemsTable).where(eq(cartItemsTable.cartId, cart.id));
  if (cartItems.length === 0) { res.status(400).json({ error: "Cart is empty" }); return; }

  const productIds = cartItems.map((i) => i.productId);
  const products = await db.select().from(productsTable).where(inArray(productsTable.id, productIds));
  const productMap = new Map(products.map((p) => [p.id, p]));

  type SzV = { price: number; stock: number };
  const stockErrors: string[] = [];
  for (const item of cartItems) {
    const p = productMap.get(item.productId);
    if (!p) { stockErrors.push(`Product #${item.productId} not found`); continue; }
    const szMap = p.sizes as Record<string, SzV | number> | null;
    const szEntry = szMap?.[item.size ?? "100g"];
    const sizeStock = szEntry != null ? (typeof szEntry === "object" ? szEntry.stock : p.stock) : p.stock;
    if (sizeStock === 0) { stockErrors.push(`"${p.name}" (${item.size ?? "100g"}) is out of stock`); continue; }
    if (item.quantity > sizeStock) { stockErrors.push(`Only ${sizeStock} unit(s) of "${p.name}" (${item.size ?? "100g"}) available`); }
  }
  if (stockErrors.length > 0) { res.status(400).json({ error: "Some items are unavailable", stockErrors }); return; }

  let subtotal = 0;
  const lineItems = cartItems.map((item) => {
    const p = productMap.get(item.productId)!;
    const szMap = p.sizes as Record<string, SzV | number> | null;
    const szEntry = szMap?.[item.size ?? "100g"];
    const sizePrice = szEntry != null ? (typeof szEntry === "object" ? szEntry.price : szEntry) : p.price;
    const effectivePrice = item.isFree ? 0 : sizePrice;
    subtotal += effectivePrice * item.quantity;
    return { productId: item.productId, quantity: item.quantity, price: effectivePrice, name: p.name, emoji: p.emoji ?? undefined, size: item.size ?? "100g" };
  });

  const { shippingAddress, paymentMethod, notes, couponCode } = parsed.data;

  let discountAmount = 0;
  let appliedCoupon: typeof couponsTable.$inferSelect | null = null;

  if (couponCode) {
    const validation = await validateCoupon(couponCode, req.user!.userId, subtotal);
    if (!validation.valid) { res.status(400).json({ error: validation.error }); return; }
    discountAmount = validation.discountAmount;
    appliedCoupon = validation.coupon;
  }

  const total = Math.max(0, subtotal - discountAmount);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [order] = await db.insert(ordersTable).values({
    userId: req.user!.userId,
    subtotal,
    total,
    shippingAddress,
    paymentMethod,
    paymentStatus: "pending",
    notes,
    ...(discountAmount > 0 ? { discountAmount, couponCode: couponCode!.toUpperCase() } : {}),
  } as any).returning();

  await db.insert(orderItemsTable).values(lineItems.map((item) => ({ orderId: order.id, ...item })));

  // Decrement per-size stock and total stock for each ordered product
  for (const item of cartItems) {
    const sz = item.size ?? "100g";
    await db.execute(sql`
      UPDATE products
      SET
        sizes = jsonb_set(
          sizes,
          ${`{${sz},stock}`}::text[],
          to_jsonb(GREATEST(0, COALESCE((sizes->${sz}->>'stock')::int, 0) - ${item.quantity}))
        ),
        stock = GREATEST(0, stock - ${item.quantity})
      WHERE id = ${item.productId}
    `);
  }

  await db.delete(cartItemsTable).where(eq(cartItemsTable.cartId, cart.id));

  if (appliedCoupon && discountAmount > 0) {
    await db.insert(couponUsagesTable).values({ couponId: appliedCoupon.id, userId: req.user!.userId, orderId: order.id, discountAmount });
    await db.update(couponsTable).set({ usedCount: appliedCoupon.usedCount + 1 }).where(eq(couponsTable.id, appliedCoupon.id));
  }

  res.status(201).json(await buildOrderResponse(order));
});

router.get("/orders/:id", authenticate, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const [order] = await db.select().from(ordersTable).where(and(eq(ordersTable.id, id), eq(ordersTable.userId, req.user!.userId))).limit(1);
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  res.json(await buildOrderResponse(order));
});

router.post("/orders/:id/cancel", authenticate, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(404).json({ error: "Not found" }); return; }
  const [order] = await db.select().from(ordersTable).where(and(eq(ordersTable.id, id), eq(ordersTable.userId, req.user!.userId))).limit(1);
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  if (!["pending", "confirmed"].includes(order.status)) { res.status(400).json({ error: "Cannot cancel this order" }); return; }
  const [updated] = await db.update(ordersTable).set({ status: "cancelled" }).where(eq(ordersTable.id, id)).returning();
  res.json(await buildOrderResponse(updated));
});

export default router;

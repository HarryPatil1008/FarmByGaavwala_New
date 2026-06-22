import { Router } from "express";
import { and, eq, inArray, gte, lte, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, cartTable, cartItemsTable, productsTable, offersTable, offerProductsTable } from "@workspace/db";
import { authenticate } from "../middlewares/authenticate.js";
import { formatProduct } from "./products.js";

const router = Router();

async function getOrCreateCart(userId: number) {
  const [existing] = await db.select().from(cartTable).where(eq(cartTable.userId, userId)).limit(1);
  if (existing) return existing;
  const [cart] = await db.insert(cartTable).values({ userId }).returning();
  return cart;
}

async function buildCartResponse(cart: typeof cartTable.$inferSelect) {
  const items = await db.select().from(cartItemsTable).where(eq(cartItemsTable.cartId, cart.id));
  const productIds = items.map((i) => i.productId);
  const products =
    productIds.length > 0
      ? await db.select().from(productsTable).where(inArray(productsTable.id, productIds))
      : [];
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Fetch offers referenced by any cart items
  const rawOfferIds = items.map((i) => i.offerId).filter((id): id is number => id != null);
  const uniqueOfferIds = [...new Set(rawOfferIds)];
  const offers =
    uniqueOfferIds.length > 0
      ? await db.select().from(offersTable).where(inArray(offersTable.id, uniqueOfferIds))
      : [];
  const offerMap = new Map(offers.map((o) => [o.id, o]));

  // Group items by offerId
  const offerGroups = new Map<number, typeof items>();
  const regularItems: typeof items = [];
  for (const item of items) {
    if (item.offerId != null) {
      const group = offerGroups.get(item.offerId) ?? [];
      group.push(item);
      offerGroups.set(item.offerId, group);
    } else {
      regularItems.push(item);
    }
  }

  let total = 0;

  // Regular items: size-specific price × quantity (free items = ₹0)
  for (const item of regularItems) {
    const p = productMap.get(item.productId);
    if (p && !item.isFree) {
      const sizes = p.sizes as Record<string, { price: number; stock: number } | number> | null;
      const sv = sizes?.[item.size ?? "100g"];
      const sizePrice = sv != null ? (typeof sv === "object" ? sv.price : sv) : p.price;
      total += sizePrice * item.quantity;
    }
  }

  // Offer groups: use offerPrice if set, otherwise sum non-free items
  const offerSummaries: {
    offerId: number;
    offerName: string;
    offerType: string;
    offerPrice: number;
    individualTotal: number;
    savings: number;
  }[] = [];

  for (const [offerId, groupItems] of offerGroups) {
    const offer = offerMap.get(offerId);
    const nonFreeItems = groupItems.filter((i) => !i.isFree);
    const individualTotal = nonFreeItems.reduce((sum, item) => {
      const p = productMap.get(item.productId);
      if (!p) return sum;
      const sizes = p.sizes as Record<string, { price: number; stock: number } | number> | null;
      const sv = sizes?.[item.size ?? "100g"];
      const sizePrice = sv != null ? (typeof sv === "object" ? sv.price : sv) : p.price;
      return sum + sizePrice * item.quantity;
    }, 0);

    const offerPrice = offer?.offerPrice ?? individualTotal;
    const savings = Math.max(0, individualTotal - offerPrice);

    total += offerPrice;

    offerSummaries.push({
      offerId,
      offerName: offer?.name ?? "Combo Offer",
      offerType: offer?.offerType ?? "combo",
      offerPrice,
      individualTotal,
      savings,
    });
  }

  const enriched = items.map((item) => {
    const p = productMap.get(item.productId);
    return {
      id: item.id,
      cartId: item.cartId,
      productId: item.productId,
      quantity: item.quantity,
      isFree: item.isFree,
      offerId: item.offerId ?? null,
      size: item.size ?? "100g",
      product: p ? formatProduct(p) : null,
    };
  });

  return { id: cart.id, userId: cart.userId, items: enriched, total, offerSummaries };
}

export { getOrCreateCart, buildCartResponse };

router.get("/cart", authenticate, async (req, res): Promise<void> => {
  const cart = await getOrCreateCart(req.user!.userId);
  res.json(await buildCartResponse(cart));
});

const addItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1),
  isFree: z.boolean().optional().default(false),
  offerId: z.number().int().optional().nullable(),
  size: z.enum(["100g", "200g", "500g", "1000g"]).optional().default("100g"),
});

router.post("/cart/items", authenticate, async (req, res): Promise<void> => {
  const parsed = addItemSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }
  const { productId, quantity, isFree, offerId, size } = parsed.data;

  const [product] = await db.select({ stock: productsTable.stock, sizes: productsTable.sizes, active: productsTable.active, name: productsTable.name }).from(productsTable).where(eq(productsTable.id, productId)).limit(1);
  if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  if (!product.active) { res.status(400).json({ error: "Product is not available" }); return; }

  const sizesMap = product.sizes as Record<string, { price: number; stock: number } | number> | null;
  const sv = sizesMap?.[size];
  const sizeStock = sv != null ? (typeof sv === "object" ? sv.stock : product.stock) : product.stock;
  if (sizeStock === 0) { res.status(400).json({ error: `This product is out of stock in size ${size}` }); return; }

  const cart = await getOrCreateCart(req.user!.userId);

  const [existing] = await db
    .select()
    .from(cartItemsTable)
    .where(and(eq(cartItemsTable.cartId, cart.id), eq(cartItemsTable.productId, productId), eq(cartItemsTable.size, size)))
    .limit(1);

  const newQty = existing ? existing.quantity + quantity : quantity;
  if (newQty > sizeStock) {
    res.status(400).json({ error: `Only ${sizeStock} units available for ${product.name} (${size})` });
    return;
  }

  if (existing) {
    await db.update(cartItemsTable).set({ quantity: newQty, isFree: isFree ?? existing.isFree, offerId: offerId ?? existing.offerId }).where(eq(cartItemsTable.id, existing.id));
  } else {
    await db.insert(cartItemsTable).values({ cartId: cart.id, productId, quantity, isFree: isFree ?? false, offerId: offerId ?? null, size });
  }
  res.json(await buildCartResponse(cart));
});

// ─── Add entire offer to cart ─────────────────────────────────────────────────
router.post("/cart/offer/:offerId", authenticate, async (req, res): Promise<void> => {
  const offerId = parseInt(String(req.params.offerId));
  if (isNaN(offerId)) { res.status(400).json({ error: "Invalid offer ID" }); return; }

  const now = new Date();
  const [offer] = await db
    .select()
    .from(offersTable)
    .where(
      and(
        eq(offersTable.id, offerId),
        eq(offersTable.active, true),
        or(isNull(offersTable.startsAt), lte(offersTable.startsAt, now)),
        or(isNull(offersTable.endsAt), gte(offersTable.endsAt, now))
      )
    )
    .limit(1);

  if (!offer) { res.status(404).json({ error: "Offer not found or no longer active" }); return; }

  const offerProducts = await db
    .select({ productId: offerProductsTable.productId, quantity: offerProductsTable.quantity, role: offerProductsTable.role })
    .from(offerProductsTable)
    .where(eq(offerProductsTable.offerId, offerId));

  if (offerProducts.length === 0) { res.status(400).json({ error: "This offer has no products configured" }); return; }

  const productIds = offerProducts.map((p) => p.productId);
  const products = await db
    .select({ id: productsTable.id, stock: productsTable.stock, active: productsTable.active, name: productsTable.name })
    .from(productsTable)
    .where(inArray(productsTable.id, productIds));
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Stock check
  const errors: string[] = [];
  for (const op of offerProducts) {
    const p = productMap.get(op.productId);
    if (!p) { errors.push(`A product in this offer is no longer available`); continue; }
    if (!p.active) { errors.push(`"${p.name}" is not available`); continue; }
    if (p.stock === 0) { errors.push(`"${p.name}" is out of stock`); continue; }
    if (op.quantity > p.stock) { errors.push(`Only ${p.stock} unit(s) of "${p.name}" available`); }
  }
  if (errors.length > 0) { res.status(400).json({ error: errors[0], errors }); return; }

  const cart = await getOrCreateCart(req.user!.userId);

  // Remove existing items for this offer to avoid duplication on re-add
  await db.delete(cartItemsTable).where(
    and(eq(cartItemsTable.cartId, cart.id), eq(cartItemsTable.offerId, offerId))
  );

  // Insert fresh offer items
  for (const op of offerProducts) {
    await db.insert(cartItemsTable).values({
      cartId: cart.id,
      productId: op.productId,
      quantity: op.quantity,
      isFree: op.role === "free",
      offerId,
    });
  }

  res.json(await buildCartResponse(cart));
});

router.put("/cart/items/:id", authenticate, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  const parsed = z.object({ quantity: z.number().int().min(1) }).safeParse(req.body);
  if (isNaN(id) || !parsed.success) { res.status(400).json({ error: "Invalid input" }); return; }

  const cart = await getOrCreateCart(req.user!.userId);
  const [item] = await db.select().from(cartItemsTable).where(and(eq(cartItemsTable.id, id), eq(cartItemsTable.cartId, cart.id))).limit(1);
  if (!item) { res.status(404).json({ error: "Cart item not found" }); return; }

  // Offer items have fixed quantities — don't allow quantity changes on non-free offer items
  if (item.offerId != null && !item.isFree) {
    res.json(await buildCartResponse(cart));
    return;
  }

  const [product] = await db.select({ stock: productsTable.stock, sizes: productsTable.sizes, name: productsTable.name }).from(productsTable).where(eq(productsTable.id, item.productId)).limit(1);
  if (product) {
    const sizesMap = product.sizes as Record<string, { price: number; stock: number }> | null;
    const sz = (item.size as string | null) ?? "100g";
    const sizeStock = sizesMap?.[sz]?.stock ?? product.stock;
    if (parsed.data.quantity > sizeStock) {
      res.status(400).json({ error: `Only ${sizeStock} units available for ${product.name} (${sz})` });
      return;
    }
  }

  await db.update(cartItemsTable).set({ quantity: parsed.data.quantity }).where(eq(cartItemsTable.id, id));
  res.json(await buildCartResponse(cart));
});

router.delete("/cart/items/:id", authenticate, async (req, res): Promise<void> => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ error: "Invalid input" }); return; }

  const cart = await getOrCreateCart(req.user!.userId);

  // Fetch the item first so we can cascade-remove offer siblings if needed
  const [item] = await db
    .select()
    .from(cartItemsTable)
    .where(and(eq(cartItemsTable.id, id), eq(cartItemsTable.cartId, cart.id)))
    .limit(1);

  if (!item) { res.status(404).json({ error: "Cart item not found" }); return; }

  if (item.offerId != null && !item.isFree) {
    // Removing a required offer item → remove the entire offer group
    // (free product can't stay without its qualifying purchase)
    await db.delete(cartItemsTable).where(
      and(eq(cartItemsTable.cartId, cart.id), eq(cartItemsTable.offerId, item.offerId))
    );
  } else {
    await db.delete(cartItemsTable).where(and(eq(cartItemsTable.id, id), eq(cartItemsTable.cartId, cart.id)));
  }

  res.json(await buildCartResponse(cart));
});

router.delete("/cart", authenticate, async (req, res): Promise<void> => {
  const cart = await getOrCreateCart(req.user!.userId);
  await db.delete(cartItemsTable).where(eq(cartItemsTable.cartId, cart.id));
  res.status(204).send();
});

export default router;

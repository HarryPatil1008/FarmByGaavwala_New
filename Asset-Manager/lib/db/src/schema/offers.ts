import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const offersTable = pgTable("offers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  image: text("image"),
  offerType: text("offer_type").notNull().default("combo"),
  offerPrice: integer("offer_price"),
  originalPrice: integer("original_price"),
  discountPercent: integer("discount_percent"),
  minQty: integer("min_qty").default(1),
  bundleSize: integer("bundle_size"),
  eligibleCategoryIds: jsonb("eligible_category_ids").$type<number[]>().default([]),
  buyQty: integer("buy_qty"),
  getQty: integer("get_qty"),
  announcementText: text("announcement_text"),
  active: boolean("active").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const offerProductsTable = pgTable("offer_products", {
  id: serial("id").primaryKey(),
  offerId: integer("offer_id").notNull(),
  productId: integer("product_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
  role: text("role").notNull().default("included"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const announcementsTable = pgTable("announcements", {
  id: serial("id").primaryKey(),
  message: text("message").notNull(),
  emoji: text("emoji").default("🌿"),
  link: text("link"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Offer = typeof offersTable.$inferSelect;
export type OfferProduct = typeof offerProductsTable.$inferSelect;
export type Announcement = typeof announcementsTable.$inferSelect;

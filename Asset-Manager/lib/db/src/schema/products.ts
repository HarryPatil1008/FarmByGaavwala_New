import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  price: integer("price").notNull(),
  originalPrice: integer("original_price"),
  sizes: jsonb("sizes").$type<Record<string, { price: number; stock: number }>>().notNull().default({ "100g": { price: 0, stock: 0 }, "200g": { price: 0, stock: 0 }, "500g": { price: 0, stock: 0 }, "1000g": { price: 0, stock: 0 } }),
  stock: integer("stock").notNull().default(100),
  categoryId: integer("category_id"),
  rating: integer("rating").notNull().default(45),
  reviewCount: integer("review_count").notNull().default(0),
  images: text("images").array().notNull().default([]),
  badge: text("badge"),
  emoji: text("emoji"),
  featured: boolean("featured").notNull().default(false),
  active: boolean("active").notNull().default(true),
  shelfLifeDays: integer("shelf_life_days"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertProductSchema = createInsertSchema(productsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;

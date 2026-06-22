import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const inventoryBatchesTable = pgTable("inventory_batches", {
  id: serial("id").primaryKey(),
  batchNumber: text("batch_number").notNull().unique(),
  productId: integer("product_id").notNull(),
  manufacturingDate: timestamp("manufacturing_date", { withTimezone: true }).notNull(),
  expiryDate: timestamp("expiry_date", { withTimezone: true }),
  quantity: integer("quantity").notNull().default(0),
  currentStock: integer("current_stock").notNull().default(0),
  size: text("size").notNull().default("100g"),
  flavor: text("flavor"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type InventoryBatch = typeof inventoryBatchesTable.$inferSelect;
export type InsertInventoryBatch = typeof inventoryBatchesTable.$inferInsert;

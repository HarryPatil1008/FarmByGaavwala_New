import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const inventoryHistoryTable = pgTable("inventory_history", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  productName: text("product_name"),
  size: text("size").notNull(),
  action: text("action").notNull(),
  quantity: integer("quantity").notNull(),
  beforeStock: integer("before_stock").notNull(),
  afterStock: integer("after_stock").notNull(),
  notes: text("notes"),
  adminUserId: integer("admin_user_id"),
  adminEmail: text("admin_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type InventoryHistory = typeof inventoryHistoryTable.$inferSelect;
export type InsertInventoryHistory = typeof inventoryHistoryTable.$inferInsert;

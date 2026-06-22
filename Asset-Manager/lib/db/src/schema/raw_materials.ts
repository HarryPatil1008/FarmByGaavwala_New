import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const rawMaterialsTable = pgTable("raw_materials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category"),
  unit: text("unit").notNull().default("kg"),
  currentStock: integer("current_stock").notNull().default(0),
  minStockLevel: integer("min_stock_level").notNull().default(0),
  vendorId: integer("vendor_id"),
  costPrice: integer("cost_price").notNull().default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const rawMaterialPurchasesTable = pgTable("raw_material_purchases", {
  id: serial("id").primaryKey(),
  materialId: integer("material_id").notNull(),
  vendorId: integer("vendor_id"),
  invoiceNumber: text("invoice_number"),
  purchaseDate: timestamp("purchase_date", { withTimezone: true }).notNull().defaultNow(),
  quantityPurchased: integer("quantity_purchased").notNull(),
  unitPrice: integer("unit_price").notNull(),
  totalAmount: integer("total_amount").notNull(),
  gstAmount: integer("gst_amount").notNull().default(0),
  finalAmount: integer("final_amount").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type RawMaterial = typeof rawMaterialsTable.$inferSelect;
export type InsertRawMaterial = typeof rawMaterialsTable.$inferInsert;
export type RawMaterialPurchase = typeof rawMaterialPurchasesTable.$inferSelect;
export type InsertRawMaterialPurchase = typeof rawMaterialPurchasesTable.$inferInsert;

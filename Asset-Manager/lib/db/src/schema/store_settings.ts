import { pgTable, serial, varchar, text, timestamp } from "drizzle-orm/pg-core";

export const storeSettingsTable = pgTable("store_settings", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 128 }).notNull().unique(),
  value: text("value"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type StoreSetting = typeof storeSettingsTable.$inferSelect;
export type InsertStoreSetting = typeof storeSettingsTable.$inferInsert;

export const SETTING_DEFAULTS: Record<string, string> = {
  store_name: "Farm By Gaavwala",
  store_email: "hello@farmgaavwala.com",
  whatsapp_number: "+91 98765 43210",
  store_address: "123 Farm Road, Rural India",
  free_delivery_above: "999",
  standard_delivery_charge: "49",
  express_delivery_charge: "99",
  cod_enabled: "true",
  razorpay_enabled: "true",
  // Contact Information
  phone_number: "",
  support_email: "",
  city: "",
  state: "",
  pincode: "",
  google_maps_url: "",
  // Social Media
  facebook_url: "",
  instagram_url: "",
  youtube_url: "",
  twitter_url: "",
  linkedin_url: "",
  whatsapp_chat_url: "",
  // Visibility toggles
  show_phone: "true",
  show_whatsapp: "true",
  show_email: "true",
  show_address: "true",
};

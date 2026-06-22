import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  boolean,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reviewsTable = pgTable("reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  userId: integer("user_id").notNull(),
  rating: integer("rating").notNull(),
  title: text("title"),
  comment: text("comment"),
  status: text("status").notNull().default("pending"),
  verifiedPurchase: boolean("verified_purchase").notNull().default(false),
  mediaUrls: text("media_urls").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const reviewVotesTable = pgTable(
  "review_votes",
  {
    id: serial("id").primaryKey(),
    reviewId: integer("review_id").notNull(),
    userId: integer("user_id").notNull(),
    vote: text("vote").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("review_votes_unique").on(t.reviewId, t.userId)],
);

export const reviewRepliesTable = pgTable("review_replies", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull(),
  adminId: integer("admin_id").notNull(),
  reply: text("reply").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviewReportsTable = pgTable("review_reports", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull(),
  userId: integer("user_id").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const questionsTable = pgTable("questions", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  userId: integer("user_id").notNull(),
  question: text("question").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const questionAnswersTable = pgTable("question_answers", {
  id: serial("id").primaryKey(),
  questionId: integer("question_id").notNull(),
  userId: integer("user_id").notNull(),
  answer: text("answer").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  helpfulCount: integer("helpful_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReviewSchema = createInsertSchema(reviewsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Review = typeof reviewsTable.$inferSelect;
export type ReviewVote = typeof reviewVotesTable.$inferSelect;
export type ReviewReply = typeof reviewRepliesTable.$inferSelect;
export type ReviewReport = typeof reviewReportsTable.$inferSelect;
export type Question = typeof questionsTable.$inferSelect;
export type QuestionAnswer = typeof questionAnswersTable.$inferSelect;

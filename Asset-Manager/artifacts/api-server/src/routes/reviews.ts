import { Router } from "express";
import {
  and,
  eq,
  desc,
  asc,
  avg,
  count,
  sql,
  inArray,
} from "drizzle-orm";
import { z } from "zod";
import { notifyNewQuestion } from "../services/notify.js";
import {
  db,
  reviewsTable,
  reviewVotesTable,
  reviewRepliesTable,
  reviewReportsTable,
  questionsTable,
  questionAnswersTable,
  usersTable,
  productsTable,
  ordersTable,
  orderItemsTable,
} from "@workspace/db";
import { authenticate, requireAdmin } from "../middlewares/authenticate.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REVIEW_UPLOADS_DIR = path.resolve(process.cwd(), "uploads/reviews");
fs.mkdirSync(REVIEW_UPLOADS_DIR, { recursive: true });

const reviewMediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, REVIEW_UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".jpg";
    cb(null, `review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const reviewUpload = multer({
  storage: reviewMediaStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image and video files are allowed"));
    }
  },
});

const router = Router();

// Recompute and persist product rating from approved reviews only
async function updateProductRating(productId: number) {
  const [stats] = await db
    .select({
      avgRating: avg(reviewsTable.rating),
      total: count(reviewsTable.id),
    })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.productId, productId),
        eq(reviewsTable.status, "approved"),
      ),
    );

  const avgRaw = stats?.avgRating ? parseFloat(String(stats.avgRating)) : 0;
  const ratingInt = Math.round(avgRaw * 10);
  const totalCount = Number(stats?.total ?? 0);

  await db
    .update(productsTable)
    .set({ rating: ratingInt, reviewCount: totalCount })
    .where(eq(productsTable.id, productId));
}

// ─── GET /products/:productId/reviews (PUBLIC — approved only) ─────────────────
router.get("/products/:productId/reviews", async (req, res): Promise<void> => {
  const productId = parseInt(req.params.productId);
  if (isNaN(productId)) {
    res.status(400).json({ error: "Invalid product ID" });
    return;
  }

  const {
    stars,
    verifiedOnly,
    withPhotos,
    withVideos,
    sortBy = "recent",
    page = "1",
    limit = "20",
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
  const offset = (pageNum - 1) * limitNum;

  // Always restrict public listing to approved reviews only
  const conditions: any[] = [
    eq(reviewsTable.productId, productId),
    eq(reviewsTable.status, "approved"),
  ];

  if (stars) {
    const starsNum = parseInt(stars);
    if (!isNaN(starsNum) && starsNum >= 1 && starsNum <= 5) {
      conditions.push(eq(reviewsTable.rating, starsNum));
    }
  }
  if (verifiedOnly === "true") {
    conditions.push(eq(reviewsTable.verifiedPurchase, true));
  }

  // DB-level media filters using array operations
  if (withPhotos === "true") {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM unnest(${reviewsTable.mediaUrls}) AS m
        WHERE m !~ '\\.(mp4|mov|avi|webm|mkv)$'
      )`,
    );
  }
  if (withVideos === "true") {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM unnest(${reviewsTable.mediaUrls}) AS m
        WHERE m ~ '\\.(mp4|mov|avi|webm|mkv)$'
      )`,
    );
  }

  const whereClause = and(...conditions);

  // Helpfulness sort: join vote counts, order by helpful DESC
  let orderByClause: any;
  if (sortBy === "helpful") {
    // Use subquery to get helpful vote count per review
    orderByClause = desc(
      sql`(
        SELECT COUNT(*) FROM review_votes rv
        WHERE rv.review_id = ${reviewsTable.id} AND rv.vote = 'helpful'
      )`,
    );
  } else if (sortBy === "oldest") {
    orderByClause = asc(reviewsTable.createdAt);
  } else if (sortBy === "highest") {
    orderByClause = desc(reviewsTable.rating);
  } else if (sortBy === "lowest") {
    orderByClause = asc(reviewsTable.rating);
  } else {
    orderByClause = desc(reviewsTable.createdAt); // "recent" is default
  }

  const rows = await db
    .select({
      id: reviewsTable.id,
      productId: reviewsTable.productId,
      userId: reviewsTable.userId,
      rating: reviewsTable.rating,
      title: reviewsTable.title,
      comment: reviewsTable.comment,
      status: reviewsTable.status,
      verifiedPurchase: reviewsTable.verifiedPurchase,
      mediaUrls: reviewsTable.mediaUrls,
      createdAt: reviewsTable.createdAt,
      updatedAt: reviewsTable.updatedAt,
      userName: usersTable.name,
    })
    .from(reviewsTable)
    .innerJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
    .where(whereClause)
    .orderBy(orderByClause)
    .limit(limitNum)
    .offset(offset);

  const [totalRow] = await db
    .select({ cnt: count(reviewsTable.id) })
    .from(reviewsTable)
    .innerJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
    .where(whereClause);

  // Rating breakdown always computed from all approved reviews (no filter)
  const breakdown = await db
    .select({
      rating: reviewsTable.rating,
      cnt: count(reviewsTable.id),
    })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.productId, productId),
        eq(reviewsTable.status, "approved"),
      ),
    )
    .groupBy(reviewsTable.rating);

  const [stats] = await db
    .select({
      averageRating: avg(reviewsTable.rating),
      totalCount: count(reviewsTable.id),
    })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.productId, productId),
        eq(reviewsTable.status, "approved"),
      ),
    );

  const totalApproved = Number(stats?.totalCount ?? 0);
  const avgRating = stats?.averageRating
    ? parseFloat(parseFloat(String(stats.averageRating)).toFixed(1))
    : null;

  const breakdownMap: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const b of breakdown) {
    breakdownMap[b.rating] = Number(b.cnt);
  }
  const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: breakdownMap[star] ?? 0,
    percentage:
      totalApproved > 0
        ? Math.round(((breakdownMap[star] ?? 0) / totalApproved) * 100)
        : 0,
  }));

  // Get votes for returned reviews
  const reviewIds = rows.map((r) => r.id);
  const allVotes =
    reviewIds.length > 0
      ? await db
          .select({
            reviewId: reviewVotesTable.reviewId,
            vote: reviewVotesTable.vote,
            cnt: count(reviewVotesTable.id),
          })
          .from(reviewVotesTable)
          .where(inArray(reviewVotesTable.reviewId, reviewIds))
          .groupBy(reviewVotesTable.reviewId, reviewVotesTable.vote)
      : [];

  const voteMap = new Map<number, { helpful: number; notHelpful: number }>();
  for (const v of allVotes) {
    if (!voteMap.has(v.reviewId)) {
      voteMap.set(v.reviewId, { helpful: 0, notHelpful: 0 });
    }
    const entry = voteMap.get(v.reviewId)!;
    if (v.vote === "helpful") entry.helpful = Number(v.cnt);
    if (v.vote === "not_helpful") entry.notHelpful = Number(v.cnt);
  }

  // Get replies for returned reviews
  const allReplies =
    reviewIds.length > 0
      ? await db
          .select({
            id: reviewRepliesTable.id,
            reviewId: reviewRepliesTable.reviewId,
            reply: reviewRepliesTable.reply,
            createdAt: reviewRepliesTable.createdAt,
            adminName: usersTable.name,
          })
          .from(reviewRepliesTable)
          .innerJoin(usersTable, eq(reviewRepliesTable.adminId, usersTable.id))
          .where(inArray(reviewRepliesTable.reviewId, reviewIds))
      : [];

  const repliesMap = new Map<number, typeof allReplies>();
  for (const r of allReplies) {
    if (!repliesMap.has(r.reviewId)) repliesMap.set(r.reviewId, []);
    repliesMap.get(r.reviewId)!.push(r);
  }

  const reviews = rows.map((r) => {
    const votes = voteMap.get(r.id) ?? { helpful: 0, notHelpful: 0 };
    const replies = (repliesMap.get(r.id) ?? []).map((rep) => ({
      id: rep.id,
      reply: rep.reply,
      adminName: rep.adminName,
      createdAt: rep.createdAt.toISOString(),
    }));
    return {
      id: r.id,
      productId: r.productId,
      userId: r.userId,
      rating: r.rating,
      title: r.title ?? null,
      comment: r.comment ?? null,
      status: r.status,
      verifiedPurchase: r.verifiedPurchase,
      mediaUrls: r.mediaUrls ?? [],
      userName: r.userName,
      helpfulCount: votes.helpful,
      notHelpfulCount: votes.notHelpful,
      replies,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });

  res.json({
    reviews,
    averageRating: avgRating,
    totalCount: totalApproved,
    ratingBreakdown,
    page: pageNum,
    limit: limitNum,
    total: Number(totalRow?.cnt ?? 0),
  });
});

// ─── POST /products/:productId/reviews ─────────────────────────────────────────
const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().max(200).optional(),
  comment: z.string().max(2000).optional(),
  mediaUrls: z.array(z.string()).optional(),
});

router.post(
  "/products/:productId/reviews",
  authenticate,
  async (req, res): Promise<void> => {
    const productId = parseInt(req.params.productId);
    if (isNaN(productId)) {
      res.status(400).json({ error: "Invalid product ID" });
      return;
    }

    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }

    const userId = req.user!.userId;

    const [existing] = await db
      .select()
      .from(reviewsTable)
      .where(
        and(
          eq(reviewsTable.productId, productId),
          eq(reviewsTable.userId, userId),
        ),
      )
      .limit(1);

    if (existing) {
      res.status(409).json({ error: "You have already reviewed this product" });
      return;
    }

    // Auto-detect verified purchase
    const deliveredOrders = await db
      .select({ orderId: ordersTable.id })
      .from(ordersTable)
      .innerJoin(orderItemsTable, eq(orderItemsTable.orderId, ordersTable.id))
      .where(
        and(
          eq(ordersTable.userId, userId),
          eq(ordersTable.status, "delivered"),
          eq(orderItemsTable.productId, productId),
        ),
      )
      .limit(1);

    const verifiedPurchase = deliveredOrders.length > 0;

    const [review] = await db
      .insert(reviewsTable)
      .values({
        productId,
        userId,
        rating: parsed.data.rating,
        title: parsed.data.title ?? null,
        comment: parsed.data.comment ?? null,
        status: "pending", // requires admin approval
        verifiedPurchase,
        mediaUrls: parsed.data.mediaUrls ?? [],
      })
      .returning();

    // Note: product rating is NOT updated here since review is pending
    const [user] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    res.status(201).json({
      id: review.id,
      productId: review.productId,
      userId: review.userId,
      rating: review.rating,
      title: review.title ?? null,
      comment: review.comment ?? null,
      status: review.status,
      verifiedPurchase: review.verifiedPurchase,
      mediaUrls: review.mediaUrls ?? [],
      userName: user?.name ?? "User",
      helpfulCount: 0,
      notHelpfulCount: 0,
      replies: [],
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString(),
    });
  },
);

// ─── PUT /reviews/:reviewId ────────────────────────────────────────────────────
router.put(
  "/reviews/:reviewId",
  authenticate,
  async (req, res): Promise<void> => {
    const reviewId = parseInt(req.params.reviewId);
    if (isNaN(reviewId)) {
      res.status(400).json({ error: "Invalid review ID" });
      return;
    }

    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }

    const userId = req.user!.userId;
    const [existing] = await db
      .select()
      .from(reviewsTable)
      .where(
        and(eq(reviewsTable.id, reviewId), eq(reviewsTable.userId, userId)),
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Review not found or you don't have permission" });
      return;
    }

    const [updated] = await db
      .update(reviewsTable)
      .set({
        rating: parsed.data.rating,
        title: parsed.data.title ?? null,
        comment: parsed.data.comment ?? null,
        mediaUrls: parsed.data.mediaUrls ?? existing.mediaUrls ?? [],
        status: "pending", // re-submit for approval on edit
        updatedAt: new Date(),
      })
      .where(eq(reviewsTable.id, reviewId))
      .returning();

    // Re-sync product rating (edited review goes back to pending)
    await updateProductRating(existing.productId);

    const [user] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    res.json({
      id: updated.id,
      productId: updated.productId,
      userId: updated.userId,
      rating: updated.rating,
      title: updated.title ?? null,
      comment: updated.comment ?? null,
      status: updated.status,
      verifiedPurchase: updated.verifiedPurchase,
      mediaUrls: updated.mediaUrls ?? [],
      userName: user?.name ?? "User",
      helpfulCount: 0,
      notHelpfulCount: 0,
      replies: [],
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  },
);

// ─── DELETE /reviews/:reviewId ──────────────────────────────────────────────────
router.delete(
  "/reviews/:reviewId",
  authenticate,
  async (req, res): Promise<void> => {
    const reviewId = parseInt(req.params.reviewId);
    if (isNaN(reviewId)) {
      res.status(400).json({ error: "Invalid review ID" });
      return;
    }

    const userId = req.user!.userId;
    const [existing] = await db
      .select()
      .from(reviewsTable)
      .where(
        and(eq(reviewsTable.id, reviewId), eq(reviewsTable.userId, userId)),
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: "Review not found or you don't have permission" });
      return;
    }

    await db.delete(reviewVotesTable).where(eq(reviewVotesTable.reviewId, reviewId));
    await db.delete(reviewRepliesTable).where(eq(reviewRepliesTable.reviewId, reviewId));
    await db.delete(reviewReportsTable).where(eq(reviewReportsTable.reviewId, reviewId));
    await db.delete(reviewsTable).where(eq(reviewsTable.id, reviewId));

    await updateProductRating(existing.productId);

    res.status(204).send();
  },
);

// ─── POST /reviews/:reviewId/vote ───────────────────────────────────────────────
const voteSchema = z.object({
  vote: z.enum(["helpful", "not_helpful"]),
});

router.post(
  "/reviews/:reviewId/vote",
  authenticate,
  async (req, res): Promise<void> => {
    const reviewId = parseInt(req.params.reviewId);
    if (isNaN(reviewId)) {
      res.status(400).json({ error: "Invalid review ID" });
      return;
    }

    const parsed = voteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "vote must be 'helpful' or 'not_helpful'" });
      return;
    }

    const userId = req.user!.userId;

    const [review] = await db
      .select({ userId: reviewsTable.userId })
      .from(reviewsTable)
      .where(eq(reviewsTable.id, reviewId))
      .limit(1);

    if (!review) {
      res.status(404).json({ error: "Review not found" });
      return;
    }
    if (review.userId === userId) {
      res.status(403).json({ error: "Cannot vote on your own review" });
      return;
    }

    const [existing] = await db
      .select()
      .from(reviewVotesTable)
      .where(
        and(
          eq(reviewVotesTable.reviewId, reviewId),
          eq(reviewVotesTable.userId, userId),
        ),
      )
      .limit(1);

    if (existing) {
      if (existing.vote === parsed.data.vote) {
        await db.delete(reviewVotesTable).where(eq(reviewVotesTable.id, existing.id));
        res.json({ vote: null, message: "Vote removed" });
      } else {
        await db
          .update(reviewVotesTable)
          .set({ vote: parsed.data.vote })
          .where(eq(reviewVotesTable.id, existing.id));
        res.json({ vote: parsed.data.vote, message: "Vote updated" });
      }
    } else {
      await db.insert(reviewVotesTable).values({ reviewId, userId, vote: parsed.data.vote });
      res.json({ vote: parsed.data.vote, message: "Vote recorded" });
    }
  },
);

// ─── POST /reviews/:reviewId/report ─────────────────────────────────────────────
const reportSchema = z.object({
  reason: z.string().min(1).max(500),
});

router.post(
  "/reviews/:reviewId/report",
  authenticate,
  async (req, res): Promise<void> => {
    const reviewId = parseInt(req.params.reviewId);
    if (isNaN(reviewId)) {
      res.status(400).json({ error: "Invalid review ID" });
      return;
    }

    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Reason is required" });
      return;
    }

    const userId = req.user!.userId;
    const [review] = await db
      .select({ id: reviewsTable.id })
      .from(reviewsTable)
      .where(eq(reviewsTable.id, reviewId))
      .limit(1);

    if (!review) {
      res.status(404).json({ error: "Review not found" });
      return;
    }

    await db.insert(reviewReportsTable).values({ reviewId, userId, reason: parsed.data.reason });
    res.json({ message: "Report submitted successfully" });
  },
);

// ─── POST /reviews/:reviewId/reply (admin — add brand response) ─────────────────
const replySchema = z.object({
  reply: z.string().min(1).max(2000),
});

router.post(
  "/reviews/:reviewId/reply",
  authenticate,
  requireAdmin,
  async (req, res): Promise<void> => {
    const reviewId = parseInt(req.params.reviewId);
    if (isNaN(reviewId)) {
      res.status(400).json({ error: "Invalid review ID" });
      return;
    }

    const parsed = replySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Reply text is required" });
      return;
    }

    const adminId = req.user!.userId;
    const [review] = await db
      .select({ id: reviewsTable.id })
      .from(reviewsTable)
      .where(eq(reviewsTable.id, reviewId))
      .limit(1);

    if (!review) {
      res.status(404).json({ error: "Review not found" });
      return;
    }

    const [reply] = await db
      .insert(reviewRepliesTable)
      .values({ reviewId, adminId, reply: parsed.data.reply })
      .returning();

    const [admin] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, adminId))
      .limit(1);

    res.status(201).json({
      id: reply.id,
      reviewId: reply.reviewId,
      reply: reply.reply,
      adminName: admin?.name ?? "Admin",
      createdAt: reply.createdAt.toISOString(),
    });
  },
);

// ─── DELETE /reviews/:reviewId/reply (admin — remove ALL brand responses) ──────
// Matches contract: DELETE /api/reviews/:reviewId/reply
router.delete(
  "/reviews/:reviewId/reply",
  authenticate,
  requireAdmin,
  async (req, res): Promise<void> => {
    const reviewId = parseInt(req.params.reviewId);
    if (isNaN(reviewId)) {
      res.status(400).json({ error: "Invalid review ID" });
      return;
    }

    await db.delete(reviewRepliesTable).where(eq(reviewRepliesTable.reviewId, reviewId));
    res.status(204).send();
  },
);

// ─── POST /reviews/upload-media ─────────────────────────────────────────────────
router.post(
  "/reviews/upload-media",
  authenticate,
  reviewUpload.array("files", 10),
  (req, res): void => {
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      res.status(400).json({ error: "No files uploaded" });
      return;
    }
    const urls = files.map((f) => `/uploads/reviews/${f.filename}`);
    res.json({ urls });
  },
);

// ─── Q&A: GET /products/:productId/questions ────────────────────────────────────
router.get(
  "/products/:productId/questions",
  async (req, res): Promise<void> => {
    const productId = parseInt(req.params.productId);
    if (isNaN(productId)) {
      res.status(400).json({ error: "Invalid product ID" });
      return;
    }

    const questions = await db
      .select({
        id: questionsTable.id,
        productId: questionsTable.productId,
        userId: questionsTable.userId,
        question: questionsTable.question,
        createdAt: questionsTable.createdAt,
        userName: usersTable.name,
      })
      .from(questionsTable)
      .innerJoin(usersTable, eq(questionsTable.userId, usersTable.id))
      .where(eq(questionsTable.productId, productId))
      .orderBy(desc(questionsTable.createdAt));

    const questionIds = questions.map((q) => q.id);
    const allAnswers =
      questionIds.length > 0
        ? await db
            .select({
              id: questionAnswersTable.id,
              questionId: questionAnswersTable.questionId,
              userId: questionAnswersTable.userId,
              answer: questionAnswersTable.answer,
              isAdmin: questionAnswersTable.isAdmin,
              helpfulCount: questionAnswersTable.helpfulCount,
              createdAt: questionAnswersTable.createdAt,
              userName: usersTable.name,
            })
            .from(questionAnswersTable)
            .innerJoin(usersTable, eq(questionAnswersTable.userId, usersTable.id))
            .where(inArray(questionAnswersTable.questionId, questionIds))
            .orderBy(
              desc(questionAnswersTable.isAdmin),
              desc(questionAnswersTable.helpfulCount),
            )
        : [];

    const answersMap = new Map<number, typeof allAnswers>();
    for (const a of allAnswers) {
      if (!answersMap.has(a.questionId)) answersMap.set(a.questionId, []);
      answersMap.get(a.questionId)!.push(a);
    }

    res.json(
      questions.map((q) => ({
        id: q.id,
        productId: q.productId,
        userId: q.userId,
        question: q.question,
        userName: q.userName,
        createdAt: q.createdAt.toISOString(),
        answers: (answersMap.get(q.id) ?? []).map((a) => ({
          id: a.id,
          questionId: a.questionId,
          userId: a.userId,
          answer: a.answer,
          isAdmin: a.isAdmin,
          helpfulCount: a.helpfulCount,
          userName: a.userName,
          createdAt: a.createdAt.toISOString(),
        })),
      })),
    );
  },
);

// ─── POST /products/:productId/questions ────────────────────────────────────────
router.post(
  "/products/:productId/questions",
  authenticate,
  async (req, res): Promise<void> => {
    const productId = parseInt(req.params.productId);
    if (isNaN(productId)) {
      res.status(400).json({ error: "Invalid product ID" });
      return;
    }

    const parsed = z
      .object({ question: z.string().min(1).max(500) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Question text is required" });
      return;
    }

    const userId = req.user!.userId;
    const [question] = await db
      .insert(questionsTable)
      .values({ productId, userId, question: parsed.data.question })
      .returning();

    const [[user], [product]] = await Promise.all([
      db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId)).limit(1),
      db.select({ name: productsTable.name }).from(productsTable).where(eq(productsTable.id, productId)).limit(1),
    ]);

    notifyNewQuestion({
      customerName: user?.name ?? "Customer",
      question: parsed.data.question,
      productName: product?.name ?? null,
      questionId: question.id,
    }).catch(() => { /* silent — don't fail the request if notify errors */ });

    res.status(201).json({
      id: question.id,
      productId: question.productId,
      userId: question.userId,
      question: question.question,
      userName: user?.name ?? "User",
      createdAt: question.createdAt.toISOString(),
      answers: [],
    });
  },
);

// ─── POST /questions/:questionId/answers (admin only) ───────────────────────────
router.post(
  "/questions/:questionId/answers",
  authenticate,
  requireAdmin,
  async (req, res): Promise<void> => {
    const questionId = parseInt(req.params.questionId);
    if (isNaN(questionId)) {
      res.status(400).json({ error: "Invalid question ID" });
      return;
    }

    const parsed = z
      .object({ answer: z.string().min(1).max(1000) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Answer text is required" });
      return;
    }

    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const [question] = await db
      .select({ id: questionsTable.id })
      .from(questionsTable)
      .where(eq(questionsTable.id, questionId))
      .limit(1);

    if (!question) {
      res.status(404).json({ error: "Question not found" });
      return;
    }

    const [answer] = await db
      .insert(questionAnswersTable)
      .values({
        questionId,
        userId,
        answer: parsed.data.answer,
        isAdmin: userRole === "admin",
      })
      .returning();

    const [user] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    res.status(201).json({
      id: answer.id,
      questionId: answer.questionId,
      userId: answer.userId,
      answer: answer.answer,
      isAdmin: answer.isAdmin,
      helpfulCount: answer.helpfulCount,
      userName: user?.name ?? "User",
      createdAt: answer.createdAt.toISOString(),
    });
  },
);

// ─── POST /questions/:questionId/answers/:answerId/vote ─────────────────────────
router.post(
  "/questions/:questionId/answers/:answerId/vote",
  authenticate,
  async (req, res): Promise<void> => {
    const answerId = parseInt(req.params.answerId);
    if (isNaN(answerId)) {
      res.status(400).json({ error: "Invalid answer ID" });
      return;
    }

    const [answer] = await db
      .select()
      .from(questionAnswersTable)
      .where(eq(questionAnswersTable.id, answerId))
      .limit(1);

    if (!answer) {
      res.status(404).json({ error: "Answer not found" });
      return;
    }

    const [updated] = await db
      .update(questionAnswersTable)
      .set({ helpfulCount: answer.helpfulCount + 1 })
      .where(eq(questionAnswersTable.id, answerId))
      .returning();

    res.json({ helpfulCount: updated.helpfulCount });
  },
);

// ─── GET /reviews/featured (PUBLIC — homepage testimonials) ──────────────────
router.get("/reviews/featured", async (_req, res): Promise<void> => {
  const reviews = await db
    .select({
      id: reviewsTable.id,
      rating: reviewsTable.rating,
      title: reviewsTable.title,
      comment: reviewsTable.comment,
      verifiedPurchase: reviewsTable.verifiedPurchase,
      createdAt: reviewsTable.createdAt,
      userName: usersTable.name,
      productName: productsTable.name,
      productEmoji: productsTable.emoji,
    })
    .from(reviewsTable)
    .innerJoin(usersTable, eq(reviewsTable.userId, usersTable.id))
    .leftJoin(productsTable, eq(reviewsTable.productId, productsTable.id))
    .where(
      and(
        eq(reviewsTable.status, "approved"),
        sql`${reviewsTable.comment} IS NOT NULL AND trim(${reviewsTable.comment}) != ''`,
      ),
    )
    .orderBy(desc(reviewsTable.rating), desc(reviewsTable.createdAt))
    .limit(8);

  res.json(
    reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title ?? null,
      comment: r.comment ?? null,
      verifiedPurchase: r.verifiedPurchase,
      createdAt: r.createdAt.toISOString(),
      userName: r.userName,
      productName: r.productName ?? null,
      productEmoji: r.productEmoji ?? null,
    })),
  );
});

export default router;

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem("farm_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export type ReviewReply = {
  id: number;
  reply: string;
  adminName: string;
  createdAt: string;
};

export type Review = {
  id: number;
  productId: number;
  userId: number;
  userName: string;
  rating: number;
  title: string | null;
  comment: string | null;
  status: string;
  verifiedPurchase: boolean;
  mediaUrls: string[];
  helpfulCount: number;
  notHelpfulCount: number;
  replies: ReviewReply[];
  createdAt: string;
  updatedAt: string;
};

export type RatingBreakdownItem = { star: number; count: number; percentage: number };

export type ReviewsResponse = {
  reviews: Review[];
  averageRating: number | null;
  totalCount: number;
  ratingBreakdown: RatingBreakdownItem[];
  page: number;
  limit: number;
  total: number;
};

export type ReviewFilters = {
  stars?: number;
  verifiedOnly?: boolean;
  withPhotos?: boolean;
  withVideos?: boolean;
  sortBy?: "recent" | "oldest" | "highest" | "lowest" | "helpful";
  page?: number;
  limit?: number;
};

export function reviewsQueryKey(productId: number, filters: ReviewFilters = {}) {
  return ["reviews", productId, filters];
}

export function useProductReviews(productId: number, filters: ReviewFilters = {}) {
  return useQuery<ReviewsResponse>({
    queryKey: reviewsQueryKey(productId, filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.stars) params.set("stars", String(filters.stars));
      if (filters.verifiedOnly) params.set("verifiedOnly", "true");
      if (filters.withPhotos) params.set("withPhotos", "true");
      if (filters.withVideos) params.set("withVideos", "true");
      if (filters.sortBy) params.set("sortBy", filters.sortBy);
      if (filters.page) params.set("page", String(filters.page));
      if (filters.limit) params.set("limit", String(filters.limit));
      const res = await fetch(`/api/products/${productId}/reviews?${params}`);
      if (!res.ok) throw new Error("Failed to fetch reviews");
      return res.json();
    },
    enabled: productId > 0,
  });
}

export function useCreateReview(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { rating: number; title?: string; comment?: string; mediaUrls?: string[] }) => {
      const res = await fetch(`/api/products/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error ?? "Failed to submit review");
      }
      return res.json() as Promise<Review>;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
    },
  });
}

export function useUpdateReview(reviewId: number, productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { rating: number; title?: string; comment?: string; mediaUrls?: string[] }) => {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update review");
      return res.json() as Promise<Review>;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
    },
  });
}

export function useDeleteReview(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reviewId: number) => {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error("Failed to delete review");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
    },
  });
}

export function useVoteReview(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reviewId, vote }: { reviewId: number; vote: "helpful" | "not_helpful" }) => {
      const res = await fetch(`/api/reviews/${reviewId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ vote }),
      });
      if (!res.ok) throw new Error("Failed to vote");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
    },
  });
}

export function useReportReview() {
  return useMutation({
    mutationFn: async ({ reviewId, reason }: { reviewId: number; reason: string }) => {
      const res = await fetch(`/api/reviews/${reviewId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) throw new Error("Failed to submit report");
      return res.json();
    },
  });
}

export async function uploadReviewMedia(files: File[]): Promise<string[]> {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  const token = localStorage.getItem("farm_token");
  const res = await fetch("/api/reviews/upload-media", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error("Failed to upload media");
  const data = await res.json() as { urls: string[] };
  return data.urls;
}

export type QAAnswer = {
  id: number;
  questionId: number;
  userId: number;
  userName: string;
  answer: string;
  isAdmin: boolean;
  helpfulCount: number;
  createdAt: string;
};

export type QAQuestion = {
  id: number;
  productId: number;
  userId: number;
  userName: string;
  question: string;
  answers: QAAnswer[];
  createdAt: string;
};

export function questionsQueryKey(productId: number) {
  return ["questions", productId];
}

export function useProductQuestions(productId: number) {
  return useQuery<QAQuestion[]>({
    queryKey: questionsQueryKey(productId),
    queryFn: async () => {
      const res = await fetch(`/api/products/${productId}/questions`);
      if (!res.ok) throw new Error("Failed to fetch questions");
      return res.json();
    },
    enabled: productId > 0,
  });
}

export function useAskQuestion(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (question: string) => {
      const res = await fetch(`/api/products/${productId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ question }),
      });
      if (!res.ok) throw new Error("Failed to submit question");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: questionsQueryKey(productId) });
    },
  });
}

export function useAnswerQuestion(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ questionId, answer }: { questionId: number; answer: string }) => {
      const res = await fetch(`/api/questions/${questionId}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ answer }),
      });
      if (!res.ok) throw new Error("Failed to submit answer");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: questionsQueryKey(productId) });
    },
  });
}

export function useVoteAnswer(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ questionId, answerId }: { questionId: number; answerId: number }) => {
      const res = await fetch(`/api/questions/${questionId}/answers/${answerId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
      });
      if (!res.ok) throw new Error("Failed to vote on answer");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: questionsQueryKey(productId) });
    },
  });
}

export type AdminReview = {
  id: number;
  productId: number;
  productName?: string;
  userId: number;
  userName: string;
  rating: number;
  title: string | null;
  comment: string | null;
  status: string;
  verifiedPurchase: boolean;
  mediaUrls: string[];
  reportCount: number;
  replies: ReviewReply[];
  createdAt: string;
  updatedAt: string;
};

export type AdminReviewsResponse = {
  reviews: AdminReview[];
  total: number;
  page: number;
  limit: number;
};

export function adminReviewsQueryKey(filters: { status?: string; productId?: number } = {}) {
  return ["admin-reviews", filters];
}

export function useAdminReviews(filters: { status?: string; productId?: number } = {}) {
  return useQuery<AdminReview[]>({
    queryKey: adminReviewsQueryKey(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status && filters.status !== "all") params.set("status", filters.status);
      if (filters.productId) params.set("productId", String(filters.productId));
      const res = await fetch(`/api/admin/reviews?${params}`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Failed to fetch admin reviews");
      const data: AdminReviewsResponse = await res.json();
      return data.reviews;
    },
  });
}

export function useUpdateReviewStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reviewId, status }: { reviewId: number; status: "approved" | "rejected" | "pending" }) => {
      const res = await fetch(`/api/admin/reviews/${reviewId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
    },
  });
}

export function useAdminDeleteReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reviewId: number) => {
      const res = await fetch(`/api/admin/reviews/${reviewId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error("Failed to delete review");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
    },
  });
}

export function useReplyToReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reviewId, reply }: { reviewId: number; reply: string }) => {
      const res = await fetch(`/api/reviews/${reviewId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ reply }),
      });
      if (!res.ok) throw new Error("Failed to post reply");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
    },
  });
}

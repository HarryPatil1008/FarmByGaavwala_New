import { useState } from "react";
import { motion } from "framer-motion";
import { Star, ThumbsUp, ThumbsDown, Flag, Pencil, Trash2, ChevronDown, ChevronUp, Shield } from "lucide-react";
import type { Review } from "@/hooks/useReviews";
import { useVoteReview, useDeleteReview, useReportReview } from "@/hooks/useReviews";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";

type Props = {
  review: Review;
  productId: number;
  currentUserId?: number;
  onEdit?: (review: Review) => void;
  index?: number;
};

function StarDisplay({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${i <= rating ? "text-amber-400 fill-amber-400" : "text-stone-200 fill-stone-200"}`}
        />
      ))}
    </div>
  );
}

function isVideo(url: string) {
  return /\.(mp4|mov|avi|webm|mkv)(\?|$)/i.test(url);
}

function avatarInitials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

const AVATAR_COLORS = [
  "bg-green-100 text-green-800",
  "bg-amber-100 text-amber-800",
  "bg-blue-100 text-blue-800",
  "bg-purple-100 text-purple-800",
  "bg-rose-100 text-rose-800",
];

export default function ReviewCard({ review, productId, currentUserId, onEdit, index = 0 }: Props) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [showReplies, setShowReplies] = useState(true);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");

  const voteReview = useVoteReview(productId);
  const deleteReview = useDeleteReview(productId);
  const reportReview = useReportReview();

  const isOwn = currentUserId !== undefined && review.userId === currentUserId;
  const avatarColor = AVATAR_COLORS[review.userId % AVATAR_COLORS.length];

  async function handleVote(vote: "helpful" | "not_helpful") {
    if (!isAuthenticated) {
      toast({ title: "Sign in to vote", variant: "destructive" });
      return;
    }
    if (isOwn) {
      toast({ title: "Cannot vote on your own review", variant: "destructive" });
      return;
    }
    try {
      await voteReview.mutateAsync({ reviewId: review.id, vote });
      toast({ title: vote === "helpful" ? "Marked as helpful 👍" : "Marked as not helpful 👎" });
    } catch {
      toast({ title: "Vote failed", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!confirm("Delete your review? This cannot be undone.")) return;
    try {
      await deleteReview.mutateAsync(review.id);
      toast({ title: "Review deleted" });
    } catch {
      toast({ title: "Failed to delete review", variant: "destructive" });
    }
  }

  async function handleReport() {
    if (!reportReason.trim()) return;
    try {
      await reportReview.mutateAsync({ reviewId: review.id, reason: reportReason.trim() });
      toast({ title: "Report submitted. Thank you!" });
      setShowReport(false);
      setReportReason("");
    } catch {
      toast({ title: "Failed to submit report", variant: "destructive" });
    }
  }

  const hasMedia = review.mediaUrls.length > 0;
  const hasReplies = review.replies.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className="bg-stone-50 rounded-2xl p-5 border border-stone-100 hover:border-stone-200 transition-all"
    >
      <div className="flex items-start gap-3 mb-3">
        <div className={`w-9 h-9 rounded-full font-bold text-sm flex items-center justify-center flex-shrink-0 ${avatarColor}`}>
          {avatarInitials(review.userName)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-stone-800 text-sm">{review.userName}</p>
            {review.verifiedPurchase && (
              <span className="inline-flex items-center gap-1 text-[10px] bg-green-50 text-green-700 border border-green-100 px-2 py-0.5 rounded-full font-medium">
                <Shield className="w-2.5 h-2.5" /> Verified Purchase
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <StarDisplay rating={review.rating} />
            <span className="text-[11px] text-stone-400">
              {new Date(review.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {isOwn && (
            <>
              <button
                onClick={() => onEdit?.(review)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-blue-600 hover:bg-blue-50 transition-all"
                title="Edit review"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleDelete}
                className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-all"
                title="Delete review"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {!isOwn && (
            <button
              onClick={() => setShowReport((v) => !v)}
              className="p-1.5 rounded-lg text-stone-300 hover:text-red-400 hover:bg-red-50 transition-all"
              title="Report review"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {review.title && (
        <h4 className="font-bold text-stone-800 text-sm mb-1">{review.title}</h4>
      )}
      {review.comment && (
        <p className="text-stone-600 text-sm leading-relaxed mb-3">{review.comment}</p>
      )}

      {hasMedia && (
        <div className="flex flex-wrap gap-2 mb-3">
          {review.mediaUrls.map((url, i) =>
            isVideo(url) ? (
              <video
                key={i}
                src={url}
                controls
                className="w-20 h-20 rounded-xl object-cover bg-stone-200"
              />
            ) : (
              <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                <img
                  src={url}
                  alt={`Review media ${i + 1}`}
                  className="w-20 h-20 rounded-xl object-cover border border-stone-200 hover:opacity-90 transition-opacity cursor-zoom-in"
                />
              </a>
            )
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <span className="text-xs text-stone-400">Helpful?</span>
        <button
          onClick={() => handleVote("helpful")}
          disabled={voteReview.isPending}
          className="flex items-center gap-1.5 text-xs text-stone-500 hover:text-green-700 transition-colors disabled:opacity-50"
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          {review.helpfulCount > 0 && <span className="font-semibold">{review.helpfulCount}</span>}
        </button>
        <button
          onClick={() => handleVote("not_helpful")}
          disabled={voteReview.isPending}
          className="flex items-center gap-1.5 text-xs text-stone-500 hover:text-red-500 transition-colors disabled:opacity-50"
        >
          <ThumbsDown className="w-3.5 h-3.5" />
          {review.notHelpfulCount > 0 && <span className="font-semibold">{review.notHelpfulCount}</span>}
        </button>
      </div>

      {showReport && (
        <div className="mt-3 p-3 bg-red-50 rounded-xl border border-red-100">
          <p className="text-xs font-semibold text-red-700 mb-2">Report this review</p>
          <textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe the issue…"
            rows={2}
            className="w-full text-xs border border-red-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-red-400 resize-none"
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleReport}
              disabled={!reportReason.trim() || reportReview.isPending}
              className="text-xs px-3 py-1.5 bg-red-500 text-white rounded-lg font-semibold disabled:opacity-50 hover:bg-red-600 transition-colors"
            >
              Submit
            </button>
            <button
              onClick={() => { setShowReport(false); setReportReason(""); }}
              className="text-xs px-3 py-1.5 bg-white border border-stone-200 text-stone-500 rounded-lg hover:bg-stone-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {hasReplies && (
        <div className="mt-3 border-t border-stone-100 pt-3">
          <button
            onClick={() => setShowReplies((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:text-green-600 mb-2 transition-colors"
          >
            {showReplies ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {review.replies.length} Brand Repl{review.replies.length !== 1 ? "ies" : "y"}
          </button>
          {showReplies && review.replies.map((rep) => (
            <div key={rep.id} className="bg-green-50 border border-green-100 rounded-xl p-3 mb-2">
              <p className="text-[10px] font-bold text-green-800 mb-1 flex items-center gap-1">
                <Shield className="w-2.5 h-2.5" /> {rep.adminName} · Farm By Gaavwala
                <span className="text-stone-400 font-normal ml-1">
                  · {new Date(rep.createdAt).toLocaleDateString("en-IN")}
                </span>
              </p>
              <p className="text-xs text-green-900 leading-relaxed">{rep.reply}</p>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

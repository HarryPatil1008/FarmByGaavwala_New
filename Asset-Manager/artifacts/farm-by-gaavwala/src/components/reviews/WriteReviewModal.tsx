import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, X, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import { useCreateReview, useUpdateReview, uploadReviewMedia } from "@/hooks/useReviews";
import type { Review } from "@/hooks/useReviews";
import { useToast } from "@/hooks/use-toast";

type Props = {
  productId: number;
  productName: string;
  editingReview?: Review | null;
  onClose: () => void;
  onSuccess?: () => void;
};

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  const display = hovered || value;
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i)}
          onMouseEnter={() => setHovered(i)}
          onMouseLeave={() => setHovered(0)}
          className="focus:outline-none transition-transform hover:scale-110"
        >
          <Star
            className={`w-8 h-8 transition-colors ${i <= display ? "text-amber-400 fill-amber-400" : "text-stone-200 fill-stone-200"}`}
          />
        </button>
      ))}
    </div>
  );
}

const STAR_LABELS = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

type MediaPreview = { file: File; preview: string };

export default function WriteReviewModal({ productId, productName, editingReview, onClose, onSuccess }: Props) {
  const { toast } = useToast();
  const [rating, setRating] = useState(editingReview?.rating ?? 0);
  const [title, setTitle] = useState(editingReview?.title ?? "");
  const [comment, setComment] = useState(editingReview?.comment ?? "");
  const [existingMedia, setExistingMedia] = useState<string[]>(editingReview?.mediaUrls ?? []);
  const [newMedia, setNewMedia] = useState<MediaPreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const createReview = useCreateReview(productId);
  const updateReview = useUpdateReview(editingReview?.id ?? 0, productId);
  const isEditing = !!editingReview;

  function handleFiles(files: FileList | null) {
    if (!files) return;
    const newItems: MediaPreview[] = Array.from(files).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setNewMedia((prev) => [...prev, ...newItems].slice(0, 10));
  }

  function removeExisting(url: string) {
    setExistingMedia((prev) => prev.filter((u) => u !== url));
  }

  function removeNew(idx: number) {
    setNewMedia((prev) => {
      URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) {
      toast({ title: "Please select a star rating", variant: "destructive" });
      return;
    }

    setUploading(true);
    try {
      let uploadedUrls: string[] = [];
      if (newMedia.length > 0) {
        uploadedUrls = await uploadReviewMedia(newMedia.map((m) => m.file));
      }
      const allMediaUrls = [...existingMedia, ...uploadedUrls];

      if (isEditing) {
        await updateReview.mutateAsync({ rating, title: title || undefined, comment: comment || undefined, mediaUrls: allMediaUrls });
        toast({ title: "Review updated! It will be visible after approval." });
      } else {
        await createReview.mutateAsync({ rating, title: title || undefined, comment: comment || undefined, mediaUrls: allMediaUrls });
        toast({ title: "Review submitted! It will be visible after approval." });
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      toast({ title: (err as Error).message || "Something went wrong", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }

  const isLoading = uploading || createReview.isPending || updateReview.isPending;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-0">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        />
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.96 }}
          transition={{ type: "spring", duration: 0.4 }}
          className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        >
          <div className="sticky top-0 bg-white z-10 flex items-center justify-between px-6 py-5 border-b border-stone-100 rounded-t-3xl">
            <div>
              <h2 className="font-serif text-xl font-bold text-green-900">
                {isEditing ? "Edit Review" : "Write a Review"}
              </h2>
              <p className="text-xs text-stone-400 mt-0.5 truncate max-w-[260px]">{productName}</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center hover:bg-stone-200 transition-colors"
            >
              <X className="w-4 h-4 text-stone-500" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-2">Your Rating *</label>
              <StarPicker value={rating} onChange={setRating} />
              {rating > 0 && (
                <p className="text-xs text-amber-600 font-semibold mt-1">{STAR_LABELS[rating]}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarise your experience"
                maxLength={200}
                className="w-full px-4 py-2.5 text-sm border border-stone-200 rounded-xl focus:outline-none focus:border-green-700 bg-stone-50 transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">Review</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your thoughts about this product…"
                rows={4}
                maxLength={2000}
                className="w-full px-4 py-2.5 text-sm border border-stone-200 rounded-xl focus:outline-none focus:border-green-700 bg-stone-50 transition-colors resize-none"
              />
              <p className="text-[10px] text-stone-300 text-right mt-1">{comment.length}/2000</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-2">Photos & Videos</label>

              {(existingMedia.length > 0 || newMedia.length > 0) && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {existingMedia.map((url, i) => (
                    <div key={`existing-${i}`} className="relative group">
                      <img
                        src={url}
                        alt="Existing media"
                        className="w-16 h-16 rounded-xl object-cover border border-stone-200"
                      />
                      <button
                        type="button"
                        onClick={() => removeExisting(url)}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {newMedia.map((m, i) => (
                    <div key={`new-${i}`} className="relative group">
                      {m.file.type.startsWith("video/") ? (
                        <div className="w-16 h-16 rounded-xl bg-stone-200 flex items-center justify-center border border-stone-200">
                          <ImageIcon className="w-6 h-6 text-stone-400" />
                        </div>
                      ) : (
                        <img
                          src={m.preview}
                          alt={`New media ${i + 1}`}
                          className="w-16 h-16 rounded-xl object-cover border border-stone-200"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => removeNew(i)}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <input
                ref={fileRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 text-xs font-semibold text-green-700 border border-dashed border-green-300 bg-green-50 rounded-xl px-4 py-3 hover:bg-green-100 transition-colors w-full justify-center"
              >
                <Upload className="w-4 h-4" />
                Upload Photos or Videos
              </button>
              <p className="text-[10px] text-stone-400 mt-1 text-center">Max 10 files · Images and videos accepted</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-3 border border-stone-200 text-stone-600 font-semibold text-sm rounded-xl hover:bg-stone-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading || rating === 0}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-800 text-white font-semibold text-sm rounded-xl hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {isLoading ? "Submitting…" : isEditing ? "Update Review" : "Submit Review"}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

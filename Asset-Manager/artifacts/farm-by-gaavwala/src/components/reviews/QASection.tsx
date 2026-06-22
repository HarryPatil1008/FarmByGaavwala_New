import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, ChevronDown, ChevronUp, ThumbsUp, Shield, Loader2, Send } from "lucide-react";
import { useProductQuestions, useAskQuestion, useAnswerQuestion, useVoteAnswer } from "@/hooks/useReviews";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";

type Props = { productId: number };

export default function QASection({ productId }: Props) {
  const { isAuthenticated, isAdmin } = useAuth();
  const { toast } = useToast();
  const { data: questions, isLoading } = useProductQuestions(productId);
  const askQuestion = useAskQuestion(productId);
  const answerQuestion = useAnswerQuestion(productId);
  const voteAnswer = useVoteAnswer(productId);

  const [expanded, setExpanded] = useState(true);
  const [questionText, setQuestionText] = useState("");
  const [expandedQs, setExpandedQs] = useState<Set<number>>(new Set());
  const [answerForms, setAnswerForms] = useState<Record<number, string>>({});
  const [showAnswerForm, setShowAnswerForm] = useState<Set<number>>(new Set());

  function toggleQ(id: number) {
    setExpandedQs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAnswerForm(id: number) {
    setShowAnswerForm((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      toast({ title: "Sign in to ask a question", variant: "destructive" });
      return;
    }
    if (!questionText.trim()) return;
    try {
      await askQuestion.mutateAsync(questionText.trim());
      toast({ title: "Question posted!" });
      setQuestionText("");
    } catch {
      toast({ title: "Failed to post question", variant: "destructive" });
    }
  }

  async function handleAnswer(questionId: number) {
    if (!isAuthenticated) {
      toast({ title: "Sign in to answer", variant: "destructive" });
      return;
    }
    const answer = answerForms[questionId]?.trim();
    if (!answer) return;
    try {
      await answerQuestion.mutateAsync({ questionId, answer });
      toast({ title: "Answer posted!" });
      setAnswerForms((prev) => ({ ...prev, [questionId]: "" }));
      setShowAnswerForm((prev) => { const n = new Set(prev); n.delete(questionId); return n; });
    } catch {
      toast({ title: "Failed to post answer", variant: "destructive" });
    }
  }

  async function handleVoteAnswer(questionId: number, answerId: number) {
    if (!isAuthenticated) {
      toast({ title: "Sign in to vote", variant: "destructive" });
      return;
    }
    try {
      await voteAnswer.mutateAsync({ questionId, answerId });
      toast({ title: "Vote recorded!" });
    } catch {
      toast({ title: "Failed to vote", variant: "destructive" });
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-stone-100 shadow-sm overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-stone-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <MessageCircle className="w-5 h-5 text-green-700" />
          <h3 className="font-serif text-xl font-bold text-green-900">Customer Questions & Answers</h3>
          {questions && questions.length > 0 && (
            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">
              {questions.length}
            </span>
          )}
        </div>
        {expanded ? <ChevronUp className="w-5 h-5 text-stone-400" /> : <ChevronDown className="w-5 h-5 text-stone-400" />}
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="qa-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6 space-y-4">
              <form onSubmit={handleAsk} className="flex gap-2">
                <input
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder={isAuthenticated ? "Ask a question about this product…" : "Sign in to ask a question"}
                  disabled={!isAuthenticated || askQuestion.isPending}
                  maxLength={500}
                  className="flex-1 px-4 py-2.5 text-sm border border-stone-200 rounded-xl focus:outline-none focus:border-green-700 bg-stone-50 transition-colors disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!isAuthenticated || !questionText.trim() || askQuestion.isPending}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-green-800 text-white text-sm font-semibold rounded-xl hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {askQuestion.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Ask
                </button>
              </form>

              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  ))}
                </div>
              ) : !questions || questions.length === 0 ? (
                <div className="text-center py-8 text-stone-400">
                  <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No questions yet. Be the first to ask!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {questions.map((q, qi) => {
                    const isOpen = expandedQs.has(q.id);
                    return (
                      <motion.div
                        key={q.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: qi * 0.05 }}
                        className="border border-stone-100 rounded-2xl overflow-hidden"
                      >
                        <button
                          onClick={() => toggleQ(q.id)}
                          className="w-full flex items-start gap-3 px-4 py-3.5 text-left hover:bg-stone-50 transition-colors"
                        >
                          <span className="font-bold text-amber-500 text-sm flex-shrink-0 mt-0.5">Q.</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-stone-800">{q.question}</p>
                            <p className="text-[11px] text-stone-400 mt-0.5">
                              {q.userName} · {new Date(q.createdAt).toLocaleDateString("en-IN")} · {q.answers.length} answer{q.answers.length !== 1 ? "s" : ""}
                            </p>
                          </div>
                          {isOpen ? <ChevronUp className="w-4 h-4 text-stone-300 flex-shrink-0 mt-0.5" /> : <ChevronDown className="w-4 h-4 text-stone-300 flex-shrink-0 mt-0.5" />}
                        </button>

                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: "auto" }}
                              exit={{ height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="px-4 pb-4 space-y-3 border-t border-stone-100">
                                {q.answers.length === 0 ? (
                                  <p className="text-xs text-stone-400 pt-3">No answers yet.</p>
                                ) : (
                                  q.answers.map((a) => (
                                    <div key={a.id} className={`flex gap-2.5 pt-3 ${a.isAdmin ? "bg-green-50 rounded-xl p-3 -mx-0 mt-3" : ""}`}>
                                      <span className="font-bold text-green-700 text-sm flex-shrink-0 mt-0.5">A.</span>
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5 mb-1">
                                          <p className="text-[11px] font-semibold text-stone-600">{a.userName}</p>
                                          {a.isAdmin && (
                                            <span className="inline-flex items-center gap-0.5 text-[9px] bg-green-100 text-green-700 border border-green-200 px-1.5 py-0.5 rounded-full font-bold">
                                              <Shield className="w-2 h-2" /> Brand
                                            </span>
                                          )}
                                          <span className="text-[10px] text-stone-300">· {new Date(a.createdAt).toLocaleDateString("en-IN")}</span>
                                        </div>
                                        <p className="text-sm text-stone-700 leading-relaxed">{a.answer}</p>
                                        <button
                                          onClick={() => handleVoteAnswer(q.id, a.id)}
                                          className="flex items-center gap-1.5 mt-1.5 text-[11px] text-stone-400 hover:text-green-700 transition-colors"
                                        >
                                          <ThumbsUp className="w-3 h-3" />
                                          Helpful{a.helpfulCount > 0 && ` (${a.helpfulCount})`}
                                        </button>
                                      </div>
                                    </div>
                                  ))
                                )}

                                {isAdmin && (
                                  showAnswerForm.has(q.id) ? (
                                    <div className="flex gap-2 pt-2">
                                      <input
                                        value={answerForms[q.id] ?? ""}
                                        onChange={(e) => setAnswerForms((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                        placeholder="Write your answer…"
                                        maxLength={1000}
                                        className="flex-1 px-3 py-2 text-xs border border-stone-200 rounded-lg focus:outline-none focus:border-green-700 bg-stone-50"
                                      />
                                      <button
                                        onClick={() => handleAnswer(q.id)}
                                        disabled={!answerForms[q.id]?.trim() || answerQuestion.isPending}
                                        className="px-3 py-2 bg-green-800 text-white text-xs font-semibold rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                                      >
                                        Post
                                      </button>
                                      <button
                                        onClick={() => toggleAnswerForm(q.id)}
                                        className="px-3 py-2 border border-stone-200 text-stone-500 text-xs rounded-lg hover:bg-stone-50 transition-colors"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => toggleAnswerForm(q.id)}
                                      className="text-xs font-semibold text-green-700 hover:text-green-600 transition-colors mt-1"
                                    >
                                      + Answer this question
                                    </button>
                                  )
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

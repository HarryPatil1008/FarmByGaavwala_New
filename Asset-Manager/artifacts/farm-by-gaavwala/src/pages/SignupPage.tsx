import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useRegister } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sprout, Loader2, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

export default function SignupPage() {
  const [, navigate] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const registerMutation = useRegister({
    mutation: {
      onSuccess(data) {
        login(data.token, data.user);
        toast({ title: "Welcome to Gaavwala!", description: `Namaste ${data.user.name} 🌿 Your journey to pure food begins!` });
        navigate("/");
      },
      onError(err: unknown) {
        const msg = (err as { data?: { error?: string } })?.data?.error ?? "Registration failed";
        toast({ title: "Sign up failed", description: msg, variant: "destructive" });
      },
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    registerMutation.mutate({ data: { name, email, password, phone: phone || undefined } });
  }

  return (
    <div className="min-h-screen flex">
      <div
        className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col items-center justify-center p-12"
        style={{ background: "linear-gradient(145deg, #0a1f10 0%, #1B4332 40%, #2d6a4f 70%, #3a5a40 100%)" }}
      >
        <div className="absolute inset-0" style={{
          backgroundImage: `radial-gradient(ellipse at 20% 80%, rgba(240,192,64,0.18) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(139,94,60,0.15) 0%, transparent 40%)`
        }} />

        <div className="relative z-10 text-center max-w-sm">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-7xl mb-6"
          >
            🌱
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <div className="font-serif text-4xl font-bold text-white mb-2">Join the Family</div>
            <div className="text-amber-300/70 text-xs font-semibold tracking-[0.22em] uppercase mb-8">FarmByGaavwala</div>
            <p className="text-white/60 text-base leading-relaxed mb-10 font-serif italic">
              "When you choose Gaavwala, you choose a farmer. You choose purity. You choose India."
            </p>
          </motion.div>

          <div className="space-y-3">
            {[
              { emoji: "✅", text: "100% natural products, zero chemicals" },
              { emoji: "🚚", text: "Free delivery on every order" },
              { emoji: "🤝", text: "Direct from 50+ farmer partners" },
              { emoji: "🔒", text: "Safe, secure checkout always" },
            ].map((item, i) => (
              <motion.div
                key={item.text}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.09 }}
                className="flex items-center gap-3 bg-white/6 border border-white/10 rounded-xl px-4 py-2.5"
              >
                <span className="text-lg">{item.emoji}</span>
                <span className="text-white/65 text-sm">{item.text}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 bg-amber-50/60 flex items-center justify-center p-6 lg:p-12">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          <Link href="/" className="inline-flex items-center gap-1.5 text-stone-500 hover:text-green-800 text-sm font-medium mb-8 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to home
          </Link>

          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <div className="w-10 h-10 rounded-full bg-green-800 flex items-center justify-center">
              <Sprout className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="font-serif text-xl font-bold text-green-900">FarmByGaavwala</div>
              <div className="text-amber-600 text-[9px] font-semibold tracking-widest uppercase">Pure • Natural • Indian</div>
            </div>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-green-900/8 border border-stone-100 p-8 md:p-10">
            <div className="mb-8">
              <h1 className="font-serif text-3xl font-bold text-green-900 mb-1.5">Create account</h1>
              <p className="text-stone-500 text-sm">Join 1200+ families choosing pure Indian food</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-green-900 font-semibold text-sm">Full Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ramesh Kumar"
                  required
                  className="h-12 rounded-xl border-stone-200 focus:border-amber-400 bg-stone-50 text-green-900 placeholder:text-stone-400"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-green-900 font-semibold text-sm">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="h-12 rounded-xl border-stone-200 focus:border-amber-400 bg-stone-50 text-green-900 placeholder:text-stone-400"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-green-900 font-semibold text-sm">Phone <span className="text-stone-400 font-normal">(optional)</span></Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="h-12 rounded-xl border-stone-200 focus:border-amber-400 bg-stone-50 text-green-900 placeholder:text-stone-400"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-green-900 font-semibold text-sm">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    required
                    minLength={6}
                    className="h-12 rounded-xl border-stone-200 focus:border-amber-400 bg-stone-50 text-green-900 placeholder:text-stone-400 pr-11"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-12 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-base shadow-md shadow-amber-900/15 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] mt-1"
                disabled={registerMutation.isPending}
              >
                {registerMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating account…</>
                ) : (
                  "Create My Account"
                )}
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-stone-100 text-center">
              <p className="text-stone-500 text-sm">
                Already a member?{" "}
                <Link href="/login" className="text-green-800 font-bold hover:text-amber-600 transition-colors">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

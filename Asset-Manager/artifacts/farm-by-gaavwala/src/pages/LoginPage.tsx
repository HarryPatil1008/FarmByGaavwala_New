import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sprout, Loader2, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

export default function LoginPage() {
  const [, navigate] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const loginMutation = useLogin({
    mutation: {
      onSuccess(data) {
        login(data.token, data.user);
        toast({ title: "Welcome back!", description: `Namaste, ${data.user.name} 🌿` });
        navigate("/");
      },
      onError() {
        toast({ title: "Login failed", description: "Invalid email or password", variant: "destructive" });
      },
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    loginMutation.mutate({ data: { email, password } });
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
        <div className="absolute inset-0 opacity-[0.04]" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
        }} />

        <div className="relative z-10 text-center max-w-sm">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400/40 flex items-center justify-center mx-auto mb-6 text-5xl"
          >
            🌾
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <div className="font-serif text-4xl font-bold text-white mb-1">FarmBy<span className="text-amber-400">Gaavwala</span></div>
            <div className="text-amber-300/70 text-xs font-semibold tracking-[0.25em] uppercase mb-8">Pure • Natural • Indian</div>
            <p className="text-white/60 text-base leading-relaxed mb-10 font-serif italic">
              "From the hands of Indian farmers, to the heart of your home."
            </p>
          </motion.div>

          <div className="grid grid-cols-3 gap-4">
            {[
              { emoji: "🌿", label: "100% Natural" },
              { emoji: "👨‍🌾", label: "50+ Farmers" },
              { emoji: "🏆", label: "FSSAI Certified" },
            ].map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + i * 0.1 }}
                className="bg-white/6 border border-white/10 rounded-2xl p-3 text-center"
              >
                <div className="text-2xl mb-1">{item.emoji}</div>
                <div className="text-white/55 text-[10px] font-semibold leading-tight">{item.label}</div>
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
              <h1 className="font-serif text-3xl font-bold text-green-900 mb-1.5">Welcome back</h1>
              <p className="text-stone-500 text-sm">Sign in to your Gaavwala account</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-green-900 font-semibold text-sm">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="h-12 rounded-xl border-stone-200 focus:border-amber-400 focus:ring-amber-400/20 bg-stone-50 text-green-900 placeholder:text-stone-400"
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
                    placeholder="••••••••"
                    required
                    className="h-12 rounded-xl border-stone-200 focus:border-amber-400 focus:ring-amber-400/20 bg-stone-50 text-green-900 placeholder:text-stone-400 pr-11"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors">
                    {showPass ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-12 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-bold text-base shadow-md shadow-amber-900/15 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Signing in…</>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-stone-100 text-center">
              <p className="text-stone-500 text-sm">
                New to Gaavwala?{" "}
                <Link href="/signup" className="text-green-800 font-bold hover:text-amber-600 transition-colors">
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

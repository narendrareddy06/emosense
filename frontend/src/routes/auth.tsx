import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BackgroundFX } from "@/components/emosense/BackgroundFX";
import { Navbar } from "@/components/emosense/Navbar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — EmoSense" },
      { name: "description", content: "Sign in or sign up to your EmoSense account." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      if (isSignUp) {
        // Sign Up
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName || email.split("@")[0],
            },
          },
        });

        if (error) throw error;

        if (data.session) {
          toast.success("Welcome to EmoSense!");
          navigate({ to: "/session" });
        } else {
          toast.info("Registration successful! Check your email for confirmation.");
          setIsSignUp(false);
        }
      } else {
        // Sign In
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        toast.success("Logged in successfully.");
        navigate({ to: "/session" });
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An authentication error occurred.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-between">
      <BackgroundFX />
      <Navbar />

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="glass w-full max-w-md rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="text-center">
            <h1 className="font-display text-3xl sm:text-4xl tracking-tight">
              {isSignUp ? "Create account" : "Welcome back"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isSignUp
                ? "Sign up to track your sessions and reflections."
                : "Sign in to EmoSense to continue your journey."}
            </p>
          </div>

          {errorMsg && (
            <div className="flex gap-2 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {isSignUp && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs uppercase tracking-widest text-muted-foreground font-medium pl-1">
                  Display name
                </label>
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <input
                    required
                    type="text"
                    placeholder="Alex"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-xs uppercase tracking-widest text-muted-foreground font-medium pl-1">
                Email address
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <input
                  required
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs uppercase tracking-widest text-muted-foreground font-medium pl-1">
                Password
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              disabled={loading}
              type="submit"
              className="mt-2 w-full rounded-2xl bg-[image:var(--gradient-primary)] text-primary-foreground font-medium h-11 shadow-[var(--shadow-glow)] hover:brightness-110"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Working...
                </span>
              ) : isSignUp ? (
                "Create account"
              ) : (
                "Sign in"
              )}
            </Button>
          </form>

          <div className="text-center text-xs text-muted-foreground">
            {isSignUp ? "Already have an account?" : "New to EmoSense?"}{" "}
            <button
              onClick={() => {
                setErrorMsg(null);
                setIsSignUp((v) => !v);
              }}
              className="text-foreground hover:underline font-medium"
            >
              {isSignUp ? "Sign in" : "Create account"}
            </button>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-muted-foreground/60">
        EmoSense Companion. Private & secure.
      </footer>
    </div>
  );
}

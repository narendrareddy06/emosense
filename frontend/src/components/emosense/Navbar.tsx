import { Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, LogOut, Menu, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { Session } from "@supabase/supabase-js";
import { toast } from "sonner";

const links = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how" },
  { label: "Privacy", href: "#privacy" },
];

export function Navbar() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const isLoggedIn = !!session;
  const userDisplayName = session?.user?.user_metadata?.display_name || session?.user?.email?.split("@")[0] || "User";

  async function handleSignOut() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast.success("Logged out successfully.");
      navigate({ to: "/" });
    } catch (err: any) {
      toast.error(err.message || "Failed to sign out.");
    }
  }

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="sticky top-0 z-50 w-full"
    >
      <div className="mx-auto mt-4 max-w-6xl px-4">
        <div className="glass flex items-center justify-between rounded-2xl px-4 py-2.5 sm:px-5">
          <Link to="/" className="flex items-center">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/5 px-3 py-1.5 text-xs text-muted-foreground">
                  <User className="h-3.5 w-3.5 text-[color:var(--accent)]" />
                  <span>Hello, {userDisplayName}</span>
                </div>
                <Button
                  variant="ghost"
                  onClick={handleSignOut}
                  className="h-9 px-3 rounded-xl hover:bg-white/5 text-muted-foreground hover:text-foreground text-xs"
                >
                  <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sign out
                </Button>
                <Link to="/dashboard">
                  <Button
                    variant="ghost"
                    className="h-9 px-3 rounded-xl hover:bg-white/5 text-muted-foreground hover:text-foreground text-sm"
                  >
                    Dashboard
                  </Button>
                </Link>
                <Link to="/session">
                  <Button className="group h-9 rounded-xl bg-[image:var(--gradient-primary)] px-4 text-sm font-medium text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110">
                    Start session
                    <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/auth" search={{}} params={{}}>
                  <Button variant="ghost" className="h-9 rounded-xl hover:bg-white/5 text-sm text-foreground">
                    Sign in
                  </Button>
                </Link>
                <Link to="/auth" search={{}} params={{}}>
                  <Button className="h-9 rounded-xl bg-[image:var(--gradient-primary)] px-4 text-sm font-medium text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground md:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass mt-2 flex flex-col gap-1 rounded-2xl p-2 md:hidden"
          >
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-white/5 hover:text-foreground"
              >
                {l.label}
              </a>
            ))}

            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/5 px-3 py-2 text-xs text-muted-foreground my-1 mx-2">
                  <User className="h-3.5 w-3.5 text-[color:var(--accent)]" />
                  <span>Hello, {userDisplayName}</span>
                </div>
                <Button
                  onClick={() => {
                    setOpen(false);
                    handleSignOut();
                  }}
                  variant="ghost"
                  className="w-full justify-start rounded-xl hover:bg-white/5 text-sm text-muted-foreground"
                >
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </Button>
                <Link to="/dashboard" onClick={() => setOpen(false)}>
                  <Button variant="ghost" className="w-full justify-start rounded-xl hover:bg-white/5 text-sm text-muted-foreground">
                    Dashboard
                  </Button>
                </Link>
                <Link to="/session" onClick={() => setOpen(false)}>
                  <Button className="mt-1 w-full rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground">
                    Start session
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/auth" onClick={() => setOpen(false)}>
                  <Button variant="ghost" className="w-full justify-start rounded-xl hover:bg-white/5 text-sm text-foreground">
                    Sign in
                  </Button>
                </Link>
                <Link to="/auth" onClick={() => setOpen(false)}>
                  <Button className="mt-1 w-full rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </motion.div>
        )}
      </div>
    </motion.header>
  );
}
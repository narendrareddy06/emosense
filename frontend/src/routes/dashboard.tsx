import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format, parseISO } from "date-fns";
import { Calendar, ChevronLeft, Loader2, MessageSquare, Sparkles } from "lucide-react";
import { BackgroundFX } from "@/components/emosense/BackgroundFX";
import { Navbar } from "@/components/emosense/Navbar";
import { Button } from "@/components/ui/button";
import { EmotionBadge } from "@/components/emosense/EmotionBadge";
import { getSessions, getSessionDetails, SessionResponse } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — EmoSense" },
      { name: "description", content: "View your past sessions and insights." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        toast.error("Please log in to view your dashboard.");
        navigate({ to: "/auth" });
      } else {
        setIsAuthenticated(true);
      }
    });
  }, [navigate]);

  const { data: sessions, isLoading, error } = useQuery({
    queryKey: ["sessions"],
    queryFn: getSessions,
    enabled: !!isAuthenticated,
  });

  const { data: sessionDetails, isLoading: detailsLoading } = useQuery({
    queryKey: ["sessionDetails", selectedSessionId],
    queryFn: () => getSessionDetails(selectedSessionId!),
    enabled: !!selectedSessionId,
  });

  if (isAuthenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-[color:var(--accent)]" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-background font-sans selection:bg-[color:var(--accent)] selection:text-white">
      <BackgroundFX />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-12 md:py-20">
        <AnimatePresence mode="wait">
          {!selectedSessionId ? (
            <motion.div
              key="list"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <div className="mb-10 text-center md:text-left">
                <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                  Your Sessions
                </h1>
                <p className="mt-4 text-muted-foreground md:text-lg">
                  Reflect on your past conversations and insights.
                </p>
              </div>

              {isLoading ? (
                <div className="flex justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-[color:var(--accent)]" />
                </div>
              ) : error ? (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
                  Failed to load sessions. Please try again later.
                </div>
              ) : sessions?.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-white/5 bg-white/[0.02] py-24 text-center">
                  <MessageSquare className="mb-4 h-12 w-12 text-muted-foreground/50" />
                  <h3 className="text-xl font-medium text-foreground">No sessions yet</h3>
                  <p className="mt-2 text-muted-foreground">
                    Start a conversation to see your history here.
                  </p>
                  <Button
                    onClick={() => navigate({ to: "/session" })}
                    className="mt-6 rounded-xl bg-[image:var(--gradient-primary)] px-6 text-primary-foreground"
                  >
                    Start a session
                  </Button>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {sessions?.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => setSelectedSessionId(session.id)}
                      className="group cursor-pointer rounded-2xl border border-white/5 bg-white/[0.02] p-5 transition-all hover:border-[color:var(--accent)]/30 hover:bg-white/[0.04]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          {format(parseISO(session.started_at), "MMM d, yyyy h:mm a")}
                        </div>
                        {session.ended_at ? (
                          <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-500">
                            Completed
                          </span>
                        ) : (
                          <span className="rounded-full bg-yellow-500/10 px-2 py-0.5 text-xs font-medium text-yellow-500">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-sm font-medium text-foreground">Initial Emotion</span>
                        <EmotionBadge emotion={session.initial_emotion} className="scale-90" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="details"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="mx-auto max-w-3xl"
            >
              <Button
                variant="ghost"
                className="mb-6 -ml-4 text-muted-foreground hover:bg-white/5 hover:text-foreground"
                onClick={() => setSelectedSessionId(null)}
              >
                <ChevronLeft className="mr-2 h-4 w-4" /> Back to sessions
              </Button>

              {detailsLoading ? (
                <div className="flex justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-[color:var(--accent)]" />
                </div>
              ) : !sessionDetails ? (
                <div className="text-center text-muted-foreground">Session details not found.</div>
              ) : (
                <div className="space-y-6">
                  {/* Session Insights Panel */}
                  <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 backdrop-blur-xl md:p-8">
                    <h2 className="text-2xl font-bold text-foreground">Session Insights</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {format(parseISO(sessionDetails.started_at), "MMMM d, yyyy 'at' h:mm a")}
                    </p>

                    <div className="mt-8 space-y-8">
                      {sessionDetails.ai_insights?.[0]?.summary && (
                        <div>
                          <h3 className="flex items-center gap-2 text-lg font-semibold text-[color:var(--accent)]">
                            <Sparkles className="h-5 w-5" /> Summary
                          </h3>
                          <p className="mt-2 text-muted-foreground leading-relaxed">
                            {sessionDetails.ai_insights[0].summary}
                          </p>
                        </div>
                      )}

                      {sessionDetails.ai_insights?.[0]?.reflection && (
                        <div>
                          <h3 className="text-lg font-semibold text-foreground">Reflection</h3>
                          <p className="mt-2 text-muted-foreground leading-relaxed">
                            {sessionDetails.ai_insights[0].reflection}
                          </p>
                        </div>
                      )}

                      {sessionDetails.ai_insights?.[0]?.recommendations && (
                        <div>
                          <h3 className="text-lg font-semibold text-foreground">Recommendations</h3>
                          <p className="mt-2 text-muted-foreground leading-relaxed">
                            {sessionDetails.ai_insights[0].recommendations}
                          </p>
                        </div>
                      )}

                      {!sessionDetails.ended_at && (
                        <div className="rounded-xl bg-yellow-500/10 p-4 text-yellow-500">
                          <p className="text-sm">
                            This session is still marked as active and may not have full AI insights yet.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Chat History Panel */}
                  <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 backdrop-blur-xl md:p-8">
                    <h2 className="text-2xl font-bold text-foreground">Conversation History</h2>
                    <div className="mt-6 flex flex-col gap-4">
                      {sessionDetails.messages?.length > 0 ? (
                        sessionDetails.messages.map((msg: any) => (
                          <div
                            key={msg.id}
                            className={`flex w-fit max-w-[85%] flex-col rounded-2xl px-5 py-3 ${
                              msg.sender === "user"
                                ? "self-end bg-[color:var(--accent)] text-white shadow-lg"
                                : "self-start bg-white/10 text-foreground"
                            }`}
                          >
                            <span className="mb-1 text-[10px] uppercase tracking-wider opacity-60">
                              {msg.sender === "user" ? "You" : "EmoSense"}
                            </span>
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                          </div>
                        ))
                      ) : (
                        <div className="text-center text-sm text-muted-foreground">
                          No messages recorded for this session.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

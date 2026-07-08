import { createFileRoute, Link } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Coffee,
  Droplets,
  Mic,
  Paperclip,
  ScanFace,
  Send,
  Sparkles,
  Wind,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackgroundFX } from "@/components/emosense/BackgroundFX";
import { ChatBubble } from "@/components/emosense/ChatBubble";
import { EmotionBadge } from "@/components/emosense/EmotionBadge";
import { SummaryModal } from "@/components/emosense/SummaryModal";
import { TypingIndicator } from "@/components/emosense/TypingIndicator";
import { Button } from "@/components/ui/button";
import { suggestionChips, type MockMessage } from "@/lib/mock-data";
import { sendChat, ApiError, type HistoryMessage } from "@/lib/api";

// ── Search param schema ────────────────────────────────────────────────────

const chatSearchSchema = z.object({
  emotion: z.string().default("Neutral"),
  confidence: z.number().default(0),
});

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Conversation — EmoSense" },
      {
        name: "description",
        content: "A calm, private conversation with EmoSense.",
      },
    ],
  }),
  validateSearch: zodValidator(chatSearchSchema),
  component: ChatPage,
});

const remindersIcon = { Droplets, Coffee, Wind } as const;

// ── Helpers ────────────────────────────────────────────────────────────────

function now() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Convert internal MockMessage[] to the backend HistoryMessage[] format. */
function toHistory(messages: MockMessage[]): HistoryMessage[] {
  return messages.map((m) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: m.content,
  }));
}

// ── Component ─────────────────────────────────────────────────────────────

function ChatPage() {
  const { emotion, confidence } = Route.useSearch();

  const [messages, setMessages] = useState<MockMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [greetingLoaded, setGreetingLoaded] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isSendingRef = useRef(false);

  // ── Session timer ──────────────────────────────────────────────────────

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Auto-scroll ────────────────────────────────────────────────────────

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isTyping]);

  // ── Opening greeting from Gemini ───────────────────────────────────────

  useEffect(() => {
    if (greetingLoaded) return;

    async function loadGreeting() {
      setIsTyping(true);
      try {
        const result = await sendChat({
          emotion,
          confidence,
          message: "__GREETING__",
          history: [],
        });
        setMessages([
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: result.reply,
            timestamp: now(),
          },
        ]);
      } catch {
        // Fallback greeting if Gemini fails
        setMessages([
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content:
              "Hello. I'm here to listen — take your time and share whatever's on your mind.",
            timestamp: now(),
          },
        ]);
      } finally {
        setIsTyping(false);
        setGreetingLoaded(true);
      }
    }

    loadGreeting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Send a message ─────────────────────────────────────────────────────

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || isSendingRef.current) return;

      isSendingRef.current = true;
      setDraft("");

      const userMsg: MockMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content,
        timestamp: now(),
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsTyping(true);

      // Build history including the message we just added (for full context)
      const updatedHistory = toHistory([...messages, userMsg]);

      try {
        const result = await sendChat({
          emotion,
          confidence,
          message: content,
          history: updatedHistory,
        });

        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: result.reply,
            timestamp: now(),
          },
        ]);
      } catch (err) {
        const isGeminiDown =
          err instanceof ApiError && err.statusCode === 502;
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: isGeminiDown
              ? "I'm having trouble responding right now. Please try again in a moment."
              : "Something went wrong on my end. Please try again.",
            timestamp: now(),
          },
        ]);
      } finally {
        setIsTyping(false);
        isSendingRef.current = false;
        // Re-focus textarea after reply
        setTimeout(() => textareaRef.current?.focus(), 50);
      }
    },
    [messages, emotion, confidence]
  );

  // ── Derived values ─────────────────────────────────────────────────────

  const duration = useMemo(() => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s.toString().padStart(2, "0")}s`;
  }, [seconds]);

  const mood = useMemo(() => {
    if (messages.length < 3) return "Settling in";
    if (messages.length < 6) return "Opening up";
    return "Reflective";
  }, [messages.length]);

  const canSend = draft.trim().length > 0 && !isTyping && greetingLoaded;

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="relative min-h-screen">
      <BackgroundFX />
      <div className="mx-auto grid max-w-[1400px] gap-4 px-4 py-4 md:px-6 lg:grid-cols-[280px_minmax(0,1fr)_320px]">

        {/* ── Left sidebar ─────────────────────────────────────────────── */}
        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back home
            </Link>
            <div className="glass overflow-hidden rounded-3xl p-3">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-gradient-to-br from-white/[0.05] to-white/[0.01]">
                <div className="absolute inset-0 grid place-items-center">
                  <div className="relative">
                    <span className="absolute inset-0 -m-2 animate-pulse-ring rounded-full border border-[color:var(--accent)]/60" />
                    <div
                      className="grid h-14 w-14 place-items-center rounded-2xl"
                      style={{
                        background: "var(--gradient-primary)",
                        boxShadow: "var(--shadow-glow)",
                      }}
                    >
                      <ScanFace className="h-6 w-6 text-primary-foreground" />
                    </div>
                  </div>
                </div>
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--success)]" />{" "}
                    Live
                  </span>
                  <span>{Math.round(confidence)}% conf.</span>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="text-xs uppercase tracking-widest text-muted-foreground">
                  Expression may suggest
                </div>
                <div className="font-display text-lg">{emotion}</div>
                <EmotionBadge label={emotion} confidence={confidence / 100} />
              </div>
            </div>
          </div>
        </aside>

        {/* ── Main chat panel ───────────────────────────────────────────── */}
        <section className="glass flex h-[calc(100vh-2rem)] flex-col rounded-3xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/5 px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                style={{ background: "var(--gradient-primary)" }}
              >
                <ScanFace className="h-4 w-4 text-primary-foreground" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">
                  EmoSense companion
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {mood} · {duration}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setSummaryOpen(true)}
                variant="outline"
                className="h-8 rounded-lg border-white/10 bg-white/[0.03] text-xs text-foreground hover:bg-white/[0.06]"
              >
                End session
              </Button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-5 overflow-y-auto px-5 py-6"
          >
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <ChatBubble key={m.id} message={m} />
              ))}
            </AnimatePresence>

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex gap-3">
                <div
                  className="mt-0.5 grid h-8 w-8 place-items-center rounded-xl"
                  style={{ background: "var(--gradient-primary)" }}
                >
                  <ScanFace className="h-4 w-4 text-primary-foreground" />
                </div>
                <TypingIndicator />
              </div>
            )}
          </div>

          {/* Input area */}
          <div className="border-t border-white/5 px-4 py-3">
            {/* Suggestion chips — only show before any user message */}
            {messages.filter((m) => m.role === "user").length === 0 &&
              greetingLoaded && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {suggestionChips.map((c) => (
                    <button
                      key={c}
                      onClick={() => send(c)}
                      disabled={isTyping}
                      className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-muted-foreground transition hover:border-white/20 hover:bg-white/[0.06] hover:text-foreground disabled:opacity-40"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
              className="flex items-end gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2"
            >
              <button
                type="button"
                aria-label="Attach"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-white/5 hover:text-foreground"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Voice"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-white/5 hover:text-foreground"
              >
                <Mic className="h-4 w-4" />
              </button>
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
                rows={1}
                placeholder={
                  greetingLoaded
                    ? "Say what's on your mind…"
                    : "EmoSense is thinking…"
                }
                disabled={!greetingLoaded}
                className="min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground/70 disabled:opacity-50"
              />
              <Button
                type="submit"
                disabled={!canSend}
                size="icon"
                className="h-9 w-9 shrink-0 rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </section>

        {/* ── Right sidebar ─────────────────────────────────────────────── */}
        <aside className="hidden lg:block">
          <div className="sticky top-4 space-y-4">
            <div className="glass rounded-3xl p-5">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                <Sparkles className="h-3 w-3 text-[color:var(--accent)]" />{" "}
                Current session
              </div>
              <Stat label="Facial expression" value={emotion} />
              <Stat label="Conversation mood" value={mood} />
              <Stat label="Duration" value={duration} />
            </div>

            <div className="glass rounded-3xl p-5">
              <div className="mb-3 text-xs uppercase tracking-widest text-muted-foreground">
                Gentle reminders
              </div>
              <ul className="space-y-2">
                {[
                  {
                    icon: "Droplets" as const,
                    label: "Drink water",
                    hint: "A small glass helps.",
                  },
                  {
                    icon: "Coffee" as const,
                    label: "Take a break",
                    hint: "Five minutes is enough.",
                  },
                  {
                    icon: "Wind" as const,
                    label: "Stretch",
                    hint: "Neck, shoulders, breath.",
                  },
                ].map((r) => {
                  const Icon = remindersIcon[r.icon];
                  return (
                    <li
                      key={r.label}
                      className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3 transition hover:bg-white/[0.05]"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-[color:var(--accent)]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm">{r.label}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {r.hint}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="glass flex items-start gap-3 rounded-3xl p-4 text-xs text-muted-foreground">
              <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                EmoSense offers gentle observations, not medical advice. If
                you're in crisis, please contact a local support line.
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Summary modal */}
      <SummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        onRestart={() => (window.location.href = "/session")}
        emotion={{ label: emotion, confidence: confidence / 100 }}
        duration={duration}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-2.5 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  );
}
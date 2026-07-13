import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CameraOff,
  Loader2,
  RefreshCw,
  ScanFace,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackgroundFX } from "@/components/emosense/BackgroundFX";
import { Navbar } from "@/components/emosense/Navbar";
import { ProgressRing } from "@/components/emosense/ProgressRing";
import { EmotionBadge } from "@/components/emosense/EmotionBadge";
import { Button } from "@/components/ui/button";
import { detectEmotion, createSession, ApiError, type EmotionResult } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

export const Route = createFileRoute("/session")({
  head: () => ({
    meta: [
      { title: "Begin a session — EmoSense" },
      {
        name: "description",
        content:
          "A private, gentle scan to help start your EmoSense conversation.",
      },
    ],
  }),
  component: SessionPage,
});

type Phase =
  | "permission"
  | "countdown"
  | "capturing"
  | "analyzing"
  | "ready"
  | "denied"
  | "error";

function SessionPage() {
  const navigate = useNavigate();
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthed, setIsAuthed] = useState(false);

  // Protect route
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        toast.info("Please sign in or sign up to begin a session.");
        navigate({ to: "/auth" });
      } else {
        setIsAuthed(true);
      }
      setAuthChecking(false);
    });
  }, [navigate]);

  const [phase, setPhase] = useState<Phase>("permission");
  const [count, setCount] = useState(3);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EmotionResult | null>(null);
  const [sessionCreating, setSessionCreating] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // ── Camera helpers ──────────────────────────────────────────────────────

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCount(3);
      setPhase("countdown");
    } catch {
      setPhase("denied");
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    if (phase !== "countdown" && phase !== "capturing" && phase !== "analyzing") {
      stopCamera();
    }
  }, [phase, stopCamera]);

  // ── Countdown ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== "countdown") return;
    if (count === 0) {
      setPhase("capturing");
      return;
    }
    const t = setTimeout(() => setCount((c) => c - 1), 850);
    return () => clearTimeout(t);
  }, [phase, count]);

  // ── Capture + API call ────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== "capturing") return;

    async function capture() {
      setPhase("analyzing");
      setProgress(0);

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) {
        setErrorMsg("Camera not available. Please try again.");
        setPhase("error");
        return;
      }

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setErrorMsg("Canvas error. Please try again.");
        setPhase("error");
        return;
      }
      ctx.drawImage(video, 0, 0);

      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/jpeg", 0.92)
      );
      if (!blob) {
        setErrorMsg("Failed to capture image. Please try again.");
        setPhase("error");
        return;
      }

      let v = 0;
      const progressId = setInterval(() => {
        v += 0.03 + Math.random() * 0.025;
        if (v < 0.9) setProgress(v);
      }, 120);

      try {
        const emotionResult = await detectEmotion(blob);
        clearInterval(progressId);
        setProgress(1);
        setResult(emotionResult);
        setTimeout(() => setPhase("ready"), 400);
      } catch (err) {
        clearInterval(progressId);
        if (err instanceof ApiError && err.statusCode === 400) {
          setErrorMsg(
            "No face was detected in the photo. Please face the camera directly and try again."
          );
        } else {
          setErrorMsg(
            "Something went wrong during analysis. Please try again."
          );
        }
        setPhase("error");
      }
    }

    capture();
  }, [phase]);

  function handleRetry() {
    setErrorMsg(null);
    setResult(null);
    setProgress(0);
    setPhase("permission");
  }

  // ── Session creation and navigation ───────────────────────────────────────

  async function handleContinue(emotion: string, confidence: number) {
    setSessionCreating(true);
    try {
      const dbSession = await createSession(emotion, confidence);
      navigate({
        to: "/chat",
        search: {
          session_id: dbSession.id,
          emotion: dbSession.initial_emotion,
          confidence: dbSession.confidence,
        },
      });
    } catch (err: any) {
      toast.error(err.message || "Failed to create chat session.");
    } finally {
      setSessionCreating(false);
    }
  }

  // ── Secondary emotion bars ───────────────────────────────────────────────

  const secondaryEmotions = result
    ? Object.entries(result.probabilities)
        .filter(([label]) => label !== result.emotion)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([label, value]) => ({ label, value }))
    : [];

  if (authChecking || !isAuthed) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <BackgroundFX />
      <Navbar />

      <canvas ref={canvasRef} className="hidden" />

      <main className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <div className="mb-8 flex flex-col gap-2">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground">
            <ShieldCheck className="h-3 w-3 text-[color:var(--accent)]" /> Private
            — frames never leave your device without consent
          </div>
          <h1 className="font-display text-3xl tracking-tight sm:text-4xl">
            A gentle first look
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            We'll take a brief moment to notice your expression. It's only a
            starting point — you decide what's true.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="glass rounded-3xl p-4 sm:p-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-white/[0.04] to-white/[0.01]">
              <ScanBorder active={phase === "analyzing" || phase === "countdown"} />

              <video
                ref={videoRef}
                muted
                playsInline
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                  phase === "countdown" || phase === "capturing" || phase === "analyzing"
                    ? "opacity-100"
                    : "opacity-0 pointer-events-none"
                }`}
                style={{ transform: "scaleX(-1)" }}
              />

              <div className="absolute inset-0 grid place-items-center">
                <AnimatePresence mode="wait">
                  {phase === "permission" && (
                    <motion.div
                      key="perm"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="max-w-xs text-center"
                    >
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.04]">
                        <Camera className="h-6 w-6 text-foreground/80" />
                      </div>
                      <div className="mt-4 font-display text-2xl">Enable camera</div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Used only for this session. You can end anytime.
                      </p>
                      <div className="mt-5 flex justify-center gap-2">
                        <Button
                          onClick={startCamera}
                          className="rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110"
                        >
                          Allow camera <ArrowRight className="ml-1 h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setPhase("denied")}
                          className="rounded-xl border-white/10 bg-white/[0.03] text-foreground hover:bg-white/[0.06]"
                        >
                          Skip
                        </Button>
                      </div>
                    </motion.div>
                  )}

                  {phase === "countdown" && (
                    <motion.div
                      key={`c-${count}`}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 1.4, opacity: 0 }}
                      transition={{ duration: 0.4 }}
                      className="font-display text-8xl gradient-text drop-shadow-lg"
                    >
                      {count === 0 ? "•" : count}
                    </motion.div>
                  )}

                  {(phase === "capturing" || phase === "analyzing") && (
                    <motion.div
                      key="an"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center"
                    >
                      <ProgressRing
                        value={progress}
                        sublabel="detecting facial expression"
                      />
                      <p className="mt-4 text-sm text-muted-foreground">
                        Reading soft signals — this stays between us.
                      </p>
                    </motion.div>
                  )}

                  {phase === "ready" && (
                    <motion.div
                      key="rd"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-center"
                    >
                      <div
                        className="mx-auto grid h-14 w-14 place-items-center rounded-2xl"
                        style={{
                          background: "var(--gradient-primary)",
                          boxShadow: "var(--shadow-glow)",
                        }}
                      >
                        <ScanFace className="h-6 w-6 text-primary-foreground" />
                      </div>
                      <div className="mt-4 font-display text-2xl">All set</div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Your expression was detected — see the card below.
                      </p>
                    </motion.div>
                  )}

                  {phase === "error" && (
                    <motion.div
                      key="err"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="max-w-xs text-center"
                    >
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.04]">
                        <AlertCircle className="h-6 w-6 text-amber-400" />
                      </div>
                      <div className="mt-4 font-display text-xl">
                        Detection failed
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {errorMsg}
                      </p>
                      <Button
                        onClick={handleRetry}
                        className="mt-4 rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110"
                      >
                        <RefreshCw className="mr-2 h-4 w-4" /> Try again
                      </Button>
                    </motion.div>
                  )}

                  {phase === "denied" && (
                    <motion.div
                      key="dn"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center"
                    >
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.04]">
                        <CameraOff className="h-6 w-6 text-foreground/80" />
                      </div>
                      <div className="mt-4 font-display text-2xl">No camera today</div>
                      <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                        That's completely fine — you can start the conversation
                        without it.
                      </p>
                      <Button
                        disabled={sessionCreating}
                        onClick={() => handleContinue("Neutral", 0)}
                        className="mt-4 rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110"
                      >
                        {sessionCreating ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Continue to chat"
                        )}
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <AnimatePresence>
              {phase === "ready" && result && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs uppercase tracking-widest text-muted-foreground">
                        Your expression may suggest
                      </div>
                      <div className="font-display text-2xl">{result.emotion}</div>
                    </div>
                    <EmotionBadge
                      label={result.emotion}
                      confidence={result.confidence / 100}
                    />
                  </div>

                  {secondaryEmotions.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {secondaryEmotions.map((s) => (
                        <div key={s.label}>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{s.label}</span>
                            <span>{Math.round(s.value * 100)}%</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/5">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${s.value * 100}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className="h-full rounded-full bg-[image:var(--gradient-primary)]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex justify-end">
                    <Button
                      disabled={sessionCreating}
                      onClick={() => handleContinue(result.emotion, result.confidence)}
                      className="rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110"
                    >
                      {sessionCreating ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        "Continue to conversation"
                      )}{" "}
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="glass flex flex-col rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="grid h-10 w-10 place-items-center rounded-xl"
                  style={{ background: "var(--gradient-primary)" }}
                >
                  <ScanFace className="h-5 w-5 text-primary-foreground" />
                </div>
                <div>
                  <div className="text-sm font-medium">EmoSense</div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inset-0 animate-ping rounded-full bg-[color:var(--success)] opacity-60" />
                      <span className="relative h-1.5 w-1.5 rounded-full bg-[color:var(--success)]" />
                    </span>
                    Ready when you are
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex-1 space-y-3 overflow-hidden">
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-[92%] rounded-2xl glass px-4 py-3 text-[15px] leading-relaxed"
              >
                {phase === "ready" && result ? (
                  <>
                    Your expression suggests{" "}
                    <span className="text-[color:var(--accent)] font-medium">
                      {result.emotion}
                    </span>{" "}
                    today.
                    <div className="mt-2 text-muted-foreground">
                      I'd love to hear how you're actually feeling — shall we
                      begin?
                    </div>
                  </>
                ) : (
                  <>
                    Hello. Your facial expression could suggest you're in a
                    thoughtful mood today.
                    <div className="mt-2 text-muted-foreground">
                      I'd love to hear how you're actually feeling. How has your
                      day been?
                    </div>
                  </>
                )}
              </motion.div>
              {(phase === "analyzing" || phase === "capturing") && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Detecting facial
                  expression…
                </div>
              )}
            </div>

            <div className="mt-4">
              <div
                className={`flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 ${
                  phase !== "ready" ? "opacity-60" : ""
                }`}
              >
                <input
                  disabled={phase !== "ready"}
                  readOnly
                  placeholder={
                    phase === "ready"
                      ? "Click 'Continue to conversation' to start…"
                      : "Waiting for analysis…"
                  }
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
                />
              </div>
              <p className="mt-2 px-1 text-[11px] text-muted-foreground">
                By continuing, you agree that observations are gentle suggestions
                — never diagnoses.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function ScanBorder({ active }: { active: boolean }) {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 rounded-2xl">
        {["top-3 left-3", "top-3 right-3", "bottom-3 left-3", "bottom-3 right-3"].map(
          (pos, i) => (
            <div key={i} className={`absolute h-6 w-6 ${pos}`}>
              <div
                className={`absolute inset-0 rounded-md border-t-2 border-l-2 border-[color:var(--accent)] ${
                  i === 1 ? "rotate-90" : i === 2 ? "-rotate-90" : i === 3 ? "rotate-180" : ""
                }`}
              />
            </div>
          )
        )}
      </div>
      {active && (
        <motion.div
          initial={{ y: "-100%" }}
          animate={{ y: "100%" }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
          className="pointer-events-none absolute inset-x-0 h-24"
          style={{
            background:
              "linear-gradient(180deg, transparent, oklch(0.78 0.14 230 / 0.35), transparent)",
          }}
        />
      )}
    </>
  );
}
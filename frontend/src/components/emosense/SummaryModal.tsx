import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Clock, Download, RotateCcw, ScanFace, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface EndSessionResult {
  id: string;
  ended_at: string;
  summary: string;
  reflection: string;
  recommendations: string;
  crisis_detected: boolean;
}

export function SummaryModal({
  open,
  onClose,
  onRestart,
  emotion,
  duration,
  insights,
}: {
  open: boolean;
  onClose: () => void;
  onRestart: () => void;
  emotion: { label: string; confidence: number };
  duration: string;
  insights?: EndSessionResult | null;
}) {

  // Generate downloadable text content
  function handleDownload() {
    const summaryText = insights?.summary || "A check-in session with EmoSense.";
    const reflectionText = insights?.reflection || "You spoke about your day.";
    const recommendationsText = insights?.recommendations || "Be gentle with yourself.";

    const content = `EmoSense Companion — Session Summary
=====================================
Initial expression suggest: ${emotion.label} (${Math.round(emotion.confidence * 100)}%)
Session length: ${duration}
Ended at: ${insights?.ended_at ? new Date(insights.ended_at).toLocaleString() : new Date().toLocaleString()}

Summary
-------
${summaryText}

Reflection
----------
${reflectionText}

Gentle Recommendation
---------------------
${recommendationsText}

Crisis Detected: ${insights?.crisis_detected ? "Yes (Safety resources recommended)" : "No"}

Thank you for reflecting with EmoSense.
`;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `emosense-summary-${insights?.id || "session"}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="glass-strong relative z-10 w-full max-w-lg overflow-hidden rounded-3xl p-7"
          >
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground">
              <Sparkles className="h-3 w-3 text-[color:var(--accent)]" />
              Session summary
            </div>
            <h3 className="font-display text-3xl tracking-tight">Thank you for sharing.</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              A quiet reflection on what we talked about. This has been saved to your account.
            </p>

            {insights?.crisis_detected && (
              <div className="mt-4 flex gap-2.5 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-xs leading-normal text-red-400">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <div>
                  <span className="font-semibold block mb-0.5">Please take care:</span>
                  If you are in deep distress or self-harming, please reach out to a support line. 
                  You don't have to carry this alone.
                </div>
              </div>
            )}

            <div className="mt-6 grid gap-3">
              <Row icon={<ScanFace className="h-4 w-4" />} label="Facial expression suggest">
                <span className="text-foreground">{emotion.label}</span>
                <span className="ml-2 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-muted-foreground">
                  {Math.round(emotion.confidence * 100)}%
                </span>
              </Row>
              <Row icon={<Clock className="h-4 w-4" />} label="Session length">
                <span className="text-foreground">{duration}</span>
              </Row>
              
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed text-muted-foreground">
                <span className="mb-1 block text-xs uppercase tracking-widest text-foreground/70">
                  Reflection
                </span>
                {insights?.reflection || "You took a moment to reflect and talk about what matters."}
              </div>
              
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed text-muted-foreground">
                <span className="mb-1 block text-xs uppercase tracking-widest text-foreground/70">
                  Gentle recommendation
                </span>
                {insights?.recommendations || "Try a 4-minute breathing pause tonight. Be gentle with yourself."}
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={onRestart}
                className="flex-1 rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110"
              >
                <RotateCcw className="mr-2 h-4 w-4" /> Start new session
              </Button>
              <Button
                onClick={handleDownload}
                variant="outline"
                className="flex-1 rounded-xl border-white/10 bg-white/[0.03] text-foreground hover:bg-white/[0.06]"
              >
                <Download className="mr-2 h-4 w-4" /> Download summary
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="text-foreground/70">{icon}</span> {label}
      </div>
      <div className="text-sm">{children}</div>
    </div>
  );
}
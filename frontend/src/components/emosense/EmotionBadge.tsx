import { Sparkles } from "lucide-react";

export function EmotionBadge({
  label,
  confidence,
}: {
  label: string;
  confidence: number;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs">
      <Sparkles className="h-3 w-3 text-[color:var(--accent)]" />
      <span className="text-muted-foreground">May suggest</span>
      <span className="font-medium text-foreground">{label}</span>
      <span className="ml-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-muted-foreground">
        {Math.round(confidence * 100)}%
      </span>
    </div>
  );
}
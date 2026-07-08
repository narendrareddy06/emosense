export function TypingIndicator() {
  return (
    <div className="inline-flex items-center gap-1 rounded-2xl bg-white/[0.04] px-3 py-2">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-foreground/60"
          style={{ animation: `typing-dot 1.2s ease-in-out ${i * 0.15}s infinite` }}
        />
      ))}
    </div>
  );
}
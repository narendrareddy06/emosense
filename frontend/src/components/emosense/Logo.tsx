import { motion } from "framer-motion";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative grid h-8 w-8 place-items-center rounded-xl"
        style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-glow)" }}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3c4.5 0 8 3.4 8 7.6 0 4-3 6.4-5.5 7.6l-.5 3-3-2.5C6.7 18.4 4 15.7 4 10.6 4 6.4 7.5 3 12 3z" />
          <circle cx="9.5" cy="10.5" r="0.9" fill="currentColor" />
          <circle cx="14.5" cy="10.5" r="0.9" fill="currentColor" />
          <path d="M9.5 14c1 1 3.5 1 5 0" />
        </svg>
      </motion.div>
      <span className="font-display text-xl tracking-tight">
        Emo<span className="gradient-text">Sense</span>
      </span>
    </div>
  );
}
import { motion } from "framer-motion";
import { ScanFace, User } from "lucide-react";
import type { MockMessage } from "@/lib/mock-data";

export function ChatBubble({ message }: { message: MockMessage }) {
  const isAI = message.role === "assistant";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={`flex w-full gap-3 ${isAI ? "" : "flex-row-reverse"}`}
    >
      <div
        className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
          isAI ? "" : "bg-white/5"
        }`}
        style={
          isAI
            ? { background: "var(--gradient-primary)", boxShadow: "var(--shadow-glow)" }
            : undefined
        }
      >
        {isAI ? <ScanFace className="h-4 w-4 text-primary-foreground" /> : <User className="h-4 w-4 text-muted-foreground" />}
      </div>
      <div className={`flex max-w-[78%] flex-col gap-1 ${isAI ? "items-start" : "items-end"}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
            isAI
              ? "glass text-foreground"
              : "bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-glow)]"
          }`}
        >
          {message.content}
        </div>
        <span className="px-1 text-[11px] text-muted-foreground">{message.timestamp}</span>
      </div>
    </motion.div>
  );
}
import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { ScanFace, User, Volume2, Loader2, Square } from "lucide-react";
import type { MockMessage } from "@/lib/mock-data";
import { synthesizeVoice } from "@/lib/api";
import { toast } from "sonner";

export function ChatBubble({ message }: { message: MockMessage }) {
  const isAI = message.role === "assistant";
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handlePlayVoice = async () => {
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      return;
    }

    if (audioRef.current) {
      audioRef.current.play();
      setIsPlaying(true);
      return;
    }

    try {
      setIsSynthesizing(true);
      const res = await synthesizeVoice(message.content);
      if (res.success && res.audio_base64) {
        const audio = new Audio("data:audio/wav;base64," + res.audio_base64);
        audioRef.current = audio;
        
        audio.onended = () => {
          setIsPlaying(false);
        };
        
        audio.play();
        setIsPlaying(true);
      } else {
        toast.error("Failed to load voice.");
      }
    } catch (err) {
      toast.error("Voice synthesis failed.");
    } finally {
      setIsSynthesizing(false);
    }
  };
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
        <div className="flex items-center gap-3">
          <span className="px-1 text-[11px] text-muted-foreground">{message.timestamp}</span>
          {isAI && (
            <button
              type="button"
              onClick={handlePlayVoice}
              disabled={isSynthesizing}
              className="flex items-center justify-center rounded-full bg-white/5 p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground transition-colors"
              title="Play voice"
            >
              {isSynthesizing ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : isPlaying ? (
                <Square className="h-3 w-3" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
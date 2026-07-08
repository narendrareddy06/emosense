import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Camera,
  MessageCircle,
  MessagesSquare,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import * as Icons from "lucide-react";
import { BackgroundFX } from "@/components/emosense/BackgroundFX";
import { Footer } from "@/components/emosense/Footer";
import { Navbar } from "@/components/emosense/Navbar";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  faqItems,
  featureCards,
  howItWorksSteps,
  testimonials,
} from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <BackgroundFX />
      <Navbar />
      <Hero />
      <Features />
      <HowItWorks />
      <Testimonials />
      <FAQ />
      <Footer />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative mx-auto max-w-6xl px-6 pt-16 pb-24 sm:pt-24 sm:pb-32">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="mx-auto max-w-3xl text-center"
      >
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground">
          <Sparkles className="h-3 w-3 text-[color:var(--accent)]" />
          A calmer way to check in
        </div>
        <h1 className="mt-6 font-display text-5xl leading-[1.05] tracking-tight sm:text-7xl">
          We're here to
          <br />
          <span className="gradient-text">listen.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          EmoSense begins every conversation with a simple facial expression, then listens to what truly matters — your words. Never a diagnosis, only a gentle place to begin.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/session">
            <Button className="group h-11 rounded-xl bg-[image:var(--gradient-primary)] px-5 text-sm text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110">
              Start session
              <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
          </Link>
          <a href="#how">
            <Button
              variant="outline"
              className="h-11 rounded-xl border-white/10 bg-white/[0.03] px-5 text-sm text-foreground hover:bg-white/[0.06]"
            >
              How it works
            </Button>
          </a>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Private by design</span>
          <span className="inline-flex items-center gap-1.5"><ScanFace className="h-3.5 w-3.5" /> On-device analysis</span>
          <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" /> Never a diagnosis</span>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.2, ease: "easeOut" }}
        className="glass-strong relative mx-auto mt-16 max-w-4xl overflow-hidden rounded-3xl p-3 shadow-[var(--shadow-elevated)]"
      >
        <div className="grid gap-3 md:grid-cols-[1fr_1.2fr]">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white/[0.06] to-white/[0.01] p-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[color:var(--success)] opacity-70" />
                  <span className="relative h-2 w-2 rounded-full bg-[color:var(--success)]" />
                </span>
                Camera active
              </div>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Live</span>
            </div>
            <div className="mt-4 grid aspect-square place-items-center rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_center,rgba(109,93,246,0.25),transparent_65%)]">
              <div className="relative">
                <span className="absolute inset-0 -m-3 animate-pulse-ring rounded-full border border-[color:var(--accent)]/60" />
                <div className="grid h-16 w-16 place-items-center rounded-2xl" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-glow)" }}>
                  <ScanFace className="h-7 w-7 text-primary-foreground" />
                </div>
              </div>
            </div>
            <div className="mt-4">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">May suggest</div>
              <div className="font-display text-xl">Calm with a hint of tension</div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                <motion.div initial={{ width: 0 }} animate={{ width: "86%" }} transition={{ duration: 1.4, delay: 0.6 }} className="h-full bg-[image:var(--gradient-primary)]" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.02] p-5">
            <div className="text-xs text-muted-foreground">EmoSense</div>
            <div className="mt-3 space-y-3">
              <div className="glass max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed">
                Your expression may suggest a quiet weight today. I could be reading it wrong — how are you actually feeling?
              </div>
              <div className="ml-auto max-w-[75%] rounded-2xl bg-[image:var(--gradient-primary)] px-4 py-3 text-sm text-primary-foreground">
                It was a long week. I don't know where to start.
              </div>
              <div className="glass max-w-[70%] rounded-2xl px-4 py-3 text-sm leading-relaxed">
                That's okay. What's the first small thing that comes to mind?
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-6 py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl tracking-tight sm:text-5xl">Designed to feel <span className="gradient-text">human.</span></h2>
        <p className="mt-3 text-sm text-muted-foreground">A quiet layer of intelligence, held to the softest standards of care.</p>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {featureCards.map((f, i) => {
          const Icon = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[f.icon] ?? Sparkles;
          return (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              whileHover={{ y: -4 }}
              className="glass group relative overflow-hidden rounded-3xl p-6"
            >
              <div
                className="absolute -right-16 -top-16 h-40 w-40 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-40"
                style={{ background: "var(--gradient-primary)" }}
              />
              <div className="relative">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04]">
                  <Icon className="h-5 w-5 text-[color:var(--accent)]" />
                </div>
                <h3 className="mt-5 font-display text-2xl">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.description}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function HowItWorks() {
  const iconMap = { Camera, Sparkles, MessageCircle, MessagesSquare } as const;
  return (
    <section id="how" className="mx-auto max-w-6xl px-6 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground">
          How it works
        </div>
        <h2 className="mt-4 font-display text-4xl tracking-tight sm:text-5xl">Three quiet steps.</h2>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {howItWorksSteps.map((s, i) => {
          const Icon = iconMap[s.icon as keyof typeof iconMap] ?? Sparkles;
          return (
            <motion.div
              key={s.step}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="glass relative rounded-3xl p-6"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-4xl text-muted-foreground/60">{s.step}</span>
                <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--gradient-primary)" }}>
                  <Icon className="h-5 w-5 text-primary-foreground" />
                </div>
              </div>
              <h3 className="mt-8 font-display text-2xl">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section id="about" className="mx-auto max-w-6xl px-6 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl tracking-tight sm:text-5xl">Words from early listeners.</h2>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {testimonials.map((t, i) => (
          <motion.blockquote
            key={t.name}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, delay: i * 0.08 }}
            className="glass rounded-3xl p-6"
          >
            <div className="flex gap-0.5">
              {Array.from({ length: 5 }).map((_, k) => (
                <Star key={k} className="h-3.5 w-3.5 fill-[color:var(--accent)] text-[color:var(--accent)]" />
              ))}
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-foreground/90">&ldquo;{t.quote}&rdquo;</p>
            <footer className="mt-6 flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] font-display">
                {t.name[0]}
              </div>
              <div>
                <div className="text-sm">{t.name}</div>
                <div className="text-xs text-muted-foreground">{t.role}</div>
              </div>
            </footer>
          </motion.blockquote>
        ))}
      </div>
    </section>
  );
}

function FAQ() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
      <div className="text-center">
        <div id="privacy" className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground">
          Frequently asked
        </div>
        <h2 className="mt-4 font-display text-4xl tracking-tight sm:text-5xl">Care, in the details.</h2>
      </div>
      <Accordion type="single" collapsible className="mt-10 space-y-2">
        {faqItems.map((item, i) => (
          <AccordionItem
            key={i}
            value={`item-${i}`}
            className="glass rounded-2xl border border-white/10 px-5"
          >
            <AccordionTrigger className="text-left text-[15px] hover:no-underline">
              {item.q}
            </AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
              {item.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
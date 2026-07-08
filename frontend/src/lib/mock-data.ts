export const featureCards = [
  {
    icon: "ScanFace",
    title: "Expression Recognition",
    description:
      "A gentle first read of your facial expression — never a diagnosis, just a place to begin.",
  },
  {
    icon: "MessagesSquare",
    title: "AI Companion",
    description:
      "A calm, thoughtful conversation partner that listens without judgment and reflects with care.",
  },
  {
    icon: "ShieldCheck",
    title: "Private Conversations",
    description:
      "Your camera frames are processed on-device. Nothing is stored unless you choose to save it.",
  },
] as const;

export const howItWorksSteps = [
  {
    step: "01",
    icon: "Camera",
    title: "Open your camera",
    description:
      "Grant camera access for a brief, private scan. You stay in control the entire time.",
  },
  {
    step: "02",
    icon: "Sparkles",
    title: "Understand your expression",
    description:
      "EmoSense offers a soft observation about how you might be feeling — a gentle starting point.",
  },
  {
    step: "03",
    icon: "MessageCircle",
    title: "Start the conversation",
    description:
      "Talk about your day, your worries, or anything on your mind. We're here to listen.",
  },
] as const;

export const testimonials = [
  {
    quote:
      "It felt like the first product that met me where I was, without pushing me to explain myself first.",
    name: "Amelia Chen",
    role: "Product Designer",
  },
  {
    quote:
      "The way EmoSense phrases things — as a possibility, not a verdict — made me feel safe to open up.",
    name: "Rahul Verma",
    role: "Graduate Student",
  },
  {
    quote:
      "A rare piece of software that feels genuinely calm. I use it after difficult days.",
    name: "Sofia Alvarez",
    role: "Founder, Kindred",
  },
] as const;

export const faqItems = [
  {
    q: "Does EmoSense actually know how I feel?",
    a: "No. EmoSense offers a gentle observation about what your facial expression could suggest. It's a conversation starter — you decide what's true for you.",
  },
  {
    q: "Where do my camera frames go?",
    a: "Frames are processed briefly, in-session, and are never retained by default. You can end a session at any time.",
  },
  {
    q: "Is EmoSense a replacement for therapy?",
    a: "No. EmoSense is a companion that helps you reflect. If you're in crisis, please reach out to a licensed professional or a local support line.",
  },
  {
    q: "Can I use EmoSense without the camera?",
    a: "Yes. You can skip the expression step and begin the conversation directly whenever you prefer.",
  },
  {
    q: "Who can see my conversations?",
    a: "Only you. Sessions are private, and summaries stay on your device unless you export them.",
  },
] as const;

export type MockMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: string;
};

export const initialMessages: MockMessage[] = [
  {
    id: "m1",
    role: "assistant",
    content:
      "Hello. Your facial expression could suggest you're carrying a lot today — but I could be reading it wrong. How are you actually feeling right now?",
    timestamp: "just now",
  },
];

export const suggestionChips = [
  "I'm feeling stressed",
  "I need advice",
  "I want to talk",
  "My day wasn't great",
] as const;

export const gentleReminders = [
  { icon: "Droplets", label: "Drink water", hint: "A small glass helps." },
  { icon: "Coffee", label: "Take a break", hint: "Five minutes is enough." },
  { icon: "Wind", label: "Stretch", hint: "Neck, shoulders, breath." },
] as const;

export const mockEmotion = {
  label: "Calm with a hint of tension",
  confidence: 0.86,
  secondary: [
    { label: "Calm", value: 0.62 },
    { label: "Tension", value: 0.24 },
    { label: "Focus", value: 0.14 },
  ],
};
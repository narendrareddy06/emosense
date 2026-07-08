/**
 * EmoSense API Client
 * ===================
 * Typed functions for communicating with the FastAPI backend.
 *
 * All API calls go through this module — the frontend never calls
 * external AI services directly.
 *
 * Base URL: VITE_API_URL env var (defaults to http://localhost:8000)
 */

const BASE_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://localhost:8000";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface EmotionResult {
  success: boolean;
  emotion: string;
  confidence: number; // percentage 0–100
  probabilities: Record<string, number>;
}

export interface HistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatPayload {
  emotion: string;
  confidence: number;
  message: string;
  history: HistoryMessage[];
}

export interface ChatResult {
  reply: string;
  timestamp: string;
  emotion: string;
}

// ---------------------------------------------------------------------------
// Error class
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.ok) {
    return res.json() as Promise<T>;
  }

  let message = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    message = body?.message || body?.detail || message;
  } catch {
    // ignore parse error
  }
  throw new ApiError(res.status, message);
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

/**
 * Send an image blob to POST /detect-emotion.
 *
 * @param imageBlob  Raw image data captured from the webcam canvas.
 * @returns          Detected emotion label, confidence, and per-class probabilities.
 * @throws           ApiError(400) when no face is found.
 * @throws           ApiError(422) when the image cannot be decoded.
 * @throws           ApiError(503) when the model is not loaded.
 */
export async function detectEmotion(imageBlob: Blob): Promise<EmotionResult> {
  const form = new FormData();
  form.append("image", imageBlob, "capture.jpg");

  const res = await fetch(`${BASE_URL}/detect-emotion`, {
    method: "POST",
    body: form,
  });

  return handleResponse<EmotionResult>(res);
}

/**
 * Send a chat message to POST /chat.
 *
 * Pass message = "__GREETING__" to request the opening AI message without
 * any user text (used immediately after emotion detection).
 *
 * @param payload  emotion, confidence, message, and full conversation history.
 * @returns        AI reply text, UTC timestamp, and echoed emotion.
 * @throws         ApiError(502) when Gemini is unavailable.
 */
export async function sendChat(payload: ChatPayload): Promise<ChatResult> {
  const res = await fetch(`${BASE_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return handleResponse<ChatResult>(res);
}

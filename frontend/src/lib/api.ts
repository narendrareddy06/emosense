import { supabase } from "./supabase";

/**
 * EmoSense API Client
 * ===================
 * Typed functions for communicating with the FastAPI backend.
 * Automatically appends the Supabase active session JWT to all headers.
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
  session_id: string;
  emotion: string;
  confidence: number;
  message: string;
  history?: HistoryMessage[];
}

export interface ChatResult {
  reply: string;
  timestamp: string;
  emotion: string;
}

export interface SessionResponse {
  id: string;
  user_id: string;
  initial_emotion: string;
  confidence: number;
  started_at: string;
  ended_at?: string;
}

export interface EndSessionResult {
  id: string;
  ended_at: string;
  summary: string;
  reflection: string;
  recommendations: string;
  crisis_detected: boolean;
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

async function getHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // Append JWT token if logged in
  const { data } = await supabase.auth.getSession();
  if (data?.session?.access_token) {
    headers["Authorization"] = `Bearer ${data.session.access_token}`;
  }
  return headers;
}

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
 */
export async function detectEmotion(imageBlob: Blob): Promise<EmotionResult> {
  const form = new FormData();
  form.append("image", imageBlob, "capture.jpg");

  // Fetch token manually for multipart requests
  const headers: Record<string, string> = {};
  const { data } = await supabase.auth.getSession();
  if (data?.session?.access_token) {
    headers["Authorization"] = `Bearer ${data.session.access_token}`;
  }

  const res = await fetch(`${BASE_URL}/detect-emotion`, {
    method: "POST",
    headers,
    body: form,
  });

  return handleResponse<EmotionResult>(res);
}

/**
 * Create a new conversation session in the database.
 */
export async function createSession(
  initialEmotion: string,
  confidence: number
): Promise<SessionResponse> {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}/sessions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      initial_emotion: initialEmotion,
      confidence,
    }),
  });

  return handleResponse<SessionResponse>(res);
}

/**
 * End a conversation session and generate AI summary/reflection.
 */
export async function endSession(session_id: string): Promise<EndSessionResult> {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}/sessions/${session_id}/end`, {
    method: "POST",
    headers,
  });

  return handleResponse<EndSessionResult>(res);
}

/**
 * Get details of a single session (including past messages).
 */
export async function getSessionDetails(session_id: string): Promise<any> {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}/sessions/${session_id}`, {
    method: "GET",
    headers,
  });

  return handleResponse<any>(res);
}

/**
 * Retrieve all past conversation sessions for the logged-in user.
 */
export async function getSessions(): Promise<SessionResponse[]> {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}/sessions`, {
    method: "GET",
    headers,
  });

  return handleResponse<SessionResponse[]>(res);
}

/**
 * Send a chat message to POST /chat.
 */
export async function sendChat(payload: ChatPayload): Promise<ChatResult> {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  return handleResponse<ChatResult>(res);
}

/**
 * Transcribe an audio blob using Sarvam AI.
 */
export async function transcribeVoice(audioBlob: Blob): Promise<{ success: boolean; text: string }> {
  const form = new FormData();
  form.append("audio", audioBlob, "voice.wav");

  const headers: Record<string, string> = {};
  const { data } = await supabase.auth.getSession();
  if (data?.session?.access_token) {
    headers["Authorization"] = `Bearer ${data.session.access_token}`;
  }

  const res = await fetch(`${BASE_URL}/voice/transcribe`, {
    method: "POST",
    headers,
    body: form,
  });

  return handleResponse<{ success: boolean; text: string }>(res);
}

/**
 * Synthesize text into speech base64 audio using Sarvam AI.
 */
export async function synthesizeVoice(text: string, speaker: string = "meera"): Promise<{ success: boolean; audio_base64: string }> {
  const headers = await getHeaders();
  const res = await fetch(`${BASE_URL}/voice/synthesize`, {
    method: "POST",
    headers,
    body: JSON.stringify({ text, speaker }),
  });

  return handleResponse<{ success: boolean; audio_base64: string }>(res);
}

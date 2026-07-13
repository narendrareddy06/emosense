import { createClient } from "@supabase/supabase-js";

// Vite env vars
const supabaseUrl =
  (import.meta as any).env?.VITE_SUPABASE_URL || "https://zhefhmslzlwllosguaoi.supabase.co";
const supabaseAnonKey =
  (import.meta as any).env?.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpoZWZobXNsemx3bGxvc2d1YW9pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM4NTEwNzEsImV4cCI6MjA5OTQyNzA3MX0.lIadnO7zK4dKW8t2atgdpVb2Y1nwZQHyjh3jBesBBtM";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

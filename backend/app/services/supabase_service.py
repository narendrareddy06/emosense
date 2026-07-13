"""
Supabase Service
================
Manages all direct database interactions with Supabase (sessions, messages, profiles, insights).

Uses RLS policies set up in Postgres to verify that authenticated users can only
view and update their own data.
"""

from __future__ import annotations

import logging
from typing import List, Dict, Any
from uuid import UUID

from supabase import create_client, Client

logger = logging.getLogger(__name__)


class SupabaseService:
    """Helper service to perform database queries on Supabase."""

    def __init__(self, supabase_url: str, supabase_anon_key: str) -> None:
        """Initialise the Supabase client.

        Args:
            supabase_url: The Supabase project URL.
            supabase_anon_key: The Supabase anon/publishable API key.
        """
        self.url = supabase_url
        self.anon_key = supabase_anon_key

        if not supabase_url or not supabase_anon_key:
            logger.warning("Supabase URL or Anon Key is missing. DB features will fail.")
            self._client = None
        else:
            try:
                self._client: Client = create_client(supabase_url, supabase_anon_key)
                logger.info("SupabaseService successfully initialised.")
            except Exception as exc:
                logger.error("Failed to initialise Supabase client: %s", exc)
                self._client = None

    def _get_client_for_user(self, user_token: str) -> Client:
        """Return a Supabase client scoped to the authenticated user.

        By passing the user's JWT token in the headers, all queries made with
        this client will respect Row Level Security (RLS) policies.
        """
        if not self._client:
            raise RuntimeError("Supabase client is not initialised.")
        
        # Instantiate a user-specific client by copying headers
        client = create_client(self.url, self.anon_key)
        client.postgrest.auth(user_token)
        return client

    # ── Sessions ─────────────────────────────────────────────────────────────

    def create_session(
        self, user_token: str, user_id: str, emotion: str, confidence: float
    ) -> Dict[str, Any]:
        """Create a new chat session in the database.

        Args:
            user_token: The authenticated user's JWT.
            user_id: The authenticated user's UUID.
            emotion: The initial detected emotion.
            confidence: The emotion detection confidence (0-100).
        """
        client = self._get_client_for_user(user_token)
        data = {
            "user_id": user_id,
            "initial_emotion": emotion,
            "confidence": confidence,
        }
        res = client.table("sessions").insert(data).execute()
        if not res.data:
            raise RuntimeError("Failed to create session.")
        return res.data[0]

    def get_sessions(self, user_token: str) -> List[Dict[str, Any]]:
        """Retrieve all sessions for the authenticated user, ordered by started_at desc."""
        client = self._get_client_for_user(user_token)
        res = (
            client.table("sessions")
            .select("*, ai_insights(*)")
            .order("started_at", desc=True)
            .execute()
        )
        return res.data

    def get_session(self, user_token: str, session_id: str) -> Dict[str, Any]:
        """Retrieve a single session by ID along with its insights and messages."""
        client = self._get_client_for_user(user_token)
        
        # Get session details
        res_session = client.table("sessions").select("*, ai_insights(*)").eq("id", session_id).execute()
        if not res_session.data:
            raise KeyError("Session not found or access denied.")
        
        session_data = res_session.data[0]
        
        # Get messages ordered by creation time
        res_messages = (
            client.table("messages")
            .select("*")
            .eq("session_id", session_id)
            .order("created_at", desc=False)
            .execute()
        )
        
        session_data["messages"] = res_messages.data
        return session_data

    def end_session(self, user_token: str, session_id: str) -> Dict[str, Any]:
        """Mark a session as ended by setting ended_at to the current time."""
        client = self._get_client_for_user(user_token)
        from datetime import datetime, timezone
        
        data = {"ended_at": datetime.now(timezone.utc).isoformat()}
        res = client.table("sessions").update(data).eq("id", session_id).execute()
        if not res.data:
            raise KeyError("Session not found or access denied.")
        return res.data[0]

    # ── Messages ─────────────────────────────────────────────────────────────

    def save_message(
        self, user_token: str, session_id: str, sender: str, message: str
    ) -> Dict[str, Any]:
        """Save a single message (user or assistant) to the database."""
        client = self._get_client_for_user(user_token)
        data = {
            "session_id": session_id,
            "sender": sender,
            "message": message,
        }
        res = client.table("messages").insert(data).execute()
        if not res.data:
            raise RuntimeError("Failed to save message.")
        return res.data[0]

    def get_messages(self, user_token: str, session_id: str) -> List[Dict[str, Any]]:
        """Retrieve all messages for a session, sorted by creation date."""
        client = self._get_client_for_user(user_token)
        res = (
            client.table("messages")
            .select("*")
            .eq("session_id", session_id)
            .order("created_at", desc=False)
            .execute()
        )
        return res.data

    # ── AI Insights ──────────────────────────────────────────────────────────

    def save_insights(
        self,
        user_token: str,
        session_id: str,
        summary: str,
        reflection: str,
        recommendations: str,
        crisis_detected: bool,
    ) -> Dict[str, Any]:
        """Save or overwrite the AI-generated insights for a completed session."""
        client = self._get_client_for_user(user_token)
        data = {
            "session_id": session_id,
            "summary": summary,
            "reflection": reflection,
            "recommendations": recommendations,
            "crisis_detected": crisis_detected,
        }
        res = client.table("ai_insights").upsert(data, on_conflict="session_id").execute()
        if not res.data:
            raise RuntimeError("Failed to save AI insights.")
        return res.data[0]

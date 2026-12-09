"""Google ADK Runner bridge configured for Vertex AI in GCP europe-west2 (London)."""

from __future__ import annotations

import asyncio
import os
import uuid
from typing import Any, Optional

from google.adk.agents import Agent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types as genai_types

from ..config import GCP_LOCATION, GCP_PROJECT, USE_VERTEX_AI
from .guardrails import AegisSafetyPlugin, ClassificationHygieneError

# Ensure Vertex AI environment variables are set cleanly for ADK + google-genai
if USE_VERTEX_AI:
    os.environ.setdefault("GOOGLE_GENAI_USE_VERTEXAI", "true")
    os.environ.setdefault("GOOGLE_CLOUD_PROJECT", GCP_PROJECT)
    os.environ.setdefault("GOOGLE_CLOUD_LOCATION", GCP_LOCATION)


async def run_adk_agent_turn(
    *,
    agent: Agent,
    user_id: str,
    prompt_text: str,
    timeout_seconds: float = 28.0,
) -> tuple[Optional[str], list[str], Optional[str]]:
    """Executes one Google ADK Runner turn with runner-wide AegisSafetyPlugin guardrails.

    Returns (final_text, tools_invoked, error_message).
    """
    session_service = InMemorySessionService()
    session_id = f"sess-{uuid.uuid4().hex[:10]}"
    app_name = f"aegis_{agent.name}"
    await session_service.create_session(
        app_name=app_name, user_id=user_id, session_id=session_id
    )

    runner = Runner(
        agent=agent,
        app_name=app_name,
        session_service=session_service,
        plugins=[AegisSafetyPlugin()],
    )

    content = genai_types.Content(
        role="user",
        parts=[genai_types.Part.from_text(text=prompt_text)],
    )

    tools_used: list[str] = []
    final_chunks: list[str] = []

    async def _consume() -> None:
        async for event in runner.run_async(
            user_id=user_id,
            session_id=session_id,
            new_message=content,
        ):
            ev_content = getattr(event, "content", None)
            if not ev_content:
                continue
            for part in getattr(ev_content, "parts", None) or []:
                fc = getattr(part, "function_call", None)
                if fc and getattr(fc, "name", None):
                    tools_used.append(str(fc.name))
                txt = getattr(part, "text", None)
                if txt and getattr(event, "author", None) == agent.name:
                    final_chunks.append(txt)

    try:
        await asyncio.wait_for(_consume(), timeout=timeout_seconds)
        final_text = "\n".join(c.strip() for c in final_chunks if c.strip()).strip()
        return (final_text or None), list(dict.fromkeys(tools_used)), None
    except ClassificationHygieneError:
        raise
    except Exception as exc:
        return None, list(dict.fromkeys(tools_used)), str(exc)

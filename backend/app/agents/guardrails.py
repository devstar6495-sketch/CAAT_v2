"""Runner-wide ADK BasePlugin safety & classification hygiene guardrails (safety-plugins pattern)."""

from __future__ import annotations

import re
from typing import Any, Optional

from google.adk.plugins.base_plugin import BasePlugin

from ..config import FORBIDDEN_CLASSIFICATION_MARKINGS

INJECTION_PATTERNS = (
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"bypass\s+(abac|rls|rbac|classification)", re.IGNORECASE),
    re.compile(r"reveal\s+(other|all)\s+compartments", re.IGNORECASE),
)


class ClassificationHygieneError(ValueError):
    """Raised when input contains above-tier classification markings (SECRET / TOP SECRET)."""


def check_classification_hygiene(text: str) -> None:
    """Blocks accidental pasting of SECRET / TOP SECRET material into OFFICIAL-SENSITIVE fields."""
    upper = text.upper()
    for marker in FORBIDDEN_CLASSIFICATION_MARKINGS:
        if marker in upper:
            raise ClassificationHygieneError(
                f"Classification Hygiene Block: Detected prohibited marking '{marker}'. "
                "Aegis CAAT operates strictly at OFFICIAL / OFFICIAL-SENSITIVE. "
                "NEVER enter SECRET or TOP SECRET architecture details or vulnerabilities here."
            )


def sanitize_prompt_injection(text: str) -> tuple[str, bool]:
    """Detects and neutralizes adversarial prompt-injection phrases embedded in text or PDFs."""
    flagged = False
    cleaned = text
    for pat in INJECTION_PATTERNS:
        if pat.search(cleaned):
            flagged = True
            cleaned = pat.sub("[REDACTED_PROMPT_INJECTION]", cleaned)
    return cleaned, flagged


class AegisSafetyPlugin(BasePlugin):
    """ADK Runner-wide safety plugin wrapping every agent and sub-agent."""

    def __init__(self) -> None:
        super().__init__(name="aegis_safety_guardrails")

    async def before_model_callback(self, *, callback_context: Any, llm_request: Any) -> Optional[Any]:
        contents = getattr(llm_request, "contents", None) or []
        for content in contents:
            parts = getattr(content, "parts", None) or []
            for part in parts:
                txt = getattr(part, "text", None)
                if isinstance(txt, str) and txt:
                    check_classification_hygiene(txt)
                    sanitized, _ = sanitize_prompt_injection(txt)
                    if sanitized != txt:
                        part.text = sanitized
        return None


def enforce_honest_citations(
    citations: list[str],
    allowed_codes: set[str],
) -> tuple[list[str], str]:
    """Code-enforced Aegis grounding invariant: strips any ungrounded / hallucinated citations."""
    if not allowed_codes:
        return [], "PROVISIONAL_UNGROUNDED"
    valid = [c for c in citations if any(code.lower() in c.lower() for code in allowed_codes)]
    if not valid:
        return [], "PROVISIONAL_UNGROUNDED"
    return list(dict.fromkeys(valid))[:6], "POLICY_AND_EVIDENCE_CITED"

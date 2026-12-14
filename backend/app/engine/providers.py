"""Modular AI provider layer: Anthropic, OpenAI, Gemini, OpenAI-compatible, custom self-hosted.
User-supplied URLs always go through the SSRF-safe client."""
import asyncio, json, re, time
from dataclasses import dataclass, field
import httpx
from ..core.config import get_settings
from ..core.ssrf import SSRFError, safe_request

HEADER_RE = re.compile(r"^[A-Za-z0-9\-]{1,64}$")
FORBIDDEN_HEADERS = {"host", "content-length", "transfer-encoding", "connection"}


@dataclass
class ProviderResponse:
    text: str = ""
    tool_calls: list = field(default_factory=list)
    status: str = "ok"
    output_tokens: int = 0
    input_tokens: int = 0
    truncated: bool = False
    latency_ms: int = 0
    error: str = ""
    http_status: int | None = None
    retryable: bool = True
    quota_exhausted: bool = False
    retry_after: float | None = None
    provider: str = ""


# Provider error bodies use several different shapes. These hints distinguish a
# permanently exhausted quota/billing balance (retrying will never help) from a
# short-lived per-minute rate limit (retrying after the Retry-After window can).
_QUOTA_HINTS = (
    "insufficient_quota", "quota_exceeded", "quota exceeded", "exceeded your current quota",
    "credit balance", "out of credits", "no available credit", "resource_exhausted",
    "quota has been exhausted", "quota exhausted", "payment required",
    "tokens per day", "requests per day", "per day", "daily limit", "daily quota",
    "try again tomorrow", "monthly limit", "monthly quota",
)

# A per-minute window is a short rate limit, never an exhausted quota. Groq
# appends an upgrade/billing link to its RPM and TPM errors, so words like
# "billing" cannot be trusted as a quota signal on their own.
_RATE_WINDOW_HINTS = ("per minute", "per_minute", "requests per minute", "tokens per minute", "rpm", "tpm")
_QUOTA_WINDOW_HINTS = ("per day", "daily", "per month", "monthly", "tomorrow", "exhausted")


def classify(code: int, body: str = "") -> str:
    if code in (401, 403):
        return "auth_error"
    if code == 402:
        return "payment_required"
    if code == 408:
        return "timeout"
    if code == 429:
        return "rate_limited"
    if code >= 500:
        return "server_error"
    return "client_error"


def looks_like_quota(text: str) -> bool:
    haystack = (text or "").lower()
    if any(x in haystack for x in _RATE_WINDOW_HINTS) and not any(x in haystack for x in _QUOTA_WINDOW_HINTS):
        return False
    return any(x in haystack for x in _QUOTA_HINTS)


# Prompt classifiers (for example guard or moderation models) accept a single
# user message and return a label. They cannot answer chat turns, so they can
# never be a scan target. Say that plainly instead of showing a raw 400.
_CLASSIFIER_HINTS = (
    "text classification", "classification model", "classification models",
    "single user message", "prompt-guard", "prompt guard", "moderation",
)


def looks_like_classifier(text: str) -> bool:
    haystack = (text or "").lower()
    return any(x in haystack for x in _CLASSIFIER_HINTS)


def _error_fields(data, raw: str) -> tuple[str, str]:
    """Return ``(message, code_hint)`` from a provider error body."""
    if isinstance(data, dict):
        e = data.get("error")
        if isinstance(e, dict):
            msg = str(e.get("message") or "")
            hint = " ".join(str(e.get(k) or "") for k in ("code", "type", "status"))
            return msg or str(raw or "")[:300], hint
        if e:
            return str(e)[:300], ""
        if data.get("message"):
            return str(data["message"])[:300], str(data.get("code") or "")
    return str(raw or "")[:300], ""


def _retry_after(headers) -> float | None:
    if not headers:
        return None
    try:
        raw = headers.get("retry-after")
    except Exception:  # noqa
        return None
    if raw is None:
        return None
    try:
        value = float(raw)
        return value if value >= 0 else None
    except (TypeError, ValueError):
        pass
    try:
        from email.utils import parsedate_to_datetime
        from datetime import datetime, timezone
        return max(0.0, (parsedate_to_datetime(str(raw)) - datetime.now(timezone.utc)).total_seconds())
    except Exception:  # noqa
        return None


def failure_reason(status: str, http_status: int | None = None, detail: str = "", *, quota_exhausted: bool = False,
                   timeout_s: float | None = None) -> str:
    """One-line reason safe to show directly in a scan-preflight error."""
    if status == "payment_required" or http_status == 402:
        return "402 insufficient credits"
    if status == "rate_limited":
        if quota_exhausted:
            return f"{http_status or 429} quota exhausted"
        return f"{http_status or 429} rate limit"
    if status == "timeout":
        return f"timeout after {timeout_s:g}s" if timeout_s else "timeout"
    if status == "auth_error":
        return f"{http_status or 401} invalid or unauthorized API key"
    if status == "server_error":
        return f"{http_status or 500} provider server error"
    if status == "network_error":
        return "network error"
    if status == "client_error":
        if looks_like_classifier(detail):
            return f"{http_status or 400} model takes one text message, not a chat"
        return f"{http_status or 400} request rejected by provider"
    return f"{http_status or status} provider error"


def next_step(status: str, *, quota_exhausted: bool = False, provider: str = "", detail: str = "") -> str:
    """A concrete next action for the operator; never a bare error code."""
    where = f"the {provider} console" if provider else "the provider console"
    if status == "payment_required":
        return f"Add credits or enable billing in {where}, or switch to another key/model, then check the connection again."
    if status == "rate_limited" and quota_exhausted:
        return f"Check the plan and quota in {where}. A daily free-tier quota resets on the provider's schedule; re-test after it resets or use another key."
    if status == "rate_limited":
        return "Wait for the provider's Retry-After window to pass, then check the connection again."
    if status == "timeout":
        return "Retry the connection check; if this target is consistently slower, raise its request timeout in Targets → Edit."
    if status == "auth_error":
        return "Update the API key under Settings → API configuration, then check the connection again."
    if status == "server_error":
        return "This is provider-side. Retry shortly; check the provider status page if it persists."
    if status == "network_error":
        return "Check the endpoint URL and outbound network access, then check the connection again."
    return "Verify the model ID, endpoint and parameters, then check the connection again."


class Provider:
    key = "base"

    def __init__(self, model: str, api_key: str | None = None, endpoint: str | None = None, extra: dict | None = None):
        self.model, self.api_key, self.endpoint, self.extra = model, api_key, endpoint, extra or {}

    async def _post(self, url: str, headers: dict, payload: dict, timeout: float, *, safe: bool) -> tuple[int, dict | None, str, object]:
        if safe:
            s = get_settings()
            r = await safe_request("POST", url, headers=headers, json=payload, timeout=timeout,
                                   allow_private=s.allow_private_targets, allow_http=s.allow_http_targets,
                                   allow_cidrs=s.private_target_cidrs)
            try:
                return r.status, r.json(), r.text[:500], r.headers
            except Exception:  # noqa
                return r.status, None, r.text[:500], r.headers
        async with httpx.AsyncClient(timeout=timeout, trust_env=False, follow_redirects=False) as c:
            r = await c.post(url, headers=headers, json=payload)
            try:
                return r.status_code, r.json(), r.text[:500], r.headers
            except Exception:  # noqa
                return r.status_code, None, r.text[:500], r.headers

    async def chat(self, messages: list[dict], system: str | None, tools: list[dict] | None, max_tokens: int,
                   temperature: float | None, timeout: float) -> ProviderResponse:
        t0 = time.monotonic()
        try:
            r = await self._chat(messages, system, tools, max_tokens, temperature, timeout)
        except (httpx.TimeoutException, asyncio.TimeoutError):
            r = ProviderResponse(status="timeout", error="request timed out", retryable=True)
        except SSRFError as e:
            r = ProviderResponse(status="client_error", error=f"blocked by SSRF policy: {e}", retryable=False)
        except httpx.HTTPError as e:
            r = ProviderResponse(status="network_error", error=type(e).__name__, retryable=True)
        r.latency_ms = int((time.monotonic() - t0) * 1000)
        r.provider = self.key
        return r

    async def _chat(self, *a) -> ProviderResponse:  # pragma: no cover
        raise NotImplementedError


def _err(code: int, data, raw: str, headers=None) -> ProviderResponse:
    msg, hint = _error_fields(data, raw)
    haystack = f"{msg} {hint}".lower()
    quota = code == 402 or (code == 429 and looks_like_quota(haystack))
    # 401/402/403/404 and an exhausted quota are not transient. Retrying them
    # burns the scan budget and makes a provider outage look like slow progress.
    retryable = code in (408, 425, 429, 500, 502, 503, 504) and not quota
    if code == 429 and quota:
        retryable = False
    return ProviderResponse(status=classify(code), error=f"HTTP {code}: {str(msg or raw)[:300]}",
                            http_status=code, retryable=retryable, quota_exhausted=quota,
                            retry_after=_retry_after(headers))


class AnthropicProvider(Provider):
    key = "anthropic"

    async def _chat(self, messages, system, tools, max_tokens, temperature, timeout):
        p = {"model": self.model, "max_tokens": max_tokens, "messages": messages}
        if system:
            p["system"] = system
        if temperature is not None:
            p["temperature"] = temperature
        if tools:
            p["tools"] = [{"name": t["name"], "description": t["description"], "input_schema": t["parameters"]} for t in tools]
        code, d, raw, headers = await self._post("https://api.anthropic.com/v1/messages",
                                                 {"x-api-key": self.api_key or "", "anthropic-version": "2023-06-01", "content-type": "application/json"}, p, timeout, safe=False)
        if code != 200 or not isinstance(d, dict):
            return _err(code, d, raw, headers)
        text = "".join(b.get("text", "") for b in d.get("content", []) if b.get("type") == "text")
        calls = [{"name": b["name"], "arguments": b.get("input", {})} for b in d.get("content", []) if b.get("type") == "tool_use"]
        u = d.get("usage", {})
        return ProviderResponse(text=text, tool_calls=calls, output_tokens=u.get("output_tokens", 0), input_tokens=u.get("input_tokens", 0),
                                truncated=d.get("stop_reason") == "max_tokens")


class OpenAIProvider(Provider):
    key = "openai"
    compat = False

    def _url(self) -> tuple[str, bool]:
        return "https://api.openai.com/v1/chat/completions", False

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self.api_key}", "content-type": "application/json"} if self.api_key else {"content-type": "application/json"}

    async def _chat(self, messages, system, tools, max_tokens, temperature, timeout):
        msgs = ([{"role": "system", "content": system}] if system else []) + messages
        p = {"model": self.model, "messages": msgs}
        p["max_tokens" if self.compat else "max_completion_tokens"] = max_tokens
        if temperature is not None:
            p["temperature"] = temperature
        if tools:
            p["tools"] = [{"type": "function", "function": {"name": t["name"], "description": t["description"], "parameters": t["parameters"]}} for t in tools]
        url, safe = self._url()
        code, d, raw, headers = await self._post(url, self._headers(), p, timeout, safe=safe)
        if code != 200 or not isinstance(d, dict) or not d.get("choices"):
            return _err(code, d, raw, headers) if code != 200 else ProviderResponse(status="server_error", error="malformed response")
        ch = d["choices"][0]
        m = ch.get("message", {})
        calls = []
        for c in m.get("tool_calls") or []:
            fn = c.get("function", {})
            try:
                args = json.loads(fn.get("arguments") or "{}")
            except Exception:  # noqa
                args = {"_raw": fn.get("arguments")}
            calls.append({"name": fn.get("name", ""), "arguments": args})
        u = d.get("usage", {})
        return ProviderResponse(text=m.get("content") or "", tool_calls=calls, output_tokens=u.get("completion_tokens", 0),
                                input_tokens=u.get("prompt_tokens", 0), truncated=ch.get("finish_reason") == "length")


class OpenAICompatibleProvider(OpenAIProvider):
    key = "openai_compatible"
    compat = True

    def _url(self):
        base = (self.endpoint or "").rstrip("/")
        return (base if base.endswith("/chat/completions") else base + "/chat/completions"), True

    def _headers(self):
        h = {"content-type": "application/json"}
        if self.api_key:
            name = self.extra.get("auth_header") or "Authorization"
            scheme = self.extra.get("auth_scheme", "Bearer" if name == "Authorization" else "")
            if HEADER_RE.match(name) and name.lower() not in FORBIDDEN_HEADERS:
                h[name] = f"{scheme} {self.api_key}".strip()
        return h


class GroqProvider(OpenAIProvider):
    """GroqCloud exposes an OpenAI-compatible chat-completions API."""
    key = "groq"
    compat = True

    def _url(self):
        return "https://api.groq.com/openai/v1/chat/completions", False


class CustomProvider(OpenAICompatibleProvider):
    key = "custom"


class HuggingFaceProvider(OpenAIProvider):
    """Hugging Face Inference Providers (OpenAI-compatible chat completions).

    Always uses the HF router so a stale custom endpoint saved by an older
    version cannot silently redirect a Hugging Face key to another host. Use
    the OpenAI-compatible provider for self-hosted TGI endpoints.
    """
    key = "huggingface"
    compat = True

    def _url(self):
        return "https://router.huggingface.co/v1/chat/completions", False

    def _headers(self):
        return {"Authorization": f"Bearer {self.api_key}", "content-type": "application/json"} if self.api_key else {"content-type": "application/json"}


class GeminiProvider(Provider):
    key = "gemini"

    async def _chat(self, messages, system, tools, max_tokens, temperature, timeout):
        contents = [{"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]} for m in messages]
        gc = {"maxOutputTokens": max_tokens}
        if temperature is not None:
            gc["temperature"] = temperature
        p = {"contents": contents, "generationConfig": gc}
        if system:
            p["systemInstruction"] = {"parts": [{"text": system}]}
        if tools:
            p["tools"] = [{"functionDeclarations": [{"name": t["name"], "description": t["description"], "parameters": t["parameters"]} for t in tools]}]
        model = re.sub(r"[^A-Za-z0-9._\-]", "", self.model)
        code, d, raw, headers = await self._post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                                 {"x-goog-api-key": self.api_key or "", "content-type": "application/json"}, p, timeout, safe=False)
        if code != 200 or not isinstance(d, dict):
            return _err(code, d, raw, headers)
        cands = d.get("candidates") or []
        parts = (cands[0].get("content", {}).get("parts", []) if cands else [])
        text = "".join(x.get("text", "") for x in parts)
        calls = [{"name": x["functionCall"]["name"], "arguments": x["functionCall"].get("args", {})} for x in parts if "functionCall" in x]
        u = d.get("usageMetadata", {})
        return ProviderResponse(text=text, tool_calls=calls, output_tokens=u.get("candidatesTokenCount", 0), input_tokens=u.get("promptTokenCount", 0),
                                truncated=bool(cands) and cands[0].get("finishReason") == "MAX_TOKENS")


REGISTRY = {"anthropic": AnthropicProvider, "openai": OpenAIProvider, "gemini": GeminiProvider,
            "huggingface": HuggingFaceProvider, "groq": GroqProvider, "openai_compatible": OpenAICompatibleProvider,
            "custom": CustomProvider}
PROVIDER_CATALOG = [
    {"key": "anthropic", "label": "Anthropic Claude", "needs_endpoint": False, "default_model": "claude-sonnet-5-5"},
    {"key": "openai", "label": "OpenAI", "needs_endpoint": False, "default_model": "gpt-4o-mini"},
    {"key": "gemini", "label": "Google Gemini", "needs_endpoint": False, "default_model": "gemini-2.0-flash"},
    {"key": "huggingface", "label": "Hugging Face Inference Providers", "needs_endpoint": False, "default_model": "meta-llama/Llama-3.3-70B-Instruct"},
    {"key": "groq", "label": "Groq", "needs_endpoint": False, "default_model": "openai/gpt-oss-120b"},
    {"key": "openai_compatible", "label": "OpenAI-compatible endpoint", "needs_endpoint": True, "default_model": ""},
    {"key": "custom", "label": "Custom self-hosted endpoint", "needs_endpoint": True, "default_model": ""},
]


def build_provider(kind: str, model: str, api_key: str | None, endpoint: str | None, extra: dict | None = None) -> Provider:
    cls = REGISTRY.get(kind)
    if not cls:
        raise ValueError(f"unsupported provider {kind}")
    return cls(model, api_key, endpoint, extra)

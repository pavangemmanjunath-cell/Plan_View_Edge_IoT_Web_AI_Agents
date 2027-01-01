"""AI gateway: the site pays for visitors' model calls, so that nobody needs a key to try the agents.

The challenge framework describes this under "Paying for visitors' model calls". The agents still run in the visitor's
browser. This gateway only adds the site's key, which the browser never sees, and enforces the limits:
only our own sites, only the models in our network files, a cap on each answer, on each visitor and on the whole day.
It writes no message to any log or file.
"""
from __future__ import annotations
import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, PlainTextResponse, StreamingResponse
from .guard import visitor

router = APIRouter(prefix="/ai/v1", tags=["AI gateway"])
PASS_ON = ("messages", "tools", "tool_choice", "parallel_tool_calls", "temperature", "top_p", "response_format")
OWN_KEY = "You can go on with your own key under AI model settings."
say = lambda status, text: PlainTextResponse(text, status)  # the chat shows this text as it is


@router.get("/models")
def models(request: Request):
    s = request.app.state.settings
    return dict(object="list", data=[dict(id=m, object="model") for m in s.ai_models] if s.ai_key else [])


@router.post("/chat/completions")
async def chat(request: Request):
    state, s = request.app.state, request.app.state.settings
    if not s.ai_key: return say(503, f"This site's shared AI is not switched on. {OWN_KEY}")
    if request.headers.get("origin", "") not in s.origins: return say(403, "This AI gateway only serves its own sites.")
    try: body = await request.json()
    except ValueError: return say(400, "The request is not valid JSON.")
    if not isinstance(body, dict) or not isinstance(body.get("messages"), list) or not body["messages"]: return say(400, "The request has no messages.")
    if body.get("model") not in s.ai_models: return say(400, f"The shared AI offers only {', '.join(s.ai_models)}. {OWN_KEY}")
    if not state.ai_visitor.allow(visitor(request)): return say(429, f"You have used this hour's free questions. {OWN_KEY}")
    if not state.ai_day.allow("all"): return say(429, f"Today's free allowance on this site is used up. {OWN_KEY}")
    stream = body.get("stream") is not False
    send = {k: body[k] for k in PASS_ON if k in body} | dict(model=body["model"], stream=stream, max_tokens=s.ai_max_tokens)
    client = state.ai_client
    try: up = await client.send(client.build_request("POST", f"{s.ai_url}/chat/completions", json=send, headers={"Authorization": f"Bearer {s.ai_key}"}), stream=True)
    except httpx.HTTPError: return say(502, f"The AI provider did not answer. Please try again. {OWN_KEY}")
    if up.status_code >= 400:  # the provider's own text could name the account, so it is not passed on
        code = up.status_code; await up.aclose(); print(f"AI provider answered {code}", flush=True)
        return say(429 if code == 429 else 502, f"The AI provider is {'busy' if code == 429 else 'not available'} right now. Please try again in a minute. {OWN_KEY}")
    if not stream:
        try: await up.aread(); return JSONResponse(up.json())
        except (httpx.HTTPError, ValueError): return say(502, "The AI provider's answer was cut off. Please try again.")
        finally: await up.aclose()
    async def relay():
        try:
            async for part in up.aiter_bytes(): yield part
        except httpx.HTTPError: pass  # a cut stream has no end mark, and the chat reports that itself
        finally: await up.aclose()
    return StreamingResponse(relay(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"})

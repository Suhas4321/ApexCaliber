"""Call an ASGI app in-process, with no server and no network (spike helper).

`receive()` hands over the request body once, then waits forever like a real client that
keeps the connection open. (Returning immediately forever makes Starlette's disconnect
watcher spin, which is the hang we hit in the first experiment.)
"""

from __future__ import annotations

import asyncio
import json


async def call(app, method: str = "GET", path: str = "/", body: bytes = b"") -> dict:
    sent = False

    async def receive():
        nonlocal sent
        if not sent:
            sent = True
            return {"type": "http.request", "body": body, "more_body": False}
        await asyncio.sleep(3600)

    status = None
    chunks: list[bytes] = []

    async def send(message):
        nonlocal status
        if message["type"] == "http.response.start":
            status = message["status"]
        elif message["type"] == "http.response.body":
            chunks.append(message.get("body", b""))

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": method, "scheme": "http", "path": path, "raw_path": path.encode(),
        "query_string": b"", "root_path": "", "headers": [(b"host", b"test")],
        "client": ("127.0.0.1", 1), "server": ("test", 80),
    }
    await app(scope, receive, send)
    text = b"".join(chunks).decode()
    try:
        parsed = json.loads(text)
    except ValueError:
        parsed = text
    return {"status": status, "body": parsed, "chunks": [c.decode() for c in chunks if c]}

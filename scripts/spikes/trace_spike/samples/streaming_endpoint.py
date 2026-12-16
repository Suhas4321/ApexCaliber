import asyncio
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
import asgi_driver

app = FastAPI()

@app.get("/chat")
async def chat():
    async def tokens():
        for word in ["Hello", "from", "the", "model"]:
            await asyncio.sleep(0)
            yield word + " "
    return StreamingResponse(tokens(), media_type="text/plain")

@app.get("/health")
def health():
    status = "ok"
    return {"status": status}

async def amain():
    streamed = await asgi_driver.call(app, path="/chat")
    checked = await asgi_driver.call(app, path="/health")
    return {"chat": streamed["chunks"], "health": checked["body"]}

def main():
    return asyncio.run(amain())

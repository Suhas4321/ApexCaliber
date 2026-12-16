import asyncio
import time

async def slow_handler(name):
    time.sleep(0.2)
    return name

async def good_handler(name):
    await asyncio.sleep(0.2)
    return name

async def two_requests(handler):
    start = time.perf_counter()
    a = asyncio.create_task(handler("a"), name="req-a")
    b = asyncio.create_task(handler("b"), name="req-b")
    await asyncio.gather(a, b)
    return round(time.perf_counter() - start, 1)

async def amain():
    blocked = await two_requests(slow_handler)
    awaited = await two_requests(good_handler)
    return {"blocking_seconds": blocked, "awaiting_seconds": awaited}

def main():
    return asyncio.run(amain())

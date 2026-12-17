import threading
import time

counter = {"value": 0}

def add_many(n):
    for _ in range(n):
        current = counter["value"]
        time.sleep(0)
        counter["value"] = current + 1

def main():
    workers = [threading.Thread(target=add_many, args=(20,), name=f"worker-{i}") for i in range(2)]
    for w in workers:
        w.start()
    for w in workers:
        w.join()
    return counter["value"]

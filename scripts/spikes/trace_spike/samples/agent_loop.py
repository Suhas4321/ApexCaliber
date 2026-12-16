class GraphRecursionError(Exception):
    pass

def fake_model(state):
    return {"tool": "search", "query": state["question"]}

def call_tool(state, call):
    state["notes"].append(call["query"])
    return state

def run_graph(state, limit=6):
    steps = 0
    node = "agent"
    while True:
        steps += 1
        if steps > limit:
            raise GraphRecursionError(f"hit {limit} steps")
        if node == "agent":
            call = fake_model(state)
            node = "tools"
        else:
            state = call_tool(state, call)
            node = "agent"

def main():
    state = {"question": "refund policy", "notes": []}
    return run_graph(state)

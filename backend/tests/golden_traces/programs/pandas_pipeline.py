import pandas as pd

def load():
    rows = [
        {"city": "Pune", "orders": 12, "refunds": 1},
        {"city": "Delhi", "orders": 30, "refunds": 6},
        {"city": "Pune", "orders": 8, "refunds": 0},
    ]
    return pd.DataFrame(rows)

def summarise(df):
    totals = df.groupby("city", as_index=False).sum()
    totals["refund_rate"] = totals["refunds"] / totals["order"]
    return totals

def main():
    df = load()
    report = summarise(df)
    return report.to_dict("records")

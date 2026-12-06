# /// script
# dependencies = ["lightgbm", "numpy"]
# ///
"""Fits what a Guild card is worth in its situation to `gift.ts --out`'s rows: trees from the
situation to the gift's Power margin. Holds out the last tenth of the shards and reports whether
the situation predicts more than the card alone: held-out gifts in fifths by the model's guess
less the card's mean, with what they actually gained less the card's mean.
`uv run scripts/giftfit.py dataset/gift/4p dataset/gift-model-4p.json`"""

import json
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np

data, out = Path(sys.argv[1]), Path(sys.argv[2])
shards = sorted(data.glob("*.jsonl"))
held = shards[-len(shards) // 10 :]


def read(files):
    X, Y = [], []
    for f in files:
        for line in f.open():
            if line.strip():
                r = json.loads(line)
                X.append(r["x"])
                Y.append(r["y"])
    return np.array(X, dtype=np.float32), np.array(Y, dtype=np.float32)


X, Y = read([f for f in shards if f not in held])
Xh, Yh = read(held)
card = X.shape[1] - 6  # the card's index, before the 5 Rival resources
print(f"{len(X)} gifts to train on, {len(Xh)} held out")

means = {c: Y[X[:, card] == c].mean() for c in np.unique(X[:, card])}
base = np.array([means.get(c, Y.mean()) for c in Xh[:, card]])

model = lgb.train(
    {"learning_rate": 0.05, "num_leaves": 31, "min_data_in_leaf": 500, "verbose": -1},
    lgb.Dataset(X, Y),
    num_boost_round=1000,
    valid_sets=[lgb.Dataset(Xh, Yh)],
    callbacks=[lgb.early_stopping(50), lgb.log_evaluation(100)],
)
p = model.predict(Xh, num_iteration=model.best_iteration)
mse = lambda q: float(((Yh - q) ** 2).mean())
print(f"\nheld-out squared error: {mse(np.zeros_like(Yh)):.2f} guessing 0, {mse(base):.2f} by the card's mean, {mse(p):.2f} by the model")

lift = p - base
edges = np.quantile(lift, [0.2, 0.4, 0.6, 0.8])
bins = np.digitize(lift, edges)
print("\nfifths by the model's guess less the card's mean: guessed, gained (±2se), both less the card's mean")
for b in range(5):
    m = bins == b
    gained = Yh[m] - base[m]
    print(f"  {b + 1}: {lift[m].mean():+.2f}  {gained.mean():+.2f} (±{2 * gained.std() / np.sqrt(m.sum()):.2f})  on {m.sum()} gifts")

out.write_text(json.dumps({"v": 1, "tree_info": [{"tree_structure": t["tree_structure"]} for t in model.dump_model(num_iteration=model.best_iteration)["tree_info"]]}))

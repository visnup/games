# /// script
# dependencies = ["lightgbm", "numpy"]
# ///
"""Fits a base-game value model to `basevalues.ts`'s rows: whether a seat wins, from its numbers as
a chapter ends. Holds out a tenth of the games, and reports log loss there against a model of
players, chapter, Power and margin alone. Writes `dataset/basevalue.json`.
`uv run scripts/basevalue.py`, or with `-artifacts` for `basevalues.ts --artifacts`'s rows."""

import json
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np

root = Path(__file__).parent.parent / "dataset"
suffix = sys.argv[1] if len(sys.argv) > 1 else ""
names = open(root / f"basevalues{suffix}.csv").readline().strip().split(",")[1:-1]
rows = np.loadtxt(root / f"basevalues{suffix}.csv", delimiter=",", skiprows=1, dtype=np.float64)
game, X, y = rows[:, 0], rows[:, 1:-1], rows[:, -1]
held = np.random.default_rng(1).permutation(int(game.max()) + 1)[game.astype(int)] % 10 == 0


def fit(cols):
    params = {"objective": "binary", "learning_rate": 0.05, "num_leaves": 63, "min_data_in_leaf": 200, "verbose": -1}
    data = lgb.Dataset(X[~held][:, cols], y[~held])
    valid = lgb.Dataset(X[held][:, cols], y[held], reference=data)
    model = lgb.train(params, data, 400, valid_sets=[valid], callbacks=[lgb.early_stopping(30, verbose=False)])
    p = np.clip(model.predict(X[held][:, cols], num_iteration=model.best_iteration), 1e-6, 1 - 1e-6)
    return model, -(y[held] * np.log(p) + (1 - y[held]) * np.log(1 - p))


model, loss = fit(list(range(X.shape[1])))
_, base = fit([names.index(n) for n in ("players", "chapter", "power", "margin")])
print(f"{len(y)} rows, {held.sum()} held out; log loss {loss.mean():.4f}, with Power alone {base.mean():.4f}; {model.best_iteration} trees")
for c in range(2, 6):
    m = X[held][:, 1] == c
    if m.any():
        print(f"  entering chapter {c}: {loss[m].mean():.4f} against {base[m].mean():.4f} ({m.sum()} rows)")
gain = model.feature_importance("gain")
print("gain:", ", ".join(f"{names[i]} {gain[i] / gain.sum():.3f}" for i in np.argsort(-gain)[:14]))
dump = model.dump_model(num_iteration=model.best_iteration)
(root / f"basevalue{suffix}.json").write_text(json.dumps({"tree_info": [{"tree_structure": t["tree_structure"]} for t in dump["tree_info"]]}))

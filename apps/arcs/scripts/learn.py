# /// script
# dependencies = ["lightgbm", "numpy"]
# ///
"""Fits `src/learned.ts`'s card or action scorer to `dataset.ts`'s shards and writes the trees to
`dataset/model.json`. `uv run scripts/learn.py [trees] [out] [data directories…]`. Holds out the
last directory's last 8 shards of each player count, and reports the playout value the model's
pick gains over the default's there. LightGBM needs `brew install libomp`."""

import json
import os
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np

trees = int(sys.argv[1]) if len(sys.argv) > 1 else 500
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parent.parent / "dataset" / "model.json"
dirs = [Path(d) for d in sys.argv[3:]] or [Path(__file__).parent.parent / "dataset" / "data"]
data = dirs[-1]


# With PAD, older shards with fewer numbers get the missing ones as NaN, PAD numbers from the end.
pad = int(os.environ.get("PAD", 0))
width = max(len(json.loads(next(f.open()))["x"][0]) for d in dirs for f in d.glob("*.jsonl") if f.stat().st_size) if pad else 0


def read(files):
    X, Y, groups = [], [], []
    for f in files:
        for line in f.open():
            r = json.loads(line)
            groups.append(len(r["y"]))
            if pad and len(r["x"][0]) < width:
                r["x"] = [x[:-pad] + [float("nan")] * (width - len(x)) + x[-pad:] for x in r["x"]]
            X.extend(r["x"])
            Y.extend(r["y"])
    return np.array(X, dtype=np.float32), np.array(Y, dtype=np.float32), groups


shards = sorted(data.glob("*.jsonl"))
counts = sorted({f.name.split("p-")[0] for f in shards})
held = {c: sorted(f for f in shards if f.name.startswith(f"{c}p-"))[-8:] for c in counts}
train_files = [f for d in dirs for f in sorted(d.glob("*.jsonl")) if not any(f in h for h in held.values())]
X, Y, _ = read(train_files)
heldout = {c: read(fs) for c, fs in held.items()}
Xh = np.concatenate([h[0] for h in heldout.values()])
Yh = np.concatenate([h[1] for h in heldout.values()])
print(f"{len(X)} options to train on, {len(Xh)} held out", flush=True)

train = lgb.Dataset(X, Y, free_raw_data=False)
model = lgb.train(
    {"learning_rate": 0.1, "num_leaves": 63, "min_data_in_leaf": 200, "verbose": -1},
    train,
    num_boost_round=trees,
    valid_sets=[lgb.Dataset(Xh, Yh, reference=train)],
    callbacks=[lgb.early_stopping(20), lgb.log_evaluation(50)],
)
out.write_text(json.dumps({"v": int(os.environ.get("V", 1)), "tree_info": [{"tree_structure": t["tree_structure"]} for t in model.dump_model(num_iteration=model.best_iteration)["tree_info"]]}))

default = len(X[0]) - 1
print("\nheld out, playout value a decision over the default's pick (the model's pick, and the best option's, which is noisy):")
for c, (x, y, groups) in heldout.items():
    p = model.predict(x, num_iteration=model.best_iteration)
    gain = best = 0.0
    at = 0
    for g in groups:
        ys, ps, d = y[at : at + g], p[at : at + g], x[at : at + g, default]
        dv = ys[d == 1].mean() if (d == 1).any() else ys.mean()
        gain += ys[ps.argmax()] - dv
        best += ys.max() - dv
        at += g
    print(f"  {c} players: {gain / len(groups):+.3f} (best {best / len(groups):+.3f}) on {len(groups)} decisions")

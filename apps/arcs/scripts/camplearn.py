# /// script
# dependencies = ["lightgbm", "numpy"]
# ///
"""
Fits a campaign policy to `campdata.ts`'s rows (rung 5, in `TODO.md` and `history/campaign.md`), one model for card decisions
and one for actions. Each option's label is its playouts' mean `value` less the pick's. A fifth of the
campaigns are held out. Prints the held-out gain over `fated`'s pick, in points of `value` a decision,
for the model's choice and for the race's best option, which no policy without playouts can match.
With `h1` and `h2` in the rows, it also prints the best option on half the deals scored on the other half,
an unbiased ceiling, and how well the halves agree.
`uv run scripts/camplearn.py`
"""

import glob
import json

import lightgbm as lgb
import numpy as np

EXTRA = 40  # value's 39 features, then the Act

decisions = {"card": [], "action": []}
for f in glob.glob("dataset/campdata/*.jsonl"):
    for line in open(f):
        if line.strip():
            r = json.loads(line)
            decisions[r["kind"]].append(r)

for kind, ds in decisions.items():
    X, y, groups, owner = [], [], [], []
    for k, d in enumerate(ds):
        opts = d["options"]
        flag = len(opts[0]["x"]) - EXTRA - 1
        picks = [o for o in opts if o["x"][flag] == 1]
        if len(picks) != 1:
            continue
        base = picks[0]["m"]
        for o in opts:
            X.append(o["x"])
            y.append(o["m"] - base)
            groups.append(d["campaign"])
            owner.append(k)
    X, y, groups, owner = np.array(X), np.array(y), np.array(groups), np.array(owner)
    test = groups % 5 == 0
    model = lgb.train({"objective": "regression", "learning_rate": 0.05, "num_leaves": 31, "min_data_in_leaf": 50, "verbose": -1}, lgb.Dataset(X[~test], y[~test]), 300)
    pred = model.predict(X[test])
    gains, best, differ = [], [], []
    for k in np.unique(owner[test]):
        rows = owner[test] == k
        chosen = np.argmax(pred[rows])
        gains.append(y[test][rows][chosen])
        differ.append(X[test][rows][chosen][-EXTRA - 1] != 1)
        best.append(y[test][rows].max())
    gains, best = np.array(gains), np.array(best)
    se = 2 * gains.std() / np.sqrt(len(gains))
    split = [max(d["options"], key=lambda o: o["h1"])["h2"] for d in ds if "h1" in d["options"][0]]
    if split:
        h1 = np.array([o["h1"] for d in ds for o in d["options"]])
        h2 = np.array([o["h2"] for d in ds for o in d["options"]])
        print(f"{kind}: the best option on 8 deals gains {np.mean(split):+.2f} (±{2 * np.std(split) / np.sqrt(len(split)):.2f}) on the other 8; the halves correlate {np.corrcoef(h1, h2)[0, 1]:.2f}")
    print(f"{kind}: {len(ds)} decisions, {len(np.unique(owner[test]))} held out. Model {gains.mean():+.2f} (±{se:.2f}) a decision over fated's pick; the race's best {best.mean():+.2f}; the model leaves fated's pick in {np.mean(differ):.0%}")

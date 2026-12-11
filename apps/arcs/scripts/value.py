# /// script
# dependencies = ["lightgbm", "numpy"]
# ///
"""Fits a campaign value model to `values.ts`'s rows: whether a seat wins the campaign, from its
numbers at a chapter's end, or with `fatewon` whether it wins still holding the Fate it holds then.
Holds out the last tenth of the campaigns, and reports log loss there against a model of Power
margin, Act and chapter alone. Writes `dataset/value.json`, or `dataset/fatevalue.json`.
`uv run scripts/value.py [trees] [fatewon]`"""

import json
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np

trees = int(sys.argv[1]) if len(sys.argv) > 1 else 400
label = sys.argv[2] if len(sys.argv) > 2 else "won"
root = Path(__file__).parent.parent / "dataset"
rows = np.loadtxt(root / "values.csv", delimiter=",", dtype=np.float32)
campaign, X, y = rows[:, 0], rows[:, 1:-2], rows[:, -1 if label == "fatewon" else -2]
cut = np.quantile(campaign, 0.9)
train, held = campaign < cut, campaign >= cut


def fit(cols, n):
    params = {"objective": "binary", "learning_rate": 0.05, "num_leaves": 63, "min_data_in_leaf": 200, "verbose": -1}
    data = lgb.Dataset(X[train][:, cols], y[train])
    valid = lgb.Dataset(X[held][:, cols], y[held], reference=data)
    model = lgb.train(params, data, n, valid_sets=[valid], callbacks=[lgb.early_stopping(30, verbose=False)])
    p = np.clip(model.predict(X[held][:, cols], num_iteration=model.best_iteration), 1e-6, 1 - 1e-6)
    loss = -np.mean(y[held] * np.log(p) + (1 - y[held]) * np.log(1 - p))
    return model, loss, p


everything = list(range(X.shape[1]))
model, loss, p = fit(everything, trees)
_, base, _ = fit([0, 1, 2, 3, 5], trees)
prior = y[train].mean()
flat = -np.mean(y[held] * np.log(prior) + (1 - y[held]) * np.log(1 - prior))
print(f"{len(y)} rows; held-out log loss {loss:.4f}, margin alone {base:.4f}, no model {flat:.4f}; {model.best_iteration} trees")
for era in (1, 2, 3):
    m = X[held][:, 1] == era
    print(f"  Act {era}: {-np.mean(y[held][m] * np.log(p[m]) + (1 - y[held][m]) * np.log(1 - p[m])):.4f}")
gain = model.feature_importance("gain")
names = "players era chapter step power margin behind vsmean left fate regent first cities ports ships resources guild lore outrage trophies captives upgrades hammers broken ties".split()
names += "material fuel weapon relic psionic favors given tycoon tyrant warlord keeper empath rivalmin rivalmean".split()
print("gain:", ", ".join(f"{names[i]} {gain[i] / gain.sum():.2f}" for i in np.argsort(-gain)[:12]))
dump = model.dump_model(num_iteration=model.best_iteration)
(root / ("fatevalue.json" if label == "fatewon" else "value.json")).write_text(json.dumps({"tree_info": [{"tree_structure": t["tree_structure"]} for t in dump["tree_info"]]}))

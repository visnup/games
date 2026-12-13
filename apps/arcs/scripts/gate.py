# /// script
# dependencies = ["lightgbm", "numpy"]
# ///
"""
Fits a gate to `gate.ts`'s paired forks (rung 1 in `TODO.md`): LightGBM models of what taking the
step's play gains over the bot's, in wins, Act completion and spaces left at the Act's end. A fifth of the chunks are held out. On them it prints what each rule gains over never taking the play, in fair
share and points of completion, ±2 standard errors: always, `--hand`'s rule, and the gate. With `--kind all`'s forks, it first prints each kind's gain. Then the
features that split each model most, and the wins model's first splits, for wording the trigger.
`uv run scripts/gate.py leave-F2 --hand "(chapter == 1) & (players >= 3)"`
"""

import argparse
import glob
import json

import lightgbm as lgb
import numpy as np

NAMES = "players era chapter step power margin behind vsmean left fate regent first cities ports ships resources guild lore outrage trophies captives upgrades hammers broken ties".split()
NAMES += "material fuel weapon relic psionic favors given tycoon tyrant warlord keeper empath rivalmin rivalmean".split()

a = argparse.ArgumentParser()
a.add_argument("step")
a.add_argument("--hand", default="False")
args = a.parse_args()

X, W, D, L, K, hold = [], [], [], [], [], []
for f in sorted(glob.glob(f"dataset/gate/{args.step}/*.jsonl")):
    held = int(f.split("/")[-1].split(".")[0]) % 5 == 0
    for line in open(f):
        if not line.strip():
            continue
        r = json.loads(line)
        X.append(r["x"][: len(NAMES)])
        n = r["players"]
        W.append(n * (r["take"]["won"] - r["pick"]["won"]))
        D.append(r["take"]["done"] - r["pick"]["done"])
        L.append(r["pick"]["left"] - r["take"]["left"])
        K.append(r.get("kind", ""))
        hold.append(held)
X, W, D, L, K, hold = map(np.array, (X, W, D, L, K, hold))
print(f"{len(X)} forks, {hold.sum()} held out")
if len(set(K)) > 1:
    print("taking a kind the bot passed up, by kind: fair share, completion points, spaces (±2 SE)")
    se = lambda y: 2 * y.std() / np.sqrt(len(y))
    for k in sorted(set(K), key=lambda k: -W[K == k].mean()):
        m = K == k
        if m.sum() >= 100:
            print(f"  {k:12} {m.sum():6}  {W[m].mean():+.3f} (±{se(W[m]):.3f})  {100 * D[m].mean():+.1f} (±{100 * se(D[m]):.1f})  {L[m].mean():+.2f} (±{se(L[m]):.2f})")

params = dict(objective="regression", learning_rate=0.03, num_leaves=7, min_data_in_leaf=200, verbose=-1)
fit = lambda y: lgb.train(params, lgb.Dataset(X[~hold], y[~hold]), 200)
mw, md, ml = fit(W), fit(D), fit(L)
h = X[hold]
pw, pd, pl = mw.predict(h), md.predict(h), ml.predict(h)
env = {k: h[:, i] for i, k in enumerate(NAMES)}


def report(name, take):
    take = take.astype(bool)
    cells = []
    for y, scale in ((W[hold], 1), (D[hold], 100)):
        g = np.where(take, y, 0) * scale
        cells.append(f"{g.mean():+.3f} (±{2 * g.std() / np.sqrt(len(g)):.3f})")
    print(f"{name:14} takes {100 * take.mean():5.1f}%  fair share {cells[0]}  completion {cells[1]} points")


report("always", np.ones(len(h)))
report("hand", eval(args.hand, {}, env) & np.ones(len(h), bool))
report("gate", (pw > 0) & ((pd > 0) | (pl > 0)))
report("gate, wins", pw > 0)
report("gate, spaces", (pl > 0) & (pw > -0.05))
for n in (2, 3, 4):
    m = h[:, 0] == n
    if not m.any():
        continue
    print(f"  {n}p: always {W[hold][m].mean():+.3f} fair share, {100 * D[hold][m].mean():+.1f} completion, {L[hold][m].mean():+.2f} spaces, n {m.sum()}")

gain = ml.feature_importance("gain")
print("spaces model:", ", ".join(f"{NAMES[i]} {gain[i] / gain.sum():.2f}" for i in np.argsort(-gain)[:8]))
gain = mw.feature_importance("gain")
print("wins model:", ", ".join(f"{NAMES[i]} {gain[i] / gain.sum():.2f}" for i in np.argsort(-gain)[:8]))
small = lgb.train(dict(params, num_leaves=4, learning_rate=1), lgb.Dataset(X[~hold], W[~hold]), 1)


def walk(node, depth=0):
    if "leaf_value" in node:
        print("  " * depth + f"-> {node['leaf_value']:+.2f} ({node['leaf_count']})")
        return
    print("  " * depth + f"{NAMES[node['split_feature']]} <= {node['threshold']:.2f}")
    walk(node["left_child"], depth + 1)
    walk(node["right_child"], depth + 1)


print("first splits of wins:")
walk(small.dump_model()["tree_info"][0]["tree_structure"])

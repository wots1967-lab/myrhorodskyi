#!/usr/bin/env python3
"""Норми тесту «Велика п'ятірка»: src/data/bigFive/norms.json з відкритих даних автора методики.

    python3 scripts/big-five/norms.py IPIP300.dat            # перевірити, що файл норм той самий
    python3 scripts/big-five/norms.py IPIP300.dat --write    # перезаписати його

IPIP300.dat (307 313 анкет, 103 МБ) — https://osf.io/tbmh5/, Johnson's IPIP-NEO data repository.
Рядок файлу: номер (6), стать (1: 1 чоловік, 2 жінка), вік (2), дата й час (13), країна (11), 300 відповідей.
Обернені твердження у файлі вже перераховано, 0 — пропуск. Потрібен numpy.
"""
import json
import pathlib
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
TARGET = ROOT / "src/data/bigFive/norms.json"
REFERENCE = ROOT / "src/test/fixtures/bigFiveReference.json"
DOMAINS = ["N", "E", "O", "A", "C"]
SCALES = DOMAINS + [f"{d}{i}" for d in DOMAINS for i in range(1, 7)]
GROUPS = [(16, 17), (18, 20), (21, 25), (26, 30), (31, 40), (41, 50), (51, 60), (61, 99)]
ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

raw = np.fromfile(sys.argv[1], dtype=np.uint8)
raw = np.concatenate([raw, np.array([13, 10], dtype=np.uint8)]).reshape(-1, 335)
number = lambda a, b: np.array([int(bytes(r)) for r in raw[:, a:b]])
sex, age, answers = number(6, 7), number(7, 9), (raw[:, 33:333] - 48).astype(np.float32)

facet = np.arange(300) % 30  # N1, E1, O1, A1, C1, N2, …
domain = facet % 5
short = np.zeros(300, bool)
short[[o["n"] - 1 for o in json.loads(REFERENCE.read_text())["original"][:120]]] = True


def items(scale):
    d = DOMAINS.index(scale[0])
    return domain == d if len(scale) == 1 else facet == (int(scale[1]) - 1) * 5 + d


def alpha(m):
    k = m.shape[1]
    return k / (k - 1) * (1 - m.var(0, ddof=1).sum() / m.sum(1).var(ddof=1))


complete = (answers > 0).all(1) & (age >= 16)
blanks = (answers == 0).sum(1)
worst = np.stack([(answers[:, facet == f] == 0).sum(1) for f in range(30)], 1).max(1)
ok = (blanks <= 10) & (worst <= 2) & (age >= 16)
group_of = lambda s, g, base: base & (sex == s) & (age >= GROUPS[g][0]) & (age <= GROUPS[g][1])

forms = {"short": (short, 4), "full": (np.ones(300, bool), 10)}
reliability = {}
for form, (mask, _) in forms.items():
    reliability[form] = []
    for q in SCALES:
        pairs = [(group_of(s, g, complete), mask & items(q)) for s in (1, 2) for g in range(8)]
        reliability[form].append(round(float(np.average([alpha(answers[e][:, m].astype(np.float64)) for e, m in pairs], weights=[e.sum() for e, _ in pairs])), 3))

# поодинокі пропуски заповнюємо середньою відповіддю людини на ту саму шкалу
filled = answers.copy()
for f in range(30):
    c = np.where(facet == f)[0]
    part = filled[:, c]
    gap = part == 0
    with np.errstate(all="ignore"):
        mean = np.rint(np.nanmean(np.where(gap & ok[:, None], np.nan, np.where(gap, 3, part)), 1))
    filled[:, c] = np.where(gap, mean[:, None], part)
filled = filled.astype(np.int16)


def encode(scores, lo, hi, step):
    count = np.bincount(scores - lo, minlength=hi - lo + 1).astype(float)
    pct = (np.cumsum(count) - count / 2) / count.sum() * 100  # середній ранг
    jumps = np.diff(np.rint(pct[::step]).astype(int), prepend=0)
    return "".join(ABC[j] for j in jumps)


out = {
    "about": "IPIP-NEO, norms by sex and age. Source: Johnson, J. A., IPIP-NEO data repository (osf.io/tbmh5), IPIP300.dat; ages 16+, at most 10 blanks (2 per facet). pct = mid-percentile, integer steps, one base-62 character per raw score.",
    "groups": [list(g) for g in GROUPS],
    "n": {k: [int(group_of(s, g, ok).sum()) for g in range(8)] for s, k in ((1, "m"), (2, "f"))},
    "scales": SCALES,
}
for form, (mask, k) in forms.items():
    out[form] = {"alpha": reliability[form]}
    totals = np.stack([filled[:, mask & items(q)].sum(1) for q in SCALES], 1)
    for s, key in ((1, "m"), (2, "f")):
        out[form][key] = []
        for g in range(8):
            x = totals[group_of(s, g, ok)]
            code = ""
            for i, q in enumerate(SCALES):
                size = k * (6 if len(q) == 1 else 1)
                step = (2 if form == "short" else 5) if len(q) == 1 else 1
                code += encode(x[:, i], size, size * 5, step)
            out[form][key].append({
                "m": [round(round(float(v), 3), 2) for v in x.mean(0)],
                "s": [round(round(float(v), 3), 2) for v in x.std(0, ddof=1)],
                "p": code,
            })

text = json.dumps(out, separators=(",", ":"), ensure_ascii=False)
if "--write" in sys.argv:
    TARGET.write_text(text)
    print("записано", TARGET)
else:
    same = text == TARGET.read_text()
    print("анкет у нормах:", sum(map(sum, out["n"].values())), "| файл норм збігається:", same)
    sys.exit(0 if same else 1)

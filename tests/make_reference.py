"""Independent reference numbers from numpy matrix powers and scipy. Use: python3 tests/make_reference.py"""
import json
import numpy as np
from pathlib import Path
from scipy import stats
out = {}
YEARS, CYC = 20, 0.5
def arm(pP, pDS, pDP, cS, cP, cD, dy, uS, uP, cDeath=0.0):
    return dict(pProg=pP, pDieStable=pDS, pDieProg=pDP, cStable=cS, cProg=cP, cDrug=cD, drugYears=dy, uStable=uS, uProg=uP, cDeath=cDeath)
NEW = arm(.18, .02, .30, 4200., 9800., 52000., 2.0, .78, .55, 6500.)
OLD = arm(.30, .02, .32, 3100., 9800., 1800., 1.2, .74, .55, 6500.)
S = dict(years=YEARS, cycle=CYC, dCost=.035, dBen=.035)
def run(a, s):
    c = s["cycle"]; n = round(s["years"] / c)
    conv = lambda p: 1 - (1 - p) ** c
    pP, pDS, pDP = conv(a["pProg"]), conv(a["pDieStable"]), conv(a["pDieProg"])
    P = np.array([[max(0., 1 - pP - pDS), pP, pDS], [0., 1 - pDP, pDP], [0., 0., 1.]])
    cost = qaly = ly = 0.0
    tr = [np.array([1., 0., 0.])]
    for i in range(n): tr.append(tr[-1] @ P)
    for i in range(n):
        mid = i * c + c / 2; dC = 1 / (1.035 ** mid); dQ = dC
        s0, s1 = tr[i], tr[i + 1]
        aS, aP = (s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2
        toDead = s1[2] - s0[2]
        on = 1.0 if mid < a["drugYears"] else 0.0
        cost += dC * (c * (aS * a["cStable"] + aP * a["cProg"] + aS * on * a["cDrug"]) + toDead * a["cDeath"])
        qaly += dQ * c * (aS * a["uStable"] + aP * a["uProg"])
        ly += c * (aS + aP)
    return cost, qaly, ly, tr
cn, qn, lyn, trn = run(NEW, S); co, qo, lyo, _ = run(OLD, S)
out["new"] = dict(cost=cn, qaly=qn, lifeY=lyn); out["old"] = dict(cost=co, qaly=qo, lifeY=lyo)
out["icer"] = (cn - co) / (qn - qo)
out["nmb50k"] = (qn - qo) * 50000 - (cn - co)
out["trace10"] = [list(map(float, trn[i])) for i in (0, 1, 4, 20, 40)]
# A patient-by-patient simulation of the same model, as a second opinion
R = np.random.default_rng(3); N = 200000; c = CYC; n = round(YEARS / c)
def sim(a):
    conv = lambda p: 1 - (1 - p) ** c
    pP, pDS, pDP = conv(a["pProg"]), conv(a["pDieStable"]), conv(a["pDieProg"])
    state = np.zeros(N, dtype=int); cost = np.zeros(N); qaly = np.zeros(N)
    for i in range(n):
        mid = i * c + c / 2; d = 1 / (1.035 ** mid); on = 1.0 if mid < a["drugYears"] else 0.0
        alive0 = state.copy()
        u = R.random(N)
        new = state.copy()
        s0 = state == 0; new[s0 & (u < pP)] = 1; new[s0 & (u >= pP) & (u < pP + pDS)] = 2
        s1 = state == 1; new[s1 & (u < pDP)] = 2
        aS = ((alive0 == 0).astype(float) + (new == 0)) / 2; aP = ((alive0 == 1).astype(float) + (new == 1)) / 2
        toDead = ((new == 2) & (alive0 != 2)).astype(float)
        cost += d * (c * (aS * a["cStable"] + aP * a["cProg"] + aS * on * a["cDrug"]) + toDead * a["cDeath"])
        qaly += d * c * (aS * a["uStable"] + aP * a["uProg"])
        state = new
    return cost.mean(), qaly.mean(), cost.std() / np.sqrt(N), qaly.std() / np.sqrt(N)
sc, sq, sce, sqe = sim(NEW); out["simNew"] = dict(cost=sc, qaly=sq, costSe=sce, qalySe=sqe)
# Break-even drug price at 50k, found by bisection on the same matrix model
def nmb(price, k=50000.):
    a = dict(NEW); a["cDrug"] = price
    cc, qq, _, _ = run(a, S); return (qq - qo) * k - (cc - co)
lo, hi = 0., 1e7
for _ in range(200):
    m = (lo + hi) / 2
    if nmb(m) > 0: lo = m
    else: hi = m
out["breakEven50k"] = (lo + hi) / 2
out["beta"] = [float(stats.beta.mean(*( (0.78*60), ((1-0.78)*60) ))), float(stats.beta.std(0.78*60, (1-0.78)*60))]
Path(__file__).with_name("reference.json").write_text(json.dumps(out, indent=1))
print({k: v for k, v in out.items() if k not in ("trace10",)})

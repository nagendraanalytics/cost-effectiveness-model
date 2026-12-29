// Three-state Markov cost-effectiveness model (stable, progressed, dead) with a half-cycle correction,
// plus one-way sensitivity, probabilistic uncertainty and a budget impact model.
export const STATES = ["Stable", "Progressed", "Dead"];
export const yearly = (p, cycleYears) => 1 - (1 - p) ** cycleYears;   // a yearly chance over a shorter cycle
export const disc = (rate, t) => 1 / (1 + rate) ** t;

// arm: {pProg, pDieStable, pDieProg, cStable, cProg, cDrug, drugYears, uStable, uProg, cDeath}
export function trace(arm, s) {
  const n = Math.round(s.years / s.cycle), rows = [];
  let st = 1, pr = 0, dead = 0, cost = 0, qaly = 0, lifeY = 0, timeProg = 0;
  const pP = yearly(arm.pProg, s.cycle), pDS = yearly(arm.pDieStable, s.cycle), pDP = yearly(arm.pDieProg, s.cycle), stay = Math.max(0, 1 - pP - pDS);
  for (let i = 0; i < n; i++) {
    const t = i * s.cycle, mid = t + s.cycle / 2, dC = disc(s.dCost, mid), dQ = disc(s.dBen, mid);
    rows.push({ t, st, pr, dead, live: st + pr, cost, qaly });
    const nSt = st * stay, nPr = pr * (1 - pDP) + st * pP, toDead = st * pDS + pr * pDP;
    const avgS = (st + nSt) / 2, avgP = (pr + nPr) / 2, onDrug = mid < arm.drugYears ? 1 : 0;   // half-cycle correction
    cost += dC * (s.cycle * (avgS * arm.cStable + avgP * arm.cProg + avgS * onDrug * arm.cDrug) + toDead * arm.cDeath);
    qaly += dQ * s.cycle * (avgS * arm.uStable + avgP * arm.uProg);
    lifeY += s.cycle * (avgS + avgP); timeProg += s.cycle * avgP;
    st = nSt; pr = nPr; dead += toDead;
  }
  rows.push({ t: n * s.cycle, st, pr, dead, live: st + pr, cost, qaly });
  return { cost, qaly, lifeY, timeProg, rows, alive: st + pr };
}
export function compare(nw, old, s) {
  const a = trace(nw, s), b = trace(old, s), dCost = a.cost - b.cost, dQaly = a.qaly - b.qaly;
  const icer = Math.abs(dQaly) < 1e-12 ? null : dCost / dQaly;
  const dominant = dCost <= 0 && dQaly >= 0, dominated = dCost >= 0 && dQaly <= 0;
  return { a, b, dCost, dQaly, icer, dominant, dominated, nmb: (k) => dQaly * k - dCost, good: (k) => dQaly * k - dCost > 0 };
}
// The drug price that makes the treatment exactly worth it at a threshold.
export function breakEven(nw, old, s, k) {
  const at = (price) => { const r = compare({ ...nw, cDrug: price }, old, s); return r.nmb(k); };
  let lo = 0, hi = Math.max(1, nw.cDrug * 4 + 1000);
  if (at(0) < 0) return null;   // not worth it even free
  for (let i = 0; i < 60 && at(hi) > 0; i++) hi *= 2;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (at(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
// One input at a time, low and high, measured by net monetary benefit.
export function oneWay(nw, old, s, k, ranges) {
  const base = compare(nw, old, s).nmb(k);
  return ranges.map((r) => {
    const mk = (v) => { const a = { ...nw }, b = { ...old }, set = { ...s }; if (r.where === "new") a[r.key] = v; else if (r.where === "old") b[r.key] = v; else if (r.where === "both") { a[r.key] = v; b[r.key] = v; } else set[r.key] = v; return compare(a, b, set).nmb(k); };
    const lo = mk(r.lo), hi = mk(r.hi); return { ...r, lo: Math.min(lo, hi), hi: Math.max(lo, hi), loIn: r.lo, hiIn: r.hi, swing: Math.abs(hi - lo), base };
  }).sort((x, y) => y.swing - x.swing);
}
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296; }; }
export const normal = (r) => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
export function gammaDraw(k, r) { if (k < 1) return gammaDraw(k + 1, r) * r() ** (1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = normal(r), v = (1 + c * x) ** 3; if (v > 0 && Math.log(r()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; } }
export const betaDraw = (a, b, r) => { const x = gammaDraw(a, r); return x / (x + gammaDraw(b, r)); };
// A beta distribution with the mean and spread implied by "as if seen in n patients".
export const betaFrom = (mean, n) => [Math.max(0.001, mean * n), Math.max(0.001, (1 - mean) * n)];
// A gamma distribution with the given mean and relative spread.
export const gammaFrom = (mean, cv) => { const k = 1 / (cv * cv); return [k, mean / k]; };

export function psa(nw, old, s, k, u, n = 1000, seed = 7) {
  const r = rng(seed), pts = []; let good = 0, sumC = 0, sumQ = 0;
  for (let i = 0; i < n; i++) {
    const draw = (arm, src) => ({ ...arm,
      pProg: u.probN ? betaDraw(...betaFrom(Math.min(0.999, src.pProg), u.probN), r) : src.pProg,
      pDieStable: u.probN ? betaDraw(...betaFrom(Math.min(0.999, src.pDieStable), u.probN), r) : src.pDieStable,
      pDieProg: u.probN ? betaDraw(...betaFrom(Math.min(0.999, src.pDieProg), u.probN), r) : src.pDieProg,
      cStable: u.costCv ? gammaPick(src.cStable, u.costCv, r) : src.cStable,
      cProg: u.costCv ? gammaPick(src.cProg, u.costCv, r) : src.cProg,
      cDrug: u.costCv ? gammaPick(src.cDrug, u.costCv, r) : src.cDrug,
      uStable: u.utilN ? betaDraw(...betaFrom(Math.min(0.999, Math.max(0.001, src.uStable)), u.utilN), r) : src.uStable,
      uProg: u.utilN ? betaDraw(...betaFrom(Math.min(0.999, Math.max(0.001, src.uProg)), u.utilN), r) : src.uProg });
    const c = compare(draw(nw, nw), draw(old, old), s); pts.push([c.dQaly, c.dCost]); sumC += c.dCost; sumQ += c.dQaly; if (c.nmb(k) > 0) good++;
  }
  return { pts, pGood: good / n, meanCost: sumC / n, meanQaly: sumQ / n };
}
const gammaPick = (mean, cv, r) => mean <= 0 ? mean : gammaDraw(1 / (cv * cv), r) * mean * cv * cv;
export const acceptability = (pts, ks) => ks.map((k) => [k, pts.reduce((a, [q, c]) => a + (q * k - c > 0 ? 1 : 0), 0) / pts.length]);

// Budget impact: who is eligible, how many take it up, and what the payer pays each year.
export function impact(b, nw, old, s) {
  const rows = []; let totalNew = 0, totalOld = 0;
  // Average yearly cost per patient over the payer's own window, undiscounted, so a drug taken for
  // only the first years still shows its weight.
  const win = Math.max(1e-9, Math.min(s.years, b.years)), avg = (arm) => trace(arm, { ...s, years: win, dCost: 0, dBen: 0 }).cost / win;
  const eligible = b.population * b.share, perNew = avg(nw), perOld = avg(old);
  for (let y = 0; y < b.years; y++) {
    const pop = eligible * (1 + b.growth) ** y, take = Math.min(1, b.uptake[y] ?? b.uptake.at(-1) ?? 0);
    const withNew = pop * (take * perNew + (1 - take) * perOld), without = pop * perOld;
    rows.push({ year: y + 1, pop, take, withNew, without, diff: withNew - without, perPatient: perNew - perOld });
    totalNew += withNew; totalOld += without;
  }
  return { rows, eligible, perNew, perOld, totalNew, totalOld, diff: totalNew - totalOld };
}
export function problems(d) {
  const e = [], bad = (k, t) => e.push([k, t]), pr = (v) => v >= 0 && v <= 1, money = (v) => v >= 0 && v <= 1e9;
  if (!(d.s.years > 0 && d.s.years <= 100)) bad("years", "The time horizon should be from 0 to 100 years.");
  if (!([0.25, 0.5, 1].includes(d.s.cycle))) bad("cycle", "Choose a cycle length.");
  if (!pr(d.s.dCost)) bad("dCost", "The discount rate for costs should be from 0 to 100%."); if (!pr(d.s.dBen)) bad("dBen", "The discount rate for health should be from 0 to 100%.");
  if (!(d.k >= 0 && d.k <= 1e9)) bad("k", "Willingness to pay should be an amount from 0 up.");
  for (const [arm, w] of [[d.nw, "new"], [d.old, "old"]]) {
    const P = (k, t) => { if (!pr(arm[k])) bad(`${w}-${k}`, `${t} should be from 0 to 100%.`); };
    P("pProg", "Chance of getting worse"); P("pDieStable", "Chance of dying while stable"); P("pDieProg", "Chance of dying once worse"); P("uStable", "Quality of life while stable"); P("uProg", "Quality of life once worse");
    if (arm.pProg + arm.pDieStable > 1) bad(`${w}-pProg`, "Getting worse and dying while stable cannot add up to more than 100% a year.");
    for (const [k, t] of [["cStable", "Cost while stable"], ["cProg", "Cost once worse"], ["cDrug", "Drug cost"], ["cDeath", "One-off cost at death"]]) if (!money(arm[k])) bad(`${w}-${k}`, `${t} should be an amount from 0 up.`);
    if (!(arm.drugYears >= 0 && arm.drugYears <= 100)) bad(`${w}-drugYears`, "Years on the drug should be from 0 to 100.");
    if (arm.uProg > arm.uStable + 1e-9) bad(`${w}-uProg`, "Quality of life once worse is higher than while stable. Check that.");
  }
  if (!(Number.isInteger(d.b.population) && d.b.population >= 0 && d.b.population <= 1e9)) bad("population", "The population should be a whole number from 0 up.");
  if (!pr(d.b.share)) bad("share", "The eligible share should be from 0 to 100%."); if (!(d.b.growth >= -0.5 && d.b.growth <= 1)) bad("growth", "Population growth should be from −50 to 100% a year.");
  d.b.uptake.forEach((v, i) => { if (!pr(v)) bad(`up${i}`, `Uptake in year ${i + 1} should be from 0 to 100%.`); });
  if (!(d.u.probN >= 0 && d.u.probN <= 1e6)) bad("probN", "Patients behind the chances should be 0 or more."); if (!(d.u.utilN >= 0 && d.u.utilN <= 1e6)) bad("utilN", "Patients behind the quality-of-life values should be 0 or more.");
  if (!(d.u.costCv >= 0 && d.u.costCv <= 3)) bad("costCv", "Cost uncertainty should be from 0 to 300%.");
  return e;
}

const $ = (s, r = document) => r.querySelector(s), KEY = "cea-v1", X = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const CUR = [["$", "US dollar", "en-US"], ["€", "Euro", "de-DE"], ["£", "Pound", "en-GB"], ["₹", "Rupee", "en-IN"], ["", "No symbol", "en-US"]];
const ARM = [["pProg", "Gets worse", "Chance in a year, while stable", "%"], ["pDieStable", "Dies while stable", "Chance in a year", "%"], ["pDieProg", "Dies once worse", "Chance in a year", "%"], ["uStable", "Quality of life, stable", "1 is full health, 0 is death"], ["uProg", "Quality of life, worse", ""], ["cStable", "Care cost, stable", "A year, not counting the drug"], ["cProg", "Care cost, worse", "A year"], ["cDrug", "Drug cost", "A year, while on it"], ["drugYears", "Years on the drug", "", "years"], ["cDeath", "One-off cost at death", ""]];
const PCT = new Set(["pProg", "pDieStable", "pDieProg", "uStable", "uProg"]);
const BASE = () => ({ cur: "0", years: "20", cycle: "0.5", dCost: "3.5", dBen: "3.5", k: "50000",
  nw: { pProg: "18", pDieStable: "2", pDieProg: "30", uStable: "78", uProg: "55", cStable: "4200", cProg: "9800", cDrug: "52000", drugYears: "2", cDeath: "6500" },
  old: { pProg: "30", pDieStable: "2", pDieProg: "32", uStable: "74", uProg: "55", cStable: "3100", cProg: "9800", cDrug: "1800", drugYears: "1.2", cDeath: "6500" },
  population: "1000000", share: "0.4", growth: "2", uptake: ["5", "15", "30", "45", "55"], probN: "200", utilN: "200", costCv: "20", runs: "1000" });
const TOP = ["cur", "years", "cycle", "dCost", "dBen", "k", "population", "share", "growth", "probN", "utilN", "costCv", "runs"];
const clean = (o) => { const s = BASE(); for (const k of TOP) if (typeof o[k] === "string") s[k] = o[k].slice(0, 16); for (const g of ["nw", "old"]) if (o[g] && typeof o[g] === "object") for (const [k] of ARM) if (typeof o[g][k] === "string") s[g][k] = o[g][k].slice(0, 16); if (Array.isArray(o.uptake) && o.uptake.length === 5) s.uptake = o.uptake.map((v) => String(v ?? "").slice(0, 8)); return s; };
let S; try { S = clean(JSON.parse(localStorage.getItem(KEY)) || {}); } catch { S = BASE(); }
const num = (t) => /^\s*-?(\d+\.?\d*|\.\d+)\s*$/.test(t) ? Number(t) : NaN, save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window */ } };
const armOf = (g) => Object.fromEntries(ARM.map(([k]) => [k, PCT.has(k) ? num(S[g][k]) / 100 : num(S[g][k])]));
const read = () => ({ nw: armOf("nw"), old: armOf("old"), s: { years: num(S.years), cycle: num(S.cycle), dCost: num(S.dCost) / 100, dBen: num(S.dBen) / 100 }, k: num(S.k),
  b: { population: num(S.population), share: num(S.share) / 100, growth: num(S.growth) / 100, years: 5, uptake: S.uptake.map((v) => num(v) / 100) },
  u: { probN: num(S.probN), utilN: num(S.utilN), costCv: num(S.costCv) / 100 } });
const sym = () => CUR[+S.cur][0], loc = () => CUR[+S.cur][2];
const money = (v) => (v < 0 ? "−" : "") + sym() + Math.round(Math.abs(v)).toLocaleString(loc());
const short = (v) => { const a = Math.abs(v), IN = loc() === "en-IN", sg = v < 0 ? "−" : "";
  const [d, u] = IN ? (a >= 1e7 ? [a / 1e7, " Cr"] : a >= 1e5 ? [a / 1e5, " L"] : a >= 1e4 ? [a / 1e3, "k"] : [a, ""]) : (a >= 1e9 ? [a / 1e9, "bn"] : a >= 1e6 ? [a / 1e6, "m"] : a >= 1e4 ? [a / 1e3, "k"] : [a, ""]);
  return sg + sym() + (u ? (d < 10 ? d.toFixed(1) : Math.round(d).toLocaleString(loc())) : Math.round(d).toLocaleString(loc())) + u; };
const n2 = (v) => (Math.round(v * 100) / 100).toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }), n0 = (v) => Math.round(v).toLocaleString(loc());
const pcx = (v) => `${Math.round(v * 1000) / 10}%`, pc = (v) => v > 0 && v < 0.005 ? "under 1%" : v < 1 && v > 0.995 ? "over 99%" : `${Math.round(v * 100)}%`, yrs = (v) => `${Math.round(v * 10) / 10} year${Math.round(v * 10) / 10 === 1 ? "" : "s"}`;
let view = null, timer = 0;

const F = (k, l, h, u = "", g = null) => { const v = g ? S[g][k] : S[k], id = g ? `${g}-${k}` : k; return `<label><b>${X(l)}</b><small>${h}</small><span class="u"><input type="text" inputmode="decimal" id="i-${id}" ${g ? `data-g="${g}" data-k="${k}"` : `data-k="${k}"`} value="${X(v)}" autocomplete="off">${u ? `<i>${u}</i>` : ""}</span></label>`; };
function page() {
  $("#main").innerHTML = `<h1>Cost-effectiveness and budget impact</h1>
  <div class="hero"><p class="icer" id="icer"></p><div><p class="lede" id="lede"></p><p id="verdict"></p></div></div>
  <section><h2>The two treatments</h2><p class="soft">All of these are made up. Replace them with your own. Chances are for one year and are turned into cycle chances inside the model.</p>
  <div class="arms"><span></span><span class="hd n">New treatment</span><span class="hd o">Current care</span>
  ${ARM.map(([k, l, h, u]) => `<span class="lab">${l}${h ? `<small>${h}</small>` : ""}</span>${["nw", "old"].map((g) => `<span class="wu"><input type="text" inputmode="decimal" id="i-${g}-${k}" data-g="${g}" data-k="${k}" value="${X(S[g][k])}" aria-label="${l}, ${g === "nw" ? "new treatment" : "current care"}" autocomplete="off">${u === "%" || PCT.has(k) ? '<i>%</i>' : u ? `<i>${u}</i>` : ""}</span>`).join("")}`).join("")}</div>
  <h3>Settings</h3><div class="set">${F("years", "Time horizon", "How long to follow patients", "years")}<label><b>Cycle length</b><small>How often patients can move</small><span class="u"><select data-k="cycle" id="i-cycle">${[["0.25", "3 months"], ["0.5", "6 months"], ["1", "1 year"]].map(([v, t]) => `<option value="${v}" ${S.cycle === v ? "selected" : ""}>${t}</option>`).join("")}</select></span></label>
  ${F("dCost", "Discount, costs", "A year", "%")}${F("dBen", "Discount, health", "A year", "%")}${F("k", "Willingness to pay", "Per extra QALY", sym() || "")}<label><b>Currency</b><small>Symbol only, no conversion</small><span class="u"><select data-k="cur" id="i-cur">${CUR.map((c, i) => `<option value="${i}" ${+S.cur === i ? "selected" : ""}>${c[0] ? `${c[0]} ${c[1]}` : c[1]}</option>`).join("")}</select></span></label></div><p class="err" id="err" role="alert"></p></section>
  <section><h2>Results</h2><p class="soft">Per patient, over the whole time horizon, discounted.</p><div class="tw" id="res"></div><div id="rnote"></div>
  <h3>Where patients are over time</h3><div class="duo"><div class="ch" id="tn"></div><div class="ch" id="to"></div></div></section>
  <section><h2>What moves the answer</h2><p class="soft">Each input is taken to a low and a high value on its own. The bars show net benefit at your willingness to pay: anything right of the line is worth it.</p><div class="ch" id="tor"></div></section>
  <section><h2>How sure can you be</h2><p class="soft">Many runs with every input drawn from a range, to show how much the answer could move.</p>
  <div class="set">${F("probN", "Patients behind the chances", "Higher means more certain")}${F("utilN", "Patients behind the quality of life", "Higher means more certain")}${F("costCv", "Cost uncertainty", "Spread around each cost", "%")}${F("runs", "Runs", "More is smoother but slower")}</div><p class="err" id="uerr" role="alert"></p>
  <div class="duo"><div class="ch" id="plane"></div><div class="ch" id="ceac"></div></div><div id="unote"></div></section>
  <section><h2>What it would cost a payer</h2><p class="soft">Over five years, for a population you cover. Costs here are average yearly costs per patient over these five years, not discounted.</p>
  <div class="set">${F("population", "People covered", "")}${F("share", "Share eligible", "", "%")}${F("growth", "Population growth", "A year", "%")}</div>
  <h3>Share of eligible patients on the new treatment</h3><div class="upt">${S.uptake.map((v, i) => `<label>Year ${i + 1}<span class="u"><input type="text" inputmode="decimal" id="i-up${i}" data-u="${i}" value="${X(v)}" aria-label="Uptake in year ${i + 1}" autocomplete="off"><i>%</i></span></label>`).join("")}</div>
  <div class="tw" id="bi"></div><div class="ch" id="bich"></div></section>
  <div class="row"><button class="btn" data-a="copy">Copy the summary</button><button class="lk" data-a="reset">Start again with the example</button><span id="said" role="status" class="soft"></span></div>`; run();
}
const SENS = () => { const d = read(); return [
  { key: "cDrug", where: "new", name: "Drug cost", lo: d.nw.cDrug * 0.5, hi: d.nw.cDrug * 1.5, fmt: money },
  { key: "pProg", where: "new", name: "Gets worse, new treatment", lo: d.nw.pProg * 0.7, hi: Math.min(0.99, d.nw.pProg * 1.3), fmt: pc },
  { key: "pProg", where: "old", name: "Gets worse, current care", lo: d.old.pProg * 0.7, hi: Math.min(0.99, d.old.pProg * 1.3), fmt: pc },
  { key: "uStable", where: "new", name: "Quality of life while stable, new", lo: Math.max(0, d.nw.uStable - 0.1), hi: Math.min(1, d.nw.uStable + 0.1), fmt: (v) => n2(v) },
  { key: "uProg", where: "both", name: "Quality of life once worse", lo: Math.max(0, d.nw.uProg - 0.15), hi: Math.min(1, d.nw.uProg + 0.15), fmt: (v) => n2(v) },
  { key: "cProg", where: "both", name: "Care cost once worse", lo: d.nw.cProg * 0.5, hi: d.nw.cProg * 1.5, fmt: money },
  { key: "drugYears", where: "new", name: "Years on the drug", lo: Math.max(0, d.nw.drugYears - 1), hi: d.nw.drugYears + 1, fmt: yrs },
  { key: "pDieProg", where: "both", name: "Dies once worse", lo: d.nw.pDieProg * 0.7, hi: Math.min(0.99, d.nw.pDieProg * 1.3), fmt: pc },
  { key: "dBen", where: "set", name: "Discount on health", lo: 0, hi: 0.06, fmt: pc },
]; };
function run() {
  save(); const d = read(), e = problems(d);
  document.querySelectorAll("[data-k],[data-u]").forEach((i) => i.setAttribute("aria-invalid", e.some(([k]) => i.id === `i-${k}`)));
  const main = e.filter(([k]) => !/^(population|share|growth|up\d|probN|utilN|costCv)$/.test(k));
  $("#err").textContent = [...new Set(main.map((v) => v[1]))].join(" ");
  $("#uerr").textContent = [...new Set(e.filter(([k]) => /^(probN|utilN|costCv)$/.test(k)).map((v) => v[1]))].join(" ");
  if (main.length) { view = null; $("#icer").innerHTML = `<span>Cost per extra QALY</span>—`; $("#lede").textContent = [...new Set(main.map((v) => v[1]))][0]; $("#verdict").innerHTML = ""; for (const k of ["res", "rnote", "tn", "to", "tor", "plane", "ceac", "unote", "bi", "bich"]) $(`#${k}`).innerHTML = ""; return; }
  const r = compare(d.nw, d.old, d.s), be = breakEven(d.nw, d.old, d.s, d.k); view = { d, r, be };
  const worth = r.nmb(d.k) > 0;
  $("#icer").innerHTML = `<span>Cost per extra QALY</span>${r.dominant ? "Cheaper and better" : r.dominated ? "Dearer and worse" : r.icer === null ? "—" : money(r.icer)}`;
  $("#lede").textContent = r.dominant ? `The new treatment costs ${money(-r.dCost)} less per patient and gives ${n2(r.dQaly)} more QALYs. There is no trade-off to weigh.` : r.dominated ? `The new treatment costs ${money(r.dCost)} more per patient and gives ${n2(-r.dQaly)} fewer QALYs.` : `The new treatment costs ${money(r.dCost)} more per patient and gives ${n2(r.dQaly)} more QALYs, which is ${money(r.icer)} for each extra QALY.`;
  $("#verdict").innerHTML = `<span class="chip ${worth ? "y" : "n"}">${worth ? "Worth it" : "Not worth it"} at ${money(d.k)} per QALY</span>` + (be !== null && !r.dominant ? ` <span class="chip">Worth it if the drug cost were ${money(be)} a year or less</span>` : "");
  results(); traces(); tornado(); uncertainty(); budget();
}
function results() {
  const { d, r, be } = view, a = r.a, b = r.b, row = (n, x, y, f, inc = true) => `<tr><td class="l">${n}</td><td>${f(x)}</td><td>${f(y)}</td><td>${inc ? f(x - y) : ""}</td></tr>`;
  $("#res").innerHTML = `<table><thead><tr><th class="l">Per patient</th><th>New treatment</th><th>Current care</th><th>Difference</th></tr></thead><tbody>
  ${row("Total cost", a.cost, b.cost, money)}${row("QALYs", a.qaly, b.qaly, (v) => n2(v))}${row("Life years", a.lifeY, b.lifeY, (v) => n2(v))}${row("Years once worse", a.timeProg, b.timeProg, (v) => n2(v))}${row("Alive at the end", a.alive, b.alive, pc)}
  <tr class="tot"><td class="l">Cost per extra QALY</td><td colspan="2"></td><td>${r.dominant ? "Cheaper and better" : r.dominated ? "Dearer and worse" : money(r.icer)}</td></tr>
  <tr><td class="l">Net benefit at ${money(d.k)}</td><td colspan="2"></td><td style="color:${r.nmb(d.k) > 0 ? "var(--good)" : "var(--bad)"}">${money(r.nmb(d.k))}</td></tr></tbody></table>`;
  const n = []; if (a.cost > b.cost && a.lifeY > b.lifeY) n.push(`Part of the extra cost is simply living longer: ${n2(a.lifeY - b.lifeY)} more life years of ordinary care, not only the drug.`);
  if (be !== null && be < d.nw.cDrug) n.push(`At ${money(d.nw.cDrug)} a year the drug is above the break-even price of ${money(be)}, a cut of ${pc(1 - be / d.nw.cDrug)}.`);
  if (d.s.years < 15 && a.alive > 0.1) n.push(`${pc(a.alive)} of patients are still alive when the model stops, so costs and benefits after that are left out. A longer horizon would change the answer.`);
  if (d.s.dBen !== d.s.dCost) n.push("Discounting health at a different rate from costs is unusual. Most guidelines use the same rate for both.");
  $("#rnote").innerHTML = n.map((t) => `<p class="note">${t}</p>`).join("");
}
function area(id, arm, title) {
  const { d } = view, t = trace(arm, d.s), W = 500, H = 240, L = 40, R = 10, T = 16, B = 30, n = t.rows.length - 1, end = d.s.years;
  const x = (v) => L + (W - L - R) * v / end, y = (v) => T + (H - T - B) * (1 - v);
  const band = (f0, f1, col, op) => `<path d="M${t.rows.map((p) => `${x(p.t)},${y(f0(p))}`).join("L")}L${[...t.rows].reverse().map((p) => `${x(p.t)},${y(f1(p))}`).join("L")}Z" fill="${col}" opacity="${op}"/>`;
  let g = "";
  for (let v = 0; v <= 1.0001; v += 0.25) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`;
  const gap = end <= 10 ? 2 : end <= 25 ? 5 : 10; for (let v = 0; v <= end + 1e-9; v += gap) g += `<text x="${x(v)}" y="${H - B + 17}" text-anchor="middle">${Math.round(v)}</text>`;
  g += band((p) => 0, (p) => p.st, "var(--new)", 0.75) + band((p) => p.st, (p) => p.st + p.pr, "var(--old)", 0.6) + band((p) => p.st + p.pr, (p) => 1, "var(--soft)", 0.22);
  g += `<text x="${(L + W - R) / 2}" y="${H - 3}" text-anchor="middle">Years</text>`;
  $(id).innerHTML = `<h3 style="margin-top:0">${title}</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}: share of patients stable, worse and dead over ${end} years. ${pc(t.alive)} alive at the end.">${g}</svg><p class="sm soft" style="margin-top:4px">${pc(t.alive)} alive at ${end} years, ${n2(t.lifeY)} life years each.</p>`;
}
function traces() { const { d } = view; area("#tn", d.nw, "New treatment"); area("#to", d.old, "Current care"); $("#to").insertAdjacentHTML("beforeend", `<div class="key"><span style="--c:var(--new);--o:.75">Stable</span><span style="--c:var(--old);--o:.6">Worse</span><span style="--c:var(--soft);--o:.22">Dead</span></div>`); }
function tornado() {
  const { d } = view, rows = oneWay(d.nw, d.old, d.s, d.k, SENS()), base = rows[0].base, W = 760, rowH = 30, H = rows.length * rowH + 52, L = 230, R = 16;
  const lo = Math.min(base, ...rows.map((r) => r.lo)), hi = Math.max(base, ...rows.map((r) => r.hi)), pad = (hi - lo) * 0.08 || 1, a = lo - pad, b = hi + pad, x = (v) => L + (W - L - R) * (v - a) / (b - a);
  let g = ""; const ticks = 4; for (let i = 0; i <= ticks; i++) { const v = a + (b - a) * i / ticks; g += `<line x1="${x(v)}" x2="${x(v)}" y1="18" y2="${H - 30}" stroke="var(--rule)"/><text x="${x(v)}" y="${H - 14}" text-anchor="middle">${short(v)}</text>`; }
  if (a < 0 && b > 0) { const right = x(0) > L + (W - L - R) * 0.6; g += `<line x1="${x(0)}" x2="${x(0)}" y1="18" y2="${H - 30}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/><text class="s" x="${x(0) + (right ? -6 : 6)}" y="30" text-anchor="${right ? "end" : "start"}">Worth it from here →</text>`; }
  rows.forEach((r, i) => { const yy = 34 + i * rowH, l = Math.min(r.lo, r.hi), h = Math.max(r.lo, r.hi);
    g += `<text x="${L - 10}" y="${yy + 14}" text-anchor="end" class="s">${X(r.name)}</text>`;
    g += `<rect x="${x(l)}" y="${yy + 2}" width="${Math.max(1.5, x(Math.min(h, base)) - x(l))}" height="18" fill="var(--old)" opacity=".8"/>`;
    g += `<rect x="${x(Math.max(l, base))}" y="${yy + 2}" width="${Math.max(1.5, x(h) - x(Math.max(l, base)))}" height="18" fill="var(--new)" opacity=".8"/>`;
    g += `<title>${X(r.name)}: ${X(r.fmt(r.loIn))} to ${X(r.fmt(r.hiIn))}</title>`; });
  g += `<line x1="${x(base)}" x2="${x(base)}" y1="28" y2="${H - 30}" stroke="var(--ink)" stroke-width="2"/>`;
  $("#tor").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Which inputs move net benefit most. ${rows.slice(0, 3).map((r) => r.name).join(", ")} matter most.">${g}</svg>
  <div class="key"><span style="--c:var(--ink)">Net benefit now, ${money(base)}</span><span style="--c:var(--new);--o:.8">Better than now</span><span style="--c:var(--old);--o:.8">Worse than now</span></div>
  <div class="tw"><table><thead><tr><th class="l">Input</th><th class="l">Low</th><th class="l">High</th><th>Net benefit, low</th><th>Net benefit, high</th><th>Swing</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="l">${X(r.name)}</td><td class="l">${X(r.fmt(r.loIn))}</td><td class="l">${X(r.fmt(r.hiIn))}</td><td>${money(r.lo)}</td><td>${money(r.hi)}</td><td>${money(r.swing)}</td></tr>`).join("")}</tbody></table></div>`;
}
function uncertainty() {
  const { d, r } = view, runs = Math.max(50, Math.min(5000, Math.round(num(S.runs)) || 1000));
  const p = psa(d.nw, d.old, d.s, d.k, d.u, runs); view.p = p;
  const W = 480, H = 320, L = 62, R = 14, T = 18, B = 40, qs = p.pts.map((v) => v[0]), cs = p.pts.map((v) => v[1]);
  const qa = Math.min(0, ...qs), qb = Math.max(0, ...qs), ca = Math.min(0, ...cs), cb = Math.max(0, ...cs), pq = (qb - qa) * 0.08 || 0.1, pcst = (cb - ca) * 0.08 || 100;
  const x = (v) => L + (W - L - R) * (v - (qa - pq)) / ((qb + pq) - (qa - pq)), y = (v) => T + (H - T - B) * (1 - (v - (ca - pcst)) / ((cb + pcst) - (ca - pcst)));
  let g = `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="var(--soft)"/><line x1="${x(0)}" x2="${x(0)}" y1="${T}" y2="${H - B}" stroke="var(--soft)"/>`;
  const k = d.k, qLo = qa - pq, qHi = qb + pq; g += `<line x1="${x(qLo)}" y1="${y(qLo * k)}" x2="${x(qHi)}" y2="${y(qHi * k)}" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  for (let i = 0; i <= 3; i++) { const v = (ca - pcst) + ((cb + pcst) - (ca - pcst)) * i / 3; g += `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`; }
  for (let i = 0; i <= 3; i++) { const v = qLo + (qHi - qLo) * i / 3; g += `<text x="${x(v)}" y="${H - B + 16}" text-anchor="middle">${n2(v)}</text>`; }
  p.pts.forEach(([q, c]) => { g += `<circle cx="${x(q).toFixed(1)}" cy="${y(c).toFixed(1)}" r="2.2" fill="${q * k - c > 0 ? "var(--good)" : "var(--bad)"}" opacity=".5"/>`; });
  g += `<circle cx="${x(r.dQaly)}" cy="${y(r.dCost)}" r="5.5" fill="var(--ink)" stroke="var(--card)" stroke-width="2"/><text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">Extra QALYs</text>`;
  $("#plane").innerHTML = `<h3 style="margin-top:0">Each run</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Extra cost against extra QALYs for ${runs} runs. ${pc(p.pGood)} are worth it at ${money(k)}.">${g}</svg><p class="sm soft" style="margin-top:4px">Dashed line: your willingness to pay. Green runs sit below it.</p>`;
  const kTop = d.k > 0 ? d.k * 4 : 100000, ks = Array.from({ length: 41 }, (_, i) => i * kTop / 40), cv = acceptability(p.pts, ks), W2 = 480, H2 = 320, L2 = 46;
  const x2 = (v) => L2 + (W2 - L2 - R) * v / (ks.at(-1) || 1), y2 = (v) => T + (H2 - T - B) * (1 - v);
  let g2 = ""; for (let v = 0; v <= 1.0001; v += 0.25) g2 += `<line x1="${L2}" x2="${W2 - R}" y1="${y2(v)}" y2="${y2(v)}" stroke="var(--rule)"/><text x="${L2 - 6}" y="${y2(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`;
  for (let i = 0; i <= 4; i++) { const v = (ks.at(-1) || 0) * i / 4; g2 += `<text x="${x2(v)}" y="${H2 - B + 16}" text-anchor="middle">${short(v)}</text>`; }
  g2 += `<polyline points="${cv.map(([a2, b2]) => `${x2(a2)},${y2(b2)}`).join(" ")}" fill="none" stroke="var(--new)" stroke-width="2.5"/>`;
  g2 += `<line x1="${x2(d.k)}" x2="${x2(d.k)}" y1="${T}" y2="${H2 - B}" stroke="var(--ink)" stroke-dasharray="5 4"/><circle cx="${x2(d.k)}" cy="${y2(p.pGood)}" r="5" fill="var(--ink)"/><text class="s" x="${x2(d.k) + (d.k > ks.at(-1) * 0.6 ? -8 : 8)}" y="${y2(p.pGood) - 10}" text-anchor="${d.k > ks.at(-1) * 0.6 ? "end" : "start"}">${pc(p.pGood)}</text>`;
  g2 += `<text x="${(L2 + W2 - R) / 2}" y="${H2 - 6}" text-anchor="middle">Willingness to pay per QALY</text>`;
  $("#ceac").innerHTML = `<h3 style="margin-top:0">Chance it is worth it</h3><svg viewBox="0 0 ${W2} ${H2}" role="img" aria-label="Chance the new treatment is worth it at each willingness to pay, ${pc(p.pGood)} at ${money(d.k)}.">${g2}</svg><p class="sm soft" style="margin-top:4px">At ${money(d.k)} per QALY, ${pc(p.pGood)} of runs say it is worth it.</p>`;
  const un = []; if (p.pGood > 0.4 && p.pGood < 0.6) un.push("The runs are split almost evenly, so the single answer above should not be read as settled.");
  if ((r.nmb(d.k) > 0) !== (p.pGood > 0.5)) un.push("The single answer and most of the runs disagree. That happens when the ranges are wide or the result sits near the line.");
  if (d.u.probN && d.u.probN < 30) un.push("Very few patients behind the chances makes the ranges extremely wide.");
  $("#unote").innerHTML = un.map((t) => `<p class="note">${t}</p>`).join("");
}
function budget() {
  const { d } = view, e = problems(d).filter(([k]) => /^(population|share|growth|up\d)$/.test(k));
  if (e.length) { $("#bi").innerHTML = `<p class="err">${[...new Set(e.map((v) => v[1]))].join(" ")}</p>`; $("#bich").innerHTML = ""; return; }
  const r = impact(d.b, d.nw, d.old, d.s); view.bi = r;
  $("#bi").innerHTML = `<table><thead><tr><th class="l">Year</th><th>Eligible patients</th><th>On the new treatment</th><th>With it</th><th>Without it</th><th>Extra cost</th></tr></thead><tbody>${r.rows.map((x) => `<tr><td class="l">Year ${x.year}</td><td>${n0(x.pop)}</td><td>${pc(x.take)}</td><td>${money(x.withNew)}</td><td>${money(x.without)}</td><td style="color:${x.diff > 0 ? "var(--bad)" : "var(--good)"}">${money(x.diff)}</td></tr>`).join("")}<tr class="tot"><td class="l">Five years</td><td></td><td></td><td>${money(r.totalNew)}</td><td>${money(r.totalOld)}</td><td style="color:${r.diff > 0 ? "var(--bad)" : "var(--good)"}">${money(r.diff)}</td></tr></tbody></table>
  <p class="sm soft" style="margin-top:10px">Yearly cost per patient: ${money(r.perNew)} on the new treatment against ${money(r.perOld)} on current care, a difference of ${money(r.perNew - r.perOld)}.</p>`;
  const W = 760, H = 230, L = 64, R = 14, T = 16, B = 34, top = Math.max(...r.rows.map((x) => Math.max(x.withNew, x.without))) * 1.12 || 1, bw = (W - L - R) / r.rows.length;
  let g = ""; for (let i = 0; i <= 3; i++) { const v = top * i / 3; g += `<line x1="${L}" x2="${W - R}" y1="${T + (H - T - B) * (1 - v / top)}" y2="${T + (H - T - B) * (1 - v / top)}" stroke="var(--rule)"/><text x="${L - 6}" y="${T + (H - T - B) * (1 - v / top) + 4}" text-anchor="end">${short(v)}</text>`; }
  const y = (v) => T + (H - T - B) * (1 - v / top);
  r.rows.forEach((x, i) => { const x0 = L + i * bw, w = bw * 0.33;
    g += `<rect x="${x0 + bw * 0.12}" y="${y(x.without)}" width="${w}" height="${Math.max(0, H - B - y(x.without))}" fill="var(--old)" opacity=".8"/><rect x="${x0 + bw * 0.5}" y="${y(x.withNew)}" width="${w}" height="${Math.max(0, H - B - y(x.withNew))}" fill="var(--new)" opacity=".85"/><text x="${x0 + bw / 2}" y="${H - B + 17}" text-anchor="middle">Year ${x.year}</text>`; });
  $("#bich").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Yearly payer cost with and without the new treatment, five years, ${money(r.diff)} extra in total.">${g}</svg><div class="key"><span style="--c:var(--old);--o:.8">Without it</span><span style="--c:var(--new);--o:.85">With it</span></div>`;
}
function summary() {
  const { d, r, be, p, bi } = view;
  return ["Cost-effectiveness and budget impact (proof of concept, made-up inputs)",
    `New treatment: ${money(r.a.cost)}, ${n2(r.a.qaly)} QALYs. Current care: ${money(r.b.cost)}, ${n2(r.b.qaly)} QALYs.`,
    r.dominant ? "The new treatment is cheaper and better." : r.dominated ? "The new treatment is dearer and worse." : `Cost per extra QALY: ${money(r.icer)}.`,
    `At ${money(d.k)} per QALY: ${r.nmb(d.k) > 0 ? "worth it" : "not worth it"} (net benefit ${money(r.nmb(d.k))}).`,
    be !== null ? `Break-even drug cost: ${money(be)} a year.` : "",
    p ? `Uncertainty: ${pc(p.pGood)} of ${p.pts.length} runs say it is worth it.` : "",
    bi ? `Payer: ${money(bi.diff)} extra over five years for ${n0(bi.eligible)} eligible patients.` : "",
    `Horizon ${d.s.years} years, cycle ${d.s.cycle} years, discount ${pcx(d.s.dCost)} costs and ${pcx(d.s.dBen)} health.`].filter(Boolean).join("\n");
}
const M = $("#main"), soon = () => { clearTimeout(timer); timer = setTimeout(run, 260); };
M.addEventListener("input", (ev) => { const t = ev.target; if (t.dataset.u !== undefined) S.uptake[+t.dataset.u] = t.value; else if (t.dataset.g) S[t.dataset.g][t.dataset.k] = t.value; else if (t.dataset.k) S[t.dataset.k] = t.value; else return; if (t.dataset.k === "cur") return page(); soon(); });
M.addEventListener("change", (ev) => { if (ev.target.dataset.k === "cycle") soon(); });
M.addEventListener("click", async (ev) => { const b = ev.target.closest("[data-a]"); if (!b) return;
  if (b.dataset.a === "reset") { S = BASE(); page(); scrollTo(0, 0); }
  if (b.dataset.a === "copy") { let t = "Fix the numbers first."; if (view) try { await navigator.clipboard.writeText(summary()); t = "Copied."; } catch { t = "Your browser blocked copying."; } $("#said").textContent = t; } });
page();

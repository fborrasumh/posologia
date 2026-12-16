/* ══ PosologIA · núcleo farmacocinético. Lógica pura: sin interfaz, sin red, determinista por semilla. Se prueba en Node y se contrasta con R. ══
   Modelos lineales de 1 o 2 compartimentos, infusión IV o absorción de primer orden. Variabilidad interindividual log-normal en CL y V
   (independientes) y error residual combinado: de² = (prop·f)² + add². Unidades: mg, L y la unidad de tiempo del fármaco (h o día). */
function hashSem(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function azar(semilla) {   // mulberry32 + normal por Box-Muller
  let a = hashSem(semilla);
  const u = () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const n = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  return {u, n, ent: (a, b) => a + Math.floor(u() * (b - a + 1)), de: l => l[Math.floor(u() * l.length)]};
}
const cvAOmega2 = cv => Math.log(1 + cv * cv);          // cv en tanto por uno
const omega2ACv = w2 => Math.sqrt(Math.exp(w2) - 1);
const redondea = (x, c = 3) => x === 0 ? 0 : +x.toPrecision(c);

/* ── fármacos ficticios. Cada covariable: {k, tipo:'pot'|'fac', ref, exp|fac, en:'CL'|'V'} ── */
const FARMACOS = {
  elchecina: {id: 'elchecina', ut: 'h', via: 'inf', tinf: 1, comp: 2, tv: {CL: 4.6, V: 32, Q: 6.5, V2: 38}, cv: {CL: .35, V: .25}, prop: .12, add: .8,
    cov: [{k: 'CLCR', tipo: 'pot', ref: 90, exp: .75, en: 'CL'}, {k: 'PESO', tipo: 'pot', ref: 70, exp: 1, en: 'V'}],
    meta: {tipo: 'auc24', lo: 400, hi: 600}, dosis: [250, 500, 750, 1000, 1250, 1500, 1750, 2000], taus: [8, 12, 24], rse: {CL: 5, V: 8}, shr: {CL: 9, V: 24}, n: 118, muestras: 342, tdm: [{t: 'valle'}, {t: 'pico', tras: 2}, {t: 'medio', tras: 6}]},
  palmerina: {id: 'palmerina', ut: 'h', via: 'oral', comp: 1, ka: 1.1, tv: {CL: 2.9, V: 48}, cv: {CL: .4, V: .2}, prop: .15, add: .5,
    cov: [{k: 'PESO', tipo: 'pot', ref: 70, exp: .75, en: 'CL'}, {k: 'INDUCTOR', tipo: 'fac', fac: 1.55, en: 'CL'}, {k: 'PESO', tipo: 'pot', ref: 70, exp: 1, en: 'V'}],
    meta: {tipo: 'valle', lo: 10, hi: 20}, dosis: [200, 300, 400, 500, 600, 700, 800, 1000, 1200], taus: [8, 12, 24], rse: {CL: 6, V: 9}, shr: {CL: 12, V: 38}, n: 86, muestras: 201, tdm: [{t: 'valle'}, {t: 'pico', tras: 2}, {t: 'medio', tras: 5}]},
  tabarcimab: {id: 'tabarcimab', ut: 'd', via: 'inf', tinf: .08, comp: 2, tv: {CL: .32, V: 3.3, Q: .4, V2: 2.6}, cv: {CL: .38, V: .18}, prop: .2, add: .3,
    cov: [{k: 'PESO', tipo: 'pot', ref: 70, exp: .75, en: 'CL'}, {k: 'ALB', tipo: 'pot', ref: 40, exp: -1.1, en: 'CL'}, {k: 'ADA', tipo: 'fac', fac: 1.7, en: 'CL'}, {k: 'PESO', tipo: 'pot', ref: 70, exp: .6, en: 'V'}],
    meta: {tipo: 'valle', lo: 5, hi: 10}, dosis: [100, 200, 300, 400, 500, 600, 800, 1000], taus: [14, 28, 42, 56], rse: {CL: 7, V: 4}, shr: {CL: 11, V: 19}, n: 164, muestras: 731, tdm: [{t: 'valle'}, {t: 'pico', tras: 1}, {t: 'medio', tras: 10}]}
};
/* parámetros típicos de un paciente según sus covariables */
function factorCov(c, pac) { const x = pac[c.k]; return c.tipo === 'pot' ? Math.pow(x / c.ref, c.exp) : (x ? c.fac : 1); }
function tipicos(f, pac) {
  const p = {...f.tv}; f.cov.forEach(c => { p[c.en] *= factorCov(c, pac); }); if (f.ka) p.ka = f.ka; return p;
}
const individuales = (f, pac, eta) => { const p = tipicos(f, pac); p.CL *= Math.exp(eta[0]); p.V *= Math.exp(eta[1]); return p; };

/* ── solución analítica: suma de exponenciales de la respuesta a un bolo unitario en el compartimento central ── */
function expos(p, comp) {
  const k10 = p.CL / p.V; if (comp === 1 || !p.Q) return [{a: 1 / p.V, l: k10}];
  const k12 = p.Q / p.V, k21 = p.Q / p.V2, s = k10 + k12 + k21, d = Math.sqrt(s * s - 4 * k10 * k21), al = (s + d) / 2, be = (s - d) / 2;
  return [{a: (al - k21) / (al - be) / p.V, l: al}, {a: (k21 - be) / (al - be) / p.V, l: be}];
}
function cDosis(f, p, ex, t) {   // concentración por mg a tiempo t de UNA dosis
  if (t < 0) return 0; let c = 0;
  if (f.via === 'inf') { const T = f.tinf; for (const e of ex) c += e.a / (T * e.l) * (t <= T ? 1 - Math.exp(-e.l * t) : (1 - Math.exp(-e.l * T)) * Math.exp(-e.l * (t - T))); return c; }
  for (const e of ex) { const ka = Math.abs(p.ka - e.l) < 1e-6 ? e.l * 1.00001 : p.ka; c += e.a * ka / (ka - e.l) * (Math.exp(-e.l * t) - Math.exp(-ka * t)); } return c;
}
/* pauta: lista de dosis [{t, d}]; superposición (válida porque el modelo es lineal) */
const pautaFija = (d, tau, n, t0 = 0) => Array.from({length: n}, (_, i) => ({t: t0 + i * tau, d}));
function conc(f, p, dosis, t) { const ex = expos(p, f.comp); let c = 0; for (const q of dosis) if (q.t <= t) c += q.d * cDosis(f, p, ex, t - q.t); return c; }
/* estado estacionario: serie geométrica cerrada, sin simular cientos de dosis */
function cEE(f, p, d, tau, t) {   // t dentro del intervalo [0, tau]
  let c = 0;
  for (const e of expos(p, f.comp)) {
    const R = 1 / (1 - Math.exp(-e.l * tau));
    if (f.via === 'inf') { const T = f.tinf, b = e.a / (T * e.l), cola = b * (1 - Math.exp(-e.l * T)) * Math.exp(-e.l * (t - T)); c += t <= T ? b * (1 - Math.exp(-e.l * t)) + cola * Math.exp(-e.l * tau) * R : cola * R; }
    else { const ka = Math.abs(p.ka - e.l) < 1e-6 ? e.l * 1.00001 : p.ka; c += e.a * ka / (ka - e.l) * (Math.exp(-e.l * t) * R - Math.exp(-ka * t) / (1 - Math.exp(-ka * tau))); }
  }
  return d * c;
}
const auc24 = (p, d, tau) => d / p.CL * 24 / tau;
const metrica = (f, p, d, tau) => f.meta.tipo === 'auc24' ? auc24(p, d, tau) : cEE(f, p, d, tau, tau);
const enMeta = (f, x) => x >= f.meta.lo && x <= f.meta.hi;
const semivida = (f, p) => Math.LN2 / Math.min(...expos(p, f.comp).map(e => e.l));

/* ── paciente virtual ── */
function nuevoCaso(semilla, idF) {
  const r = azar(semilla + '|caso'); const f = FARMACOS[idF] || FARMACOS[r.de(Object.keys(FARMACOS))];
  const pac = {SEXO: r.de(['M', 'F']), EDAD: r.ent(24, 84), PESO: r.ent(48, 104)};
  if (f.cov.some(c => c.k === 'CLCR')) pac.CLCR = r.ent(5, 26) * 5;
  if (f.cov.some(c => c.k === 'INDUCTOR')) pac.INDUCTOR = r.u() < .5 ? 1 : 0;
  if (f.cov.some(c => c.k === 'ALB')) { pac.ALB = r.ent(26, 46); pac.ADA = r.u() < .35 ? 1 : 0; }
  // η fuera de ±0,35 desviaciones para que el caso merezca un ajuste, y dentro de ±2 para que sea verosímil
  const eta = ['CL', 'V'].map((k, i) => { const w = Math.sqrt(cvAOmega2(f.cv[k])); let z; do z = r.n(); while (Math.abs(z) > 2 || (i === 0 && Math.abs(z) < .35)); return z * w; });
  return {semilla: String(semilla), f: f.id, pac, eta};
}
const farm = c => FARMACOS[c.f];
/* dosis en rejilla que deja la métrica más cerca del centro de la diana */
function mejorPauta(f, p) {
  const cen = Math.sqrt(f.meta.lo * f.meta.hi); let m = null;
  for (const tau of f.taus) for (const d of f.dosis) { const x = metrica(f, p, d, tau), e = Math.abs(Math.log(x / cen)); if (!m || e < m.e - 1e-9) m = {d, tau, x, e}; }
  return m;
}
/* niveles medidos tras la 4.ª dosis; el error residual depende solo de la semilla y del tipo de muestra */
const N_DOSIS_TDM = 4;
function tiempoMuestra(f, tau, m) { const t0 = (N_DOSIS_TDM - 1) * tau; return m.t === 'valle' ? t0 + tau : t0 + Math.min(m.tras, tau * .9); }
function mideNiveles(caso, d, tau, cuales) {
  const f = farm(caso), p = individuales(f, caso.pac, caso.eta), ds = pautaFija(d, tau, N_DOSIS_TDM);
  return f.tdm.filter(m => cuales.includes(m.t)).map(m => {
    const t = tiempoMuestra(f, tau, m), c = conc(f, p, ds, t - 1e-9), r = azar(caso.semilla + '|nivel|' + m.t); let z; do z = r.n(); while (Math.abs(z) > 2);
    return {tipo: m.t, t, y: Math.max(.1, redondea(c + z * Math.sqrt((f.prop * c) ** 2 + f.add ** 2), 3))};
  }).sort((a, b) => a.t - b.t);
}

/* ── ajuste bayesiano (MAP): minimiza Σ[(y−f)²/s² + ln s²] + Σ η²/ω² ──
   o.sigma = k simula un método k veces más impreciso dividiendo por k² la información de los niveles. No se multiplica s por k dentro de la fórmula:
   con error proporcional, el término ln s² no se anula y el límite no sería la población. */
function ofv(f, pac, dosis, obs, eta, o = {}) {
  const k = o.sigma || 1, w = ['CL', 'V'].map(x => cvAOmega2(f.cv[x]) * (o.omega || 1)), p = individuales(f, pac, eta); let datos = 0;
  for (const q of obs) { const c = conc(f, p, dosis, q.t - 1e-9), s2 = (f.prop * c) ** 2 + f.add ** 2; datos += ((q.y - c) ** 2 / s2 + Math.log(s2)) / (k * k); }
  const prior = eta[0] ** 2 / w[0] + eta[1] ** 2 / w[1]; return {total: datos + prior, datos, prior};
}
function nelderMead(fn, x0, paso = .2, it = 400) {
  const n = x0.length; let S = [x0, ...x0.map((_, i) => x0.map((v, j) => j === i ? v + paso : v))].map(x => ({x, y: fn(x)}));
  for (let k = 0; k < it; k++) {
    S.sort((a, b) => a.y - b.y); if (Math.abs(S[n].y - S[0].y) < 1e-12 && Math.max(...S[0].x.map((v, i) => Math.abs(v - S[n].x[i]))) < 1e-7) break;
    const c = x0.map((_, j) => S.slice(0, n).reduce((a, s) => a + s.x[j], 0) / n), mk = a => { const x = c.map((v, j) => v + a * (S[n].x[j] - v)); return {x, y: fn(x)}; };
    const r = mk(-1);
    if (r.y < S[0].y) { const e = mk(-2); S[n] = e.y < r.y ? e : r; } else if (r.y < S[n - 1].y) S[n] = r;
    else { const q = r.y < S[n].y ? mk(-.5) : mk(.5); if (q.y < Math.min(r.y, S[n].y)) S[n] = q; else S = S.map((s, i) => { if (!i) return s; const x = s.x.map((v, j) => S[0].x[j] + .5 * (v - S[0].x[j])); return {x, y: fn(x)}; }); }
  }
  return S.sort((a, b) => a.y - b.y)[0];
}
function ajusteMAP(f, pac, dosis, obs, o) {
  const fn = e => ofv(f, pac, dosis, obs, e, o).total, m = nelderMead(fn, [0, 0]), h = 1e-3, [a, b] = m.x, g = (i, j) => fn([a + i * h, b + j * h]);
  // incertidumbre a posteriori: inversa de la mitad de la hessiana de −2·log
  const A = (g(1, 0) - 2 * m.y + g(-1, 0)) / h / h / 2, B = (g(0, 1) - 2 * m.y + g(0, -1)) / h / h / 2, C = (g(1, 1) - g(1, -1) - g(-1, 1) + g(-1, -1)) / 4 / h / h / 2, det = A * B - C * C;
  const et = [Math.sqrt(B / det), Math.sqrt(A / det)];
  return {eta: m.x, ofv: m.y, p: individuales(f, pac, m.x), et};
}

/* ── simulación de Monte Carlo ── */
function simulaPob(f, pac, d, tau, n, semilla, o = {}) {
  const r = azar(semilla + '|mc'), w = ['CL', 'V'].map(x => Math.sqrt(cvAOmega2(f.cv[x]))), nt = o.nt || 41, ts = Array.from({length: nt}, (_, i) => i * tau / (nt - 1)), curvas = ts.map(() => []), met = [];
  for (let i = 0; i < n; i++) { const p = individuales(f, pac, [r.n() * w[0], r.n() * w[1]]); met.push(metrica(f, p, d, tau)); if (!o.soloMet) ts.forEach((t, j) => curvas[j].push(cEE(f, p, d, tau, t))); }
  const en = met.filter(x => enMeta(f, x)).length / n, bajo = met.filter(x => x < f.meta.lo).length / n;
  return {ts, banda: o.soloMet ? null : curvas.map(c => [cuantil(c, .05), cuantil(c, .5), cuantil(c, .95)]), pta: en, bajo, alto: 1 - en - bajo, met};
}
function cuantil(a, q) { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l); }

/* ── unidad 5a: transcripción. Un compañero ha implementado el modelo con un error; hay que reconocerlo por el perfil ── */
const ERRORES_T = ['ninguno', 'sincov', 'unidades', 'invertida', 'estructura'];
/* sincov: covariable principal del CL omitida · unidades: CL mal convertido (×0,06 si va en h; ÷24 si va en días) · invertida: exponente con el signo cambiado
   estructura: compartimento periférico omitido (2 comp.) o ka con un error de coma decimal (oral) */
function pacTrans(f) { const p = {SEXO: 'F', EDAD: 60, PESO: 50}; if (f.cov.some(c => c.k === 'CLCR')) p.CLCR = 35; if (f.cov.some(c => c.k === 'INDUCTOR')) p.INDUCTOR = 0; if (f.cov.some(c => c.k === 'ALB')) { p.ALB = 28; p.ADA = 0; } return p; }
function pImplementado(f, pac, err) {
  const c0 = f.cov.find(c => c.en === 'CL' && c.tipo === 'pot' && c.k !== 'PESO') || f.cov.find(c => c.en === 'CL' && c.tipo === 'pot'), p = tipicos(f, pac), x = factorCov(c0, pac);
  if (err === 'sincov') p.CL /= x; if (err === 'invertida') p.CL /= x * x; if (err === 'unidades') p.CL *= f.ut === 'h' ? .06 : 1 / 24;
  if (err === 'estructura') { if (f.comp === 2) p.Q = 0; else p.ka = f.ka / 10; } return p;
}
/* ── unidad 5b: capacidad predictiva en una cohorte externa ── */
const ESC_V = ['valido', 'sesgado', 'disperso'];
/* se repite el sorteo hasta que la muestra refleje con claridad su escenario: con 40 pacientes, el azar puede disfrazar un modelo válido de sesgado */
function cohorte(f, semilla, esc) {
  for (let k = 0; ; k++) { const c = cohorte1(f, semilla + '.' + k, esc), e = errorPred(c.filas), v = vpc(f, semilla, c, 200), m = Math.abs(e.mdpe); if (k > 60 || (esc === 'valido' ? m < 10 && e.ic[0] < 0 && e.ic[1] > 0 && v.fuera <= .15 && v.fuera >= .05 && Math.abs(v.sobreMediana - .5) < .12 : esc === 'sesgado' ? m > 22 && e.ic[0] * e.ic[1] > 0 && Math.abs(v.sobreMediana - .5) > .18 : m < 16 && e.ic[0] < 0 && e.ic[1] > 0 && v.fuera >= .28 && Math.abs(v.sobreMediana - .5) < .12)) return {...c, k}; }
}
function cohorte1(f, semilla, esc, n = 40) {
  const r = azar(semilla + '|coh|' + esc), filas = [], kCL = esc === 'sesgado' ? (r.u() < .5 ? 1.45 : .68) : 1, kw = esc === 'disperso' ? 2.1 : 1, w = ['CL', 'V'].map(x => Math.sqrt(cvAOmega2(f.cv[x])));
  const tau = f.taus[1], d = mejorPauta(f, tipicos(f, pacMedio(f))).d;
  for (let i = 0; i < n; i++) {
    const pac = pacMedio(f); pac.PESO = r.ent(50, 100); if ('CLCR' in pac) pac.CLCR = r.ent(40, 130); if ('ALB' in pac) pac.ALB = r.ent(32, 46);
    const p = individuales(f, pac, [r.n() * w[0] * kw, r.n() * w[1] * kw]); p.CL *= kCL;
    const t = tau * (.15 + .85 * r.u()), y0 = cEE(f, p, d, tau, t), y = Math.max(.05, y0 + r.n() * Math.sqrt((f.prop * y0) ** 2 + f.add ** 2)), pr = cEE(f, tipicos(f, pac), d, tau, t);
    filas.push({i: i + 1, t: redondea(t, 3), y: redondea(y, 3), pred: redondea(pr, 3)});
  }
  return {filas, d, tau};
}
const pacMedio = f => ({SEXO: 'M', EDAD: 55, PESO: 70, ...(f.cov.some(c => c.k === 'CLCR') ? {CLCR: 90} : {}), ...(f.cov.some(c => c.k === 'INDUCTOR') ? {INDUCTOR: 0} : {}), ...(f.cov.some(c => c.k === 'ALB') ? {ALB: 40, ADA: 0} : {})});
/* error relativo (pred−obs)/obs en %. Sesgo = mediana (MDPE); imprecisión = mediana del valor absoluto (MDAPE). Se usan medianas porque dividir por
   observaciones bajas dispara la media. IC95 % de la mediana por estadísticos de orden (n = 40: puestos 14 y 27). */
function errorPred(filas) { const e = filas.map(q => (q.pred - q.y) / q.y * 100).sort((a, b) => a - b), n = e.length, j = Math.max(0, Math.floor(n / 2 - .98 * Math.sqrt(n))); return {mdpe: cuantil(e, .5), mdape: cuantil(e.map(Math.abs), .5), f30: e.filter(x => Math.abs(x) <= 30).length / n, ic: [e[j], e[n - 1 - j]], n}; }
/* banda p5-p50-p95 simulada con el modelo publicado en la misma población (VPC) y % de observaciones fuera */
function vpc(f, semilla, coh, n = 400) {
  const r = azar(semilla + '|vpc'), w = ['CL', 'V'].map(x => Math.sqrt(cvAOmega2(f.cv[x]))), ts = Array.from({length: 25}, (_, i) => coh.tau * (.1 + .9 * i / 24)), c = ts.map(() => []);
  for (let i = 0; i < n; i++) { const pac = pacMedio(f); pac.PESO = r.ent(50, 100); if ('CLCR' in pac) pac.CLCR = r.ent(40, 130); if ('ALB' in pac) pac.ALB = r.ent(32, 46); const p = individuales(f, pac, [r.n() * w[0], r.n() * w[1]]); ts.forEach((t, j) => { const y = cEE(f, p, coh.d, coh.tau, t); c[j].push(Math.max(.05, y + r.n() * Math.sqrt((f.prop * y) ** 2 + f.add ** 2))); }); }
  const banda = c.map(x => [cuantil(x, .05), cuantil(x, .5), cuantil(x, .95)]);
  const lim = (t, k) => { let j = ts.findIndex(x => x >= t); if (j <= 0) return banda[Math.max(0, j)][k]; const u = (t - ts[j - 1]) / (ts[j] - ts[j - 1]); return banda[j - 1][k] * (1 - u) + banda[j][k] * u; };
  let sub = 0, sob = 0, med = 0; coh.filas.forEach(q => { if (q.y < lim(q.t, 0)) sub++; if (q.y > lim(q.t, 2)) sob++; if (q.y > lim(q.t, 1)) med++; });
  const N = coh.filas.length; return {ts, banda, bajo: sub / N, alto: sob / N, fuera: (sub + sob) / N, sobreMediana: med / N};
}

/* ── unidad 6: PKPD. Bolo IV de 1 compartimento + cuatro modelos de efecto ── */
const MOD_PD = ['emax', 'sigm', 'ce', 'indir'];
function pkpd(tipo, q, T = 24, dt = .02) {   // q: {dosis, V, k, E0, Emax, EC50, gam, ke0, kout}
  const E = c => { const g = tipo === 'sigm' ? q.gam : 1, cg = Math.pow(Math.max(c, 0), g); return cg / (Math.pow(q.EC50, g) + cg); }, o = {t: [], c: [], e: []}; let ce = 0, R = q.E0; const C = t => q.dosis / q.V * Math.exp(-q.k * t), kin = q.E0 * q.kout, paso = Math.round(.2 / dt);
  for (let i = 0; i * dt <= T + 1e-9; i++) {
    const t = i * dt, c = C(t);
    if (tipo === 'ce') ce = Math.abs(q.ke0 - q.k) < 1e-6 ? q.ke0 * q.dosis / q.V * t * Math.exp(-q.k * t) : q.dosis / q.V * q.ke0 / (q.ke0 - q.k) * (Math.exp(-q.k * t) - Math.exp(-q.ke0 * t));
    if (i % paso === 0) { o.t.push(+t.toFixed(3)); o.c.push(c); o.e.push(tipo === 'indir' ? R : q.E0 + q.Emax * E(tipo === 'ce' ? ce : c)); }
    if (tipo === 'indir') { const d = (t, R) => kin * (1 + q.Emax / q.E0 * E(C(t))) - q.kout * R, k1 = d(t, R), k2 = d(t + dt / 2, R + dt / 2 * k1), k3 = d(t + dt / 2, R + dt / 2 * k2), k4 = d(t + dt, R + dt * k3); R += dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4); }
  }
  return o;
}

/* ── modelo de dominio por unidad: media móvil exponencial de aciertos con olvido. Mismos eventos → mismo dominio ── */
const DIA = 864e5;
function dominio(ev, ahora) {
  const o = {}; for (const e of ev) { const u = o[e.u] || (o[e.u] = {p: .3, n: 0, t: 0}); u.p += (e.n === undefined || u.n > 2 ? .25 : .35) * ((e.ok ? 1 : 0) - u.p); u.n++; u.t = e.t; }
  for (const k in o) { const u = o[k], dias = Math.max(0, (ahora - u.t) / DIA), S = 4 + 3 * u.n; u.act = .3 + (u.p - .3) * Math.exp(-dias / S); } return o;
}
/* Leitner: el intervalo crece con cada acierto y vuelve a empezar con un fallo */
const INTERV = [0, 1, 3, 7, 16, 35];
function repasa(st, ok, ahora) { const b = ok ? Math.min(5, ((st && st.b) || 0) + 1) : 0; return {b, prox: ahora + (ok ? INTERV[b] * DIA : 6e5), n: ((st && st.n) || 0) + 1}; }
/* elige el siguiente ejercicio y dice por qué. pool: [{id,u}] */
function elige(pool, est, ev, ahora) {
  const dom = dominio(ev, ahora), ult = ev.slice(-1)[0], reciente = new Set(ev.slice(-5).map(e => e.id));
  const venc = pool.filter(x => est[x.id] && est[x.id].prox <= ahora && !reciente.has(x.id)).sort((a, b) => est[a.id].prox - est[b.id].prox);
  if (venc.length) { const x = venc.find(v => !ult || v.u !== ult.u) || venc[0]; return {x, por: 'repaso', u: x.u}; }
  const us = [...new Set(pool.map(x => x.u))].map(u => ({u, d: dom[u] ? dom[u].act : 0, n: dom[u] ? dom[u].n : 0})).sort((a, b) => a.d - b.d || a.n - b.n || a.u - b.u);
  if (ev.length % 4 === 3) { const m = [...us].sort((a, b) => a.n - b.n || a.d - b.d).find(x => !ult || x.u !== ult.u); if (m) us.splice(0, 0, ...us.splice(us.indexOf(m), 1)); }   // una de cada cuatro, la unidad menos practicada: ninguna queda olvidada
  const peor = Math.min(...us.map(x => x.d));
  const orden = us.length > 1 && ult && us[0].u === ult.u ? [us[1], us[0], ...us.slice(2)] : us;
  for (const c of orden) { const l = pool.filter(x => x.u === c.u && !reciente.has(x.id)); if (!l.length) continue; l.sort((a, b) => ((est[a.id] || {n: 0}).n - (est[b.id] || {n: 0}).n) || hashSem(a.id + ev.length) - hashSem(b.id + ev.length)); return {x: l[0], por: !c.n ? 'nueva' : c.d === peor ? 'flojo' : 'intercala', u: c.u}; }
  return {x: pool[0], por: 'flojo', u: pool[0].u};
}
/* número escrito por una persona: coma o punto decimal */
function numero(s) { s = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.'); return /^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s) ? parseFloat(s) : NaN; }
/* «1.250» o «1,250» como mil doscientos cincuenta, solo si el resultado esperado es de ese tamaño */
const leeNum = (s, v) => numero(s) * (Math.abs(v) >= 1000 && /^[1-9]\d{0,2}[.,]\d{3}$/.test(String(s).trim()) ? 1000 : 1);
const cerca = (a, b, tol = .03) => Math.abs(a - b) <= Math.max(Math.abs(b) * tol, 1e-9);
/* filtro del tutor: elimina frases con una cifra que coincide con un resultado y no está en el enunciado */
function sinFugas(texto, secretos, enunciado) {
  const vis = (String(enunciado).match(/\d+(?:[.,]\d+)?/g) || []).map(x => parseFloat(x.replace(',', '.'))); let q = 0;
  const partes = String(texto).split(/(?<=[.!?:;])\s+|\n/).filter(s => { const m = (s.match(/\d+(?:[.,]\d+)?/g) || []).map(x => parseFloat(x.replace(',', '.'))); const mal = m.some(x => x && !vis.includes(x) && secretos.some(y => y && Math.abs(x - y) <= Math.abs(y) * .015)); if (mal) q++; return !mal; });
  return {texto: partes.join(' ').trim(), quitadas: q};
}

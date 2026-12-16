/* Lógica pura en Node:  node tests/nucleo_test.js */
const fs = require('fs'), vm = require('vm'), path = require('path'), src = path.join(__dirname, '..', 'src');
globalThis.LANG = 'es'; globalThis.locale = () => 'es-ES'; globalThis.window = {addEventListener() {}};
const ui2 = fs.readFileSync(src + '/ui2.js', 'utf8'), gen = ui2.slice(ui2.indexOf('const GEN = {'), ui2.indexOf('const itemDe ='));
const num = "const num=(x,c=3)=>String(+Number(x).toPrecision(c));";
vm.runInThisContext(['nucleo', 'curriculum'].map(f => fs.readFileSync(`${src}/${f}.js`, 'utf8')).join('\n') + num + gen + ';Object.assign(globalThis,{FARMACOS,BANCO,UNIDADES,GEN,metrica,enMeta,individuales,pautaFija,auc24,cerca,ERRORES_T,ESC_V,cvAOmega2,DIA,MOD_PD})');
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal++; console.log(c ? '✓' : '✕', n, x); };
for (const f of Object.values(FARMACOS)) {
  const p = tipicos(f, nuevoCaso('z', f.id).pac), tau = f.taus[1], n = 4000; let a = 0, w = 0;
  for (let i = 0; i < n; i++) a += (cEE(f, p, 100, tau, i * tau / n) + cEE(f, p, 100, tau, (i + 1) * tau / n)) / 2 * tau / n;
  ok(`${f.id}: AUC por trapecios = dosis/CL`, Math.abs(a * p.CL / 100 - 1) < 1e-4);
  for (const u of [.02, .4, 1]) w = Math.max(w, Math.abs(conc(f, p, pautaFija(100, tau, 400), (399 + u) * tau - 1e-9) / cEE(f, p, 100, tau, u * tau) - 1)); ok(`${f.id}: estado estacionario = superposición de 400 dosis`, w < 1e-6);
  let e0 = 0, e1 = 0, h0 = 0, h1 = 0, N = 300; for (let i = 0; i < N; i++) { const c = nuevoCaso('t' + i, f.id), tp = tipicos(f, c.pac), v = individuales(f, c.pac, c.eta), m = mejorPauta(f, tp), b = ajusteMAP(f, c.pac, pautaFija(m.d, m.tau, 4), mideNiveles(c, m.d, m.tau, ['valle', 'pico'])), q = mejorPauta(f, b.p); e0 += Math.abs(tp.CL / v.CL - 1) / N; e1 += Math.abs(b.p.CL / v.CL - 1) / N; h0 += enMeta(f, metrica(f, v, m.d, m.tau)) / N; h1 += enMeta(f, metrica(f, v, q.d, q.tau)) / N; }
  ok(`${f.id}: el MAP reduce el error del CL a menos de la mitad`, e1 < e0 / 2, `${e0.toFixed(2)} → ${e1.toFixed(2)} · en diana ${h0.toFixed(2)} → ${h1.toFixed(2)}`);
  const c = nuevoCaso('s', f.id), m = mejorPauta(f, tipicos(f, c.pac)), ds = pautaFija(m.d, m.tau, 4), ob = mideNiveles(c, m.d, m.tau, ['valle']), g = k => Math.abs(ajusteMAP(f, c.pac, ds, ob, {sigma: k}).eta[0]); const pr = k => { const e = ajusteMAP(f, c.pac, ds, ob, {sigma: k}).eta; return ofv(f, c.pac, ds, [], e).prior; }; ok(`${f.id}: más error residual acerca a la población`, pr(4) < pr(1) && pr(1) < pr(.5) && pr(60) < 1e-3 && Math.abs(ajusteMAP(f, c.pac, ds, []).eta[0]) < 1e-4);
  const pt = pacTrans(f), cu = e => [.05, .3, 1].map(u => conc(f, pImplementado(f, pt, e), [{t: 0, d: 500}], u * f.taus[2])); let mn = 9; ERRORES_T.forEach((a, i) => ERRORES_T.slice(i + 1).forEach(b => { const A = cu(a), B = cu(b); mn = Math.min(mn, Math.max(...A.map((x, j) => Math.abs(Math.log(x / B[j]))))); })); ok(`${f.id}: los cinco códigos de transcripción se distinguen`, mn > .2, mn.toFixed(2));
  const k = ESC_V.map(e => { let b = 0; for (let i = 0; i < 25; i++) if (cohorte(f, 'q' + i, e).k > 60) b++; return b; }); ok(`${f.id}: las cohortes reflejan su escenario`, k.every(x => !x), k.join());
}
ok('determinista por código', JSON.stringify(nuevoCaso('AULA', 'palmerina')) === JSON.stringify(nuevoCaso('AULA', 'palmerina')));
const q = {dosis: 100, V: 20, k: .25, E0: 10, Emax: 90, EC50: 1.5, gam: 1, ke0: .35, kout: .3}, tm = (m, x) => { const o = pkpd(m, {...q, dosis: 100 * x}); return o.t[o.e.indexOf(Math.max(...o.e))]; };
ok('compartimento de efecto: el pico no cambia con la dosis', tm('ce', 1) === tm('ce', 4)); ok('respuesta indirecta: el pico se retrasa con la dosis', tm('indir', 4) > tm('indir', 1) + .5, `${tm('indir', 1)} → ${tm('indir', 4)} h`);
ok('respuesta indirecta: sin fármaco se queda en la basal', Math.abs(pkpd('indir', {...q, dosis: 0}).e.at(-1) - 10) < 1e-9);
ok('banco: 7 por unidad, 2 A y 2 B, 4 opciones distintas en cada idioma', UNIDADES.every(u => { const l = BANCO.filter(x => x.u === u.u); return l.length === 7 && l.filter(x => x.f === 'A').length === 2 && l.filter(x => x.f === 'B').length === 2; }) && BANCO.every(x => [0, 1, 2].every(i => x.o.length === 4 && new Set(x.o.map(o => o[i])).size === 4 && x.q[i] && x.x[i])));
let col = 0, tot = 0; for (const id of Object.keys(GEN)) for (let i = 0; i < 300; i++) { const r = problema(id, id + i); tot++; if (!isFinite(r.v) || !aciertaG(r, String(r.v)) || r.mal.some(m => isFinite(m[0]) && aciertaG(r, String(m[0])))) col++; } ok('generadores: ningún error típico se da por bueno', !col, `${col}/${tot}`);
ok('«1.250» se lee como 1250 solo si procede', leeNum('1.250', 1250) === 1250 && leeNum('1.250', 1.25) === 1.25);
const t0 = 1e12, ev = [{id: '1e', u: 1, ok: true, t: t0}, {id: '2e', u: 2, ok: false, t: t0}]; ok('dominio: mismos eventos, mismo resultado, y baja con el tiempo', dominio(ev, t0)[1].act === dominio(ev, t0)[1].act && dominio(ev, t0 + 20 * DIA)[1].act < dominio(ev, t0)[1].act);
const pool = BANCO.filter(x => x.f === 'P'); ok('ruta: determinista, y un ejercicio vencido va primero', elige(pool, {}, ev, t0).x.id === elige(pool, {}, ev, t0).x.id && elige(pool, {'4e': {prox: t0 - 1, n: 1}}, ev, t0).x.id === '4e');
const s = sinFugas('El CL es 3,42 L/h. ¿Qué indica el nivel de 12,5?', [3.42], 'nivel 12.5'); ok('filtro del tutor', s.quitadas === 1 && s.texto.includes('12,5') && !s.texto.includes('3,42'));
ok('números con coma y punto', numero('2,5') === 2.5 && numero(' 1.200 ') === 1.2 && isNaN(numero('abc')));
process.exit(mal ? 1 : 0);

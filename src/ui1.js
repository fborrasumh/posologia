/* ══ PosologIA · interfaz (1/2): estado, caso clínico y laboratorio ══ */
const STEPS = ['Inicio', 'Leer el modelo', 'Simular', 'Ajuste bayesiano', 'Decidir la dosis', 'Validar', 'PKPD', 'Práctica tipo test', 'Progreso'];
const HUBS = ['Tutor IA', 'Fórmulas y fundamentos', 'Profesorado'];
const NAV = [['Empezar', 'Todo el laboratorio funciona sin clave de IA.'], ['Siguiente: simular', 'Transcribe el modelo antes de usarlo.'], ['Siguiente: ajuste bayesiano', 'Predice antes de pulsar «Simular».'], ['Siguiente: decidir la dosis', 'Busca tú el mejor ajuste antes de pedir el MAP.'], ['Siguiente: validar', 'Decide y descubre qué le pasa al paciente virtual.'], ['Siguiente: PKPD', 'Primero la transcripción; después, la capacidad predictiva.'], ['Siguiente: práctica', 'Compara una dosis con otra cuatro veces mayor.'], ['Siguiente: progreso', 'Como el examen: preguntas tipo test.'], ['Volver al inicio', 'Tu progreso se guarda solo en este navegador.']];
const RENDER = {0: pintaInicio, 1: pintaModelo, 2: pintaSim, 3: pintaBayes, 4: pintaDosis, 5: pintaValida, 6: pintaPD, 7: pintaPractica, 8: pintaProgreso, 9: pintaTutor, 10: pintaFormulas, 11: pintaProfe};
const GLOS = [
  ['¿Qué hace?', 'Es un laboratorio de pacientes virtuales. Lees la ficha de un modelo poblacional, lo transcribes, simulas pautas, ajustas por Bayes con los niveles del paciente, decides la dosis y ves qué le ocurre de verdad.'],
  ['Uso docente, no clínico', 'Los fármacos, los modelos y los pacientes son ficticios. No uses la app para dosificar a personas.'],
  ['¿Quién calcula?', 'Todos los resultados los calcula el código de la app, no la IA. El ajuste bayesiano se ha contrastado con un cálculo independiente en R.'],
  ['¿Para qué sirve la IA?', 'Solo para el Tutor y para «Enseña a la IA». No recibe la solución de tu caso, y el código elimina las frases que contengan un resultado.'],
  ['Mismo código, mismo paciente', 'Cada caso tiene un código. Quien escriba el mismo código y elija el mismo fármaco verá el mismo paciente: sirve para trabajar en clase.'],
  ['Banco de preguntas', 'Las preguntas tipo test son una propuesta pendiente de revisión por el profesorado de la asignatura. No son preguntas de examen.'],
  ['Privacidad', 'Tu progreso y tu clave se guardan solo en este navegador. Al proveedor de IA solo sale lo que escribes en el Tutor y los datos visibles del caso, con los datos personales enmascarados.']
];
const vacio = () => ({caso: null, lec: {}, lecOk: {}, reg: null, pred: 50, sim: null, vioPTA: false, reg1: null, muestras: ['valle'], niv: null, man: [0, 0], map: null, qsig: null, ks: 1, kw: 1, reg2: null, css: '', cssOk: null, fin: null, esEjemplo: false});
let S = {...vacio(), prev: null, hist: [], ev: [], est: {}, pre: null, post: null, pr: null, val: null, pd: {m: 'emax', f1: 1, f2: 1, f3: 1, q: {}}, ret: null, tut: {modo: 'soc', tema: 'caso', chat: [], err: 0, exp: '', ev: null}, rev: {}, alias: ''};
let ENVIO_OK = false;
const L = a => a[{es: 0, en: 1, pt: 2}[LANG] ?? 0];
const ahora = () => Date.now();
/* sustituye el contenido conservando el foco del teclado */
function pon(id, h) { const a = document.activeElement, f = a && a.id; $(id).innerHTML = h; if (f && document.activeElement !== a && $(f)) $(f).focus({preventScroll: true}); }
function registra(id, u, ok, x = {}) { S.ev.push({id, u, ok: !!ok, t: ahora(), ...x}); if (S.ev.length > 4000) S.ev.splice(0, 500); guarda(); }
/* en el laboratorio solo cuenta el primer intento de cada tarea en cada caso */
function registraUna(clave, u, ok) { const k = clave + '|' + S.caso.f + '|' + S.caso.semilla; if (S.esEjemplo || S.ev.some(e => e.k === k)) return; registra(clave, u, ok, {k}); }

/* ── nombres y unidades ── */
const DES = {elchecina: ['Elchecina', 'Antibiótico intravenoso (infusión de 1 h). Dos compartimentos.'], palmerina: ['Palmerina', 'Antiepiléptico oral. Un compartimento con absorción de primer orden; CL y V son aparentes (CL/F y V/F).'], tabarcimab: ['Tabarcimab', 'Anticuerpo monoclonal intravenoso. Dos compartimentos; el tiempo va en días.']};
const COVN = {CLCR: ['Aclaramiento de creatinina', 'mL/min'], PESO: ['Peso', 'kg'], INDUCTOR: ['Inductor enzimático', ''], ALB: ['Albúmina', 'g/L'], ADA: ['Anticuerpos antifármaco', ''], EDAD: ['Edad', ''], SEXO: ['Sexo', '']};
const ut = f => f.ut === 'h' ? 'h' : t('día'), uts = f => f.ut === 'h' ? 'h' : t('días');
const nMet = f => f.meta.tipo === 'auc24' ? 'AUC₂₄' : t('Concentración valle'), uMet = f => f.meta.tipo === 'auc24' ? 'mg·h/L' : 'mg/L';
const diana = f => `${nMet(f)}: ${num(f.meta.lo)}–${num(f.meta.hi)} ${uMet(f)}`;
const vCov = (k, v) => k === 'SEXO' ? (v === 'M' ? t('Hombre') : t('Mujer')) : k === 'EDAD' ? t('{0} años', v) : COVN[k][1] ? `${num(v)} ${COVN[k][1]}` : v ? t('Sí') : t('No');
const txPauta = (f, r) => t('{0} mg cada {1} {2}', num(r.d, 4), r.tau, uts(f));
const MU = {valle: 'Valle (justo antes de la dosis siguiente)', pico: 'Cerca del pico', medio: 'A mitad del intervalo'};
function ecuacion(f, en) { const c = f.cov.filter(c => c.en === en).map(c => c.tipo === 'pot' ? ` · (${t(c.k)}/${num(c.ref)})<sup>${num(c.exp)}</sup>` : ` · ${num(c.fac)}<sup>${t(c.k)}</sup>`).join(''); return `${en} = ${num(f.tv[en])}${c}`; }

/* ── pantalla 0 ── */
function pintaInicio() {
  $('inicioProj').innerHTML = S.caso && !S.esEjemplo ? `${esc(t('Tienes un caso en curso: {0}, código {1}.', DES[S.caso.f][0], S.caso.semilla))} <button class="btn btn-ghost btn-sm" id="btnCont" type="button">${esc(t('Seguir con él'))}</button>` : '';
  if ($('btnCont')) $('btnCont').onclick = () => go(pasoActual());
  $('cardGuia').innerHTML = `<div class="po-ficha"><div><b>${GUIA.codigo} · ${esc(GUIA.nombre)}</b><span>${esc(t('Máster Universitario en Farmacocinética Clínica e Individualización Posológica · {0} · {1} ECTS', GUIA.curso, GUIA.ects))}</span><a href="${GUIA.url}" target="_blank" rel="noopener">${esc(t('Ver la guía docente'))}</a></div><div><b>${esc(t('Evaluación según la guía'))}</b>${GUIA.eval.map(e => `<span>${esc(t(e[0]))}: ${e[1]} %</span>`).join('')}</div></div>
  <div class="po-us">${UNIDADES.map(u => `<button type="button" class="po-ub" style="--c:${u.c}" data-ir="${{1: 7, 2: 1, 3: 3, 4: 2, 5: 5, 6: 6}[u.u]}"><b>${u.u}. ${esc(L(u.t))}</b><small>${esc(L(u.o))}</small></button>`).join('')}</div>`;
  $$('#cardGuia [data-ir]').forEach(b => b.onclick = () => go(+b.dataset.ir));
}
const pasoActual = () => S.fin ? 4 : S.map ? 4 : S.reg1 ? 3 : Object.keys(S.lecOk).length ? 2 : 1;
function empiezaCaso(sem, f) { Object.assign(S, vacio(), {caso: nuevoCaso(sem, f)}); S.reg = {d: farm(S.caso).dosis[0], tau: farm(S.caso).taus[1]}; guarda(); }
const semNueva = () => Math.random().toString(36).slice(2, 7).toUpperCase();
const asegura = () => { if (!S.caso) empiezaCaso(semNueva(), 'elchecina'); };
const SEM_EJ = 'EJEMPLO182';   // paciente fuera de la diana con la pauta inicial y dentro tras el ajuste
function cargaEjemplo() {
  if (S.caso && !S.esEjemplo) S.prev = Object.fromEntries(Object.keys(vacio()).map(k => [k, S[k]]));
  empiezaCaso(SEM_EJ, 'elchecina'); S.esEjemplo = true; tareasLec().forEach(q => { S.lec[q.id] = num(q.v, 4); S.lecOk[q.id] = true; }); S.lec.sh = 1; S.lecOk.sh = true; const f = farm(S.caso), tp = tipicos(f, S.caso.pac);
  S.reg1 = S.reg = (({d, tau}) => ({d, tau}))(mejorPauta(f, tp)); S.muestras = ['valle', 'pico']; S.niv = mideNiveles(S.caso, S.reg1.d, S.reg1.tau, S.muestras); S.vioPTA = true;
  S.map = calculaMAP(); S.man = S.map.eta.map(x => +x.toFixed(2)); S.reg2 = (({d, tau}) => ({d, tau}))(mejorPauta(f, S.map.p)); S.fin = true; guarda();
}
$('btnStart').onclick = () => { if (S.esEjemplo) vuelveCaso(); asegura(); go(1); };
$('btnEjemplo').onclick = () => { cargaEjemplo(); go(4); toast(t('Ejemplo resuelto, calculado sin IA')); };
function vuelveCaso() { if (S.prev) { Object.assign(S, vacio(), S.prev); S.prev = null; } else Object.assign(S, vacio()); guarda(); }

/* ── cabecera común del caso (pantallas 1 a 4) ── */
function cabCaso(id, completo) {
  const c = S.caso, f = farm(c);
  pon(id, `<div class="card po-caso"><div class="po-ct"><div><p class="po-k">${esc(t('Caso {0}', c.semilla))}${S.esEjemplo ? ' · ' + esc(t('ejemplo resuelto')) : ''}</p><h3 class="po-h">${DES[f.id][0]} <small>(${esc(t('fármaco ficticio'))})</small></h3><p class="po-p">${esc(t(DES[f.id][1]))}</p></div>
    ${completo ? `<form class="po-nuevo" id="fNuevo"><label>${esc(t('Fármaco'))}<select id="selF">${Object.keys(FARMACOS).map(k => `<option value="${k}"${k === f.id ? ' selected' : ''}>${DES[k][0]}</option>`).join('')}</select></label><label>${esc(t('Código (opcional)'))}<input id="inSem" type="text" maxlength="20" autocomplete="off" placeholder="${esc(t('al azar'))}"></label><button class="btn btn-ghost" type="submit">${ico('refresh')}${esc(t('Nuevo paciente'))}</button></form>` : S.esEjemplo ? `<button class="btn btn-ghost" type="button" id="${id}Sal">${esc(t('Empezar mi propio caso'))}</button>` : ''}</div>
    <dl class="po-cov">${Object.entries(c.pac).map(([k, v]) => `<div><dt>${esc(t(COVN[k][0]))}</dt><dd>${esc(vCov(k, v))}</dd></div>`).join('')}<div class="po-diana"><dt>${esc(t('Diana'))}</dt><dd>${esc(diana(f))}</dd></div></dl></div>`);
  if (completo) $('fNuevo').onsubmit = e => { e.preventDefault(); S.prev = null; empiezaCaso($('inSem').value.trim().toUpperCase() || semNueva(), $('selF').value); pintaModelo(); toast(t('Nuevo paciente: caso {0}', S.caso.semilla)); };
  if ($(id + 'Sal')) $(id + 'Sal').onclick = () => { vuelveCaso(); asegura(); go(1); };
}

/* ══ 1 · LEER EL MODELO (unidad 2) ══ */
function tareasLec() {
  const f = farm(S.caso), p = S.caso.pac, tp = tipicos(f, p), w = cvAOmega2(f.cv.CL), k = en => f.cov.filter(c => c.en === en), prod = en => k(en).reduce((a, c) => a * factorCov(c, p), 1);
  const mal = en => { const o = [[f.tv[en], 'Ese es el valor de la población de referencia: falta aplicar las covariables del paciente.'], [f.tv[en] / prod(en), 'Has invertido el efecto de las covariables: revisa qué va en el numerador.']];
    k(en).forEach(c => { const x = factorCov(c, p); if (Math.abs(x - 1) > .03) { o.push([tp[en] / x, t('Falta el efecto de una covariable: {0}.', t(COVN[c.k][0]))]); if (c.tipo === 'pot') o.push([tp[en] / x * (p[c.k] / c.ref), t('Has olvidado el exponente de {0}.', t(COVN[c.k][0]))]); } }); return o; };
  const pasos = en => `${ecuacion(f, en)} = ${num(f.tv[en])}${k(en).map(c => ` · ${num(factorCov(c, p))}`).join('')} = <b>${num(tp[en])}</b>`;
  return [
    {id: 'cl', q: t('CL típico de este paciente'), un: 'L/' + ut(f), v: tp.CL, mal: mal('CL'), pasos: pasos('CL')},
    {id: 'v', q: t('{0} típico de este paciente', f.comp === 2 ? 'V1' : 'V'), un: 'L', v: tp.V, mal: mal('V'), pasos: pasos('V').replace(/^V =/, (f.comp === 2 ? 'V1' : 'V') + ' =')},
    {id: 'w', q: t('ω² del CL que hay que programar (con 3 decimales)'), un: '', v: w, tol: .012, mal: [[f.cv.CL ** 2, 'Es la aproximación ω² ≈ CV². Con un CV de este tamaño ya se nota la diferencia: usa ω² = ln(1 + CV²).'], [f.cv.CL, 'Ese es el CV en tanto por uno, no la varianza.'], [Math.sqrt(w), 'Esa es ω (la desviación estándar). El código suele pedir la varianza, ω².'], [f.rse.CL / 100, 'Ese es el RSE: mide la precisión de la estimación, no la variabilidad entre pacientes.']], pasos: `ω² = ln(1 + CV²) = ln(1 + ${num(f.cv.CL)}²) = <b>${num(w)}</b>`}
  ];
}
function pintaModelo() {
  asegura(); const f = farm(S.caso), V = f.comp === 2 ? 'V1' : 'V', fila = (a, b, c, d, e) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td>${d}</td><td>${e}</td></tr>`;
  cabCaso('cab1', true);
  pon('modFicha', `<h3>${ico('doc')}${esc(t('Extracto del artículo (simulado)'))}</h3><p class="sub">${esc(t('Modelo desarrollado con {0} pacientes y {1} concentraciones. Variabilidad interindividual log-normal; error residual combinado.', f.n, f.muestras))}</p>
  <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(t('Parámetros del modelo'))}"><table class="po-t"><thead><tr><th scope="col">${esc(t('Parámetro'))}</th><th scope="col">${esc(t('Estimación'))}</th><th scope="col">RSE %</th><th scope="col">${esc(t('Variabilidad (CV %)'))}</th><th scope="col">Shrinkage %</th></tr></thead><tbody>
  ${fila('CL (L/' + ut(f) + ')', num(f.tv.CL), f.rse.CL, num(f.cv.CL * 100), f.shr.CL)}${fila(V + ' (L)', num(f.tv.V), f.rse.V, num(f.cv.V * 100), f.shr.V)}${f.comp === 2 ? fila('Q (L/' + ut(f) + ')', num(f.tv.Q), 14, '—', '—') + fila('V2 (L)', num(f.tv.V2), 12, '—', '—') : fila('ka (1/h)', num(f.ka), 21, '—', '—')}
  ${fila(esc(t('Error proporcional')), num(f.prop * 100) + ' %', 11, '—', '—')}${fila(esc(t('Error aditivo')), num(f.add) + ' mg/L', 19, '—', '—')}</tbody></table></div>
  <p class="po-ec">${ecuacion(f, 'CL')}<br>${ecuacion(f, 'V').replace(/^V/, V)}</p><p class="help">${esc(t('Las covariables de sí/no valen 1 si están presentes y 0 si no.'))}</p>`);
  const T = tareasLec();
  pon('modTareas', `<h3>${ico('pencil')}${esc(t('Transcribe el modelo para este paciente'))}</h3><p class="sub">${esc(t('Calcula a mano o con R. Se acepta un 3 % de diferencia, y coma o punto decimal.'))}</p>${T.map(q => `<form class="po-tarea" data-q="${q.id}"><label for="q_${q.id}">${q.q}</label><div class="po-in"><input id="q_${q.id}" type="text" inputmode="decimal" autocomplete="off" value="${esc(S.lec[q.id] ?? '')}"><span>${q.un}</span><button class="btn btn-ghost" type="submit">${esc(t('Comprobar'))}</button></div><div class="po-fb" id="fb_${q.id}" aria-live="polite"></div></form>`).join('')}
  <fieldset class="po-tarea"><legend>${esc(t('Con los datos de este estudio, ¿qué parámetro individual será menos fiable?'))}</legend><div class="po-ops2">${['CL', V].map((k, i) => `<button type="button" class="po-op2" data-sh="${i}" aria-pressed="${S.lec.sh === i}">${k}</button>`).join('')}</div><div class="po-fb" id="fb_sh" aria-live="polite"></div></fieldset>`);
  $$('#modTareas form').forEach(fm => { const q = T.find(x => x.id === fm.dataset.q), inp = $('q_' + q.id); inp.oninput = () => { S.lec[q.id] = inp.value; guarda(); }; fm.onsubmit = e => { e.preventDefault(); corrigeLec(q, true); }; if (S.lecOk[q.id] !== undefined) corrigeLec(q, false); });
  $$('#modTareas [data-sh]').forEach(b => b.onclick = () => { S.lec.sh = +b.dataset.sh; const ok = S.lec.sh === 1; S.lecOk.sh = ok; registraUna('lec-sh', 2, ok); $$('#modTareas [data-sh]').forEach(x => x.setAttribute('aria-pressed', x === b)); fbSh(); }); if (S.lecOk.sh !== undefined) fbSh();
}
const fbSh = () => { const f = farm(S.caso), ok = S.lec.sh === 1; $('fb_sh').innerHTML = `<div class="${ok ? 'po-ok' : 'po-mal'}">${ok ? '✓' : '✕'} ${esc(t('El shrinkage de V ({0} %) es mayor que el de CL ({1} %): los datos informan menos sobre V y sus valores individuales tienden al típico.', f.shr.V, f.shr.CL))}</div>`; };
function corrigeLec(q, nuevo) {
  const x = numero(S.lec[q.id]), fb = $('fb_' + q.id); if (isNaN(x)) { fb.innerHTML = `<div class="po-mal">${esc(t('Escribe un número.'))}</div>`; return; }
  const ok = cerca(x, q.v, q.tol || .03); S.lecOk[q.id] = ok; if (nuevo) { registraUna('lec-' + q.id, 2, ok); guarda(); }
  const d = !ok && q.mal.find(m => cerca(x, m[0], .012));
  fb.innerHTML = ok ? `<div class="po-ok">✓ ${esc(t('Correcto.'))} <span>${q.pasos}</span></div>` : `<div class="po-mal">✕ ${esc(d ? t(d[1]) : t('No coincide. Revisa la ecuación y las unidades.'))}<details><summary>${esc(t('Ver el procedimiento'))}</summary><p>${q.pasos}</p></details></div>`;
}

/* ══ 2 · SIMULAR (unidad 4) ══ */
const opPauta = (f, id, r) => `<div class="po-in po-pauta"><label>${esc(t('Dosis'))}<select id="${id}D">${f.dosis.map(d => `<option value="${d}"${r && r.d === d ? ' selected' : ''}>${num(d, 4)} mg</option>`).join('')}</select></label><label>${esc(t('Intervalo'))}<select id="${id}T">${f.taus.map(x => `<option value="${x}"${r && r.tau === x ? ' selected' : ''}>${esc(t('cada {0} {1}', x, uts(f)))}</option>`).join('')}</select></label></div>`;
const kpi = (n, v, s = '', c = '') => `<div class="po-kpi ${c}"><span>${esc(n)}</span><b>${v}</b>${s ? `<small>${esc(s)}</small>` : ''}</div>`;
function pintaSim() {
  asegura(); const f = farm(S.caso); cabCaso('cab2');
  pon('simCtrl', `<h3>${ico('sliders')}${esc(t('Elige una pauta'))}</h3><p class="sub">${esc(t('Aún no hay niveles: solo sabes lo que dice el modelo de pacientes con estas covariables.'))}</p>${opPauta(f, 'sim', S.reg)}
   <div class="po-tarea"><label for="simPred">${esc(t('Tu predicción: ¿qué porcentaje de pacientes como este quedará en la diana?'))}</label><div class="po-in"><input type="range" id="simPred" min="0" max="100" step="5" value="${S.pred}"><output id="simPredO">${S.pred} %</output></div></div>
   <div class="actions"><button class="btn btn-primary" id="btnSim" type="button">${ico('play')}${esc(t('Simular 500 pacientes'))}</button></div>`);
  $('simPred').oninput = e => { S.pred = +e.target.value; $('simPredO').textContent = S.pred + ' %'; guarda(); };
  const ch = () => { S.reg = {d: +$('simD').value, tau: +$('simT').value}; guarda(); if (S.vioPTA) resSim(); }; $('simD').onchange = ch; $('simT').onchange = ch;
  $('btnSim').onclick = () => { const r = simulaPob(f, S.caso.pac, S.reg.d, S.reg.tau, 500, S.caso.semilla, {soloMet: true}); if (!S.vioPTA) registraUna('sim-pta', 4, Math.abs(r.pta * 100 - S.pred) <= 15); S.vioPTA = true; guarda(); resSim(true); };
  if (S.vioPTA) resSim(); else pon('simRes', `<p class="empty">${esc(t('Haz tu predicción y pulsa «Simular». Equivocarse aquí ayuda a aprender.'))}</p>`);
}
function resSim(conPred) {
  const c = S.caso, f = farm(c), r = simulaPob(f, c.pac, S.reg.d, S.reg.tau, 500, c.semilla), tp = tipicos(f, c.pac), dif = Math.abs(r.pta * 100 - S.pred);
  const tabla = f.dosis.map(d => `<tr><th scope="row">${num(d, 4)} mg</th>${f.taus.map(tau => { const p = simulaPob(f, c.pac, d, tau, 300, c.semilla, {soloMet: true}).pta, sel = d === S.reg.d && tau === S.reg.tau; return `<td style="background:rgba(14,140,122,${(p * .55).toFixed(2)})"${sel ? ' class="sel"' : ''}>${pct(p)}</td>`; }).join('')}</tr>`).join('');
  pon('simRes', `<div class="po-kpis">${kpi(t('En la diana'), pct(r.pta), diana(f), 'good')}${kpi(t('Por debajo'), pct(r.bajo), t('riesgo de ineficacia'))}${kpi(t('Por encima'), pct(r.alto), t('riesgo de toxicidad'))}${kpi(t('Paciente típico'), num(metrica(f, tp, S.reg.d, S.reg.tau)), uMet(f))}</div>
  ${conPred ? `<div class="${dif <= 15 ? 'po-ok' : 'po-mal'}" role="status">${esc(dif <= 15 ? t('Buena predicción: dijiste {0} % y la simulación da {1}.', S.pred, pct(r.pta)) : t('Dijiste {0} % y la simulación da {1}. Es habitual sobrestimarlo: se piensa en el paciente típico y se olvida la variabilidad.', S.pred, pct(r.pta)))}</div>` : ''}
  <h4 class="po-h4">${esc(t('Concentración durante un intervalo, en estado estacionario'))}</h4><div id="gSim"></div><h4 class="po-h4">${esc(t('Distribución de la exposición en los 500 pacientes'))}</h4><div id="gHis"></div>
  <details class="po-det"><summary>${esc(t('Comparar todas las pautas (probabilidad de alcanzar la diana)'))}</summary><div class="table-wrap" tabindex="0" role="region" aria-label="PTA"><table class="po-t po-pta"><thead><tr><th scope="col">${esc(t('Dosis'))}</th>${f.taus.map(x => `<th scope="col">${esc(t('cada {0} {1}', x, uts(f)))}</th>`).join('')}</tr></thead><tbody>${tabla}</tbody></table></div><p class="help">${esc(t('Aunque elijas la mejor, muchos pacientes quedan fuera: la dosis a priori no basta cuando la variabilidad es grande.'))}</p></details>
  <div class="actions"><button class="btn btn-primary" id="btnUsa" type="button">${ico('check')}${esc(t('Iniciar el tratamiento con {0}', txPauta(f, S.reg)))}</button></div>${S.reg1 ? `<p class="help">${esc(t('El paciente está ahora con {0}.', txPauta(f, S.reg1)))}</p>` : ''}`);
  const b = r.banda; grafica('gSim', {xl: t('Tiempo desde la dosis ({0})', uts(f)), yl: 'mg/L', alt: t('Banda del 90 % y mediana de la concentración simulada'), series: [{n: t('Mediana'), c: COL.pob, x: r.ts, y: b.map(q => q[1])}], banda: {n: t('90 % de los pacientes'), x: r.ts, lo: b.map(q => q[0]), hi: b.map(q => q[2])}, ...(f.meta.tipo === 'valle' ? {zona: {lo: f.meta.lo, hi: f.meta.hi, n: t('Diana para el valle')}} : {})});
  histo('gHis', {vals: r.met, lo: f.meta.lo, hi: f.meta.hi, xl: `${nMet(f)} (${uMet(f)})`, alt: t('Histograma de la exposición: {0} de los pacientes en la diana', pct(r.pta))});
  $('btnUsa').onclick = () => { S.reg1 = {...S.reg}; S.niv = null; S.map = null; S.fin = null; S.man = [0, 0]; S.reg2 = null; S.cssOk = null; S.qsig = null; S.ks = S.kw = 1; guarda(); go(3); };
}

/* ══ 3 · AJUSTE BAYESIANO (unidad 3) ══ */
const dosisTDM = () => pautaFija(S.reg1.d, S.reg1.tau, N_DOSIS_TDM);
function calculaMAP(o) { const f = farm(S.caso), m = ajusteMAP(f, S.caso.pac, dosisTDM(), S.niv, o); return {eta: m.eta, p: m.p, et: m.et, ofv: m.ofv}; }
function pintaBayes() {
  asegura(); cabCaso('cab3'); const f = farm(S.caso);
  if (!S.reg1) { pon('bayBox', `<div class="card"><p class="empty">${esc(t('Antes hay que iniciar el tratamiento: elige una pauta en el paso «Simular».'))}</p><div class="actions"><button class="btn btn-primary" type="button" id="bIrSim">${esc(t('Ir a «Simular»'))}</button></div></div>`); $('bIrSim').onclick = () => go(2); return; }
  if (!S.niv) {
    pon('bayBox', `<div class="card"><h3>${ico('clock')}${esc(t('¿Cuándo extraes las muestras?'))}</h3><p class="sub">${esc(t('El paciente lleva {0} dosis de {1}. Elige una o dos muestras tras la última.', N_DOSIS_TDM, txPauta(f, S.reg1)))}</p><fieldset class="po-chks"><legend class="po-sr">${esc(t('Muestras'))}</legend>${f.tdm.map(m => `<label class="fa-chk"><input type="checkbox" value="${m.t}"${S.muestras.includes(m.t) ? ' checked' : ''}><span>${esc(t(MU[m.t]))} <small>(${num(tiempoMuestra(f, S.reg1.tau, m) - 3 * S.reg1.tau)} ${uts(f)})</small></span></label>`).join('')}</fieldset><div class="actions"><button class="btn btn-primary" id="btnMide" type="button">${ico('target')}${esc(t('Medir niveles'))}</button></div></div>`);
    $$('#bayBox input').forEach(i => i.onchange = () => { S.muestras = $$('#bayBox input:checked').map(x => x.value); guarda(); });
    $('btnMide').onclick = () => { if (!S.muestras.length || S.muestras.length > 2) return toast(t('Elige una o dos muestras')); S.niv = mideNiveles(S.caso, S.reg1.d, S.reg1.tau, S.muestras); S.man = [0, 0]; S.map = null; guarda(); pintaBayes(); }; return;
  }
  const sl = (i, n) => `<div class="po-tarea"><label for="man${i}">${n}</label><div class="po-in"><input type="range" id="man${i}" min="-1" max="1" step=".01" value="${S.man[i]}"><output id="manO${i}"></output></div></div>`;
  pon('bayBox', `<div class="po-dos"><div class="card"><h3>${ico('sliders')}${esc(t('Busca tú el paciente'))}</h3><p class="sub">${esc(t('Mueve los controles hasta que la curva explique los niveles sin alejarte demasiado de la población. El objetivo es que la función objetivo total sea lo más baja posible.'))}</p>
    <ul class="po-niv">${S.niv.map(q => `<li><b>${num(q.y)} mg/L</b> ${esc(t(MU[q.tipo]))}</li>`).join('')}</ul>${sl(0, t('Aclaramiento (CL)'))}${sl(1, t('Volumen (V)'))}<div class="po-kpis po-3" id="ofvK" aria-live="off"></div>
    <div class="actions"><button class="btn btn-primary" id="btnMap" type="button">${ico('cpu')}${esc(t('Calcular el MAP'))}</button><button class="btn btn-ghost" id="btnRemide" type="button">${esc(t('Cambiar las muestras'))}</button></div></div>
    <div class="card"><h4 class="po-h4">${esc(t('Niveles y curvas'))}</h4><div id="gBay"></div></div></div><div id="mapRes"></div>`);
  [0, 1].forEach(i => $('man' + i).oninput = e => { S.man[i] = +e.target.value; guarda(); actMan(); });
  $('btnRemide').onclick = () => { S.niv = null; S.map = null; S.fin = null; S.qsig = null; guarda(); pintaBayes(); };
  $('btnMap').onclick = () => { const primero = !S.map; S.map = calculaMAP(); const e = Math.abs(individuales(f, S.caso.pac, S.man).CL / S.map.p.CL - 1); if (primero) registraUna('bay-man', 3, e <= .1); guarda(); actMan(); pintaMapRes(); };
  actMan(); if (S.map) pintaMapRes();
}
function actMan() {
  const c = S.caso, f = farm(c), ds = dosisTDM(), m = ofv(f, c.pac, ds, S.niv, S.man), p = individuales(f, c.pac, S.man), T = S.reg1.tau * N_DOSIS_TDM, ts = Array.from({length: 241}, (_, i) => i * T / 240);
  const tx = [0, 1].map(i => { const k = ['CL', 'V'][i]; return `${num(p[k])} ${i ? 'L' : 'L/' + ut(f)} (×${num(Math.exp(S.man[i]))})`; }); [0, 1].forEach(i => { $('manO' + i).textContent = tx[i]; $('man' + i).setAttribute('aria-valuetext', tx[i]); });
  $('ofvK').innerHTML = kpi(t('Desajuste con los niveles'), num(m.datos)) + kpi(t('Distancia a la población'), num(m.prior)) + kpi(t('Total'), num(m.total, 4), S.map ? t('mínimo: {0}', num(S.map.ofv, 4)) : '', S.map && m.total - S.map.ofv < .3 ? 'good' : '');
  const cu = q => ts.map(x => conc(f, q, ds, x - 1e-9)), ser = [{n: t('Población'), c: COL.pob, dash: true, x: ts, y: cu(tipicos(f, c.pac))}, {n: t('Tu ajuste'), c: COL.otro, x: ts, y: cu(p)}];
  if (S.map) ser.push({n: 'MAP', c: COL.ind, x: ts, y: cu(calculaMAP({sigma: S.ks, omega: S.kw}).p)});
  grafica('gBay', {xl: t('Tiempo ({0})', uts(f)), yl: 'mg/L', alt: t('Curvas de concentración de la población, de tu ajuste y niveles medidos'), series: ser, puntos: S.niv.map(q => ({x: q.t, y: q.y})), np: t('Nivel medido')});
}
function pintaMapRes() {
  const c = S.caso, f = farm(c), tp = tipicos(f, c.pac), mn = individuales(f, c.pac, S.man), e = Math.abs(mn.CL / S.map.p.CL - 1);
  const cv = i => Math.round(S.map.et[i] * 100), w = i => Math.round(Math.sqrt(cvAOmega2(f.cv[['CL', 'V'][i]])) * 100);
  const red = i => S.map.et[i] / Math.sqrt(cvAOmega2(f.cv[['CL', 'V'][i]]));
  pon('mapRes', `<div class="card"><h3>${ico('target')}${esc(t('Estimación bayesiana (MAP)'))}</h3><div class="table-wrap" tabindex="0" role="region" aria-label="MAP"><table class="po-t"><thead><tr><th scope="col"></th><th scope="col">${esc(t('Población'))}</th><th scope="col">${esc(t('Tu ajuste'))}</th><th scope="col">MAP</th><th scope="col">${esc(t('Incertidumbre antes → después'))}</th></tr></thead><tbody>${['CL', 'V'].map((k, i) => `<tr><th scope="row">${k} (${i ? 'L' : 'L/' + ut(f)})</th><td>${num(tp[k])}</td><td>${num(mn[k])}</td><td><b>${num(S.map.p[k])}</b></td><td>± ${w(i)} % → ± ${cv(i)} %</td></tr>`).join('')}</tbody></table></div>
  <div class="${e <= .1 ? 'po-ok' : 'po-mal'}">${esc(e <= .1 ? t('Tu CL se aparta del MAP un {0} %: lo has encontrado a mano.', Math.round(e * 100)) : t('Tu CL se aparta del MAP un {0} %. Vuelve a mover los controles y fíjate en el total.', Math.round(e * 100)))}</div>
  <p class="po-p">${esc(red(1) > .85 ? t('Estas muestras informan sobre todo del CL: la incertidumbre de V apenas baja. Prueba con una muestra cercana al pico.') : t('Estas muestras informan del CL y también del V.'))}</p></div>
  <div class="card"><h3>${ico('help')}${esc(t('Predice: ¿qué pasaría si el método analítico fuera mucho más impreciso?'))}</h3><div class="po-ops2">${[t('El CL estimado se acercaría al de la población'), t('La curva pasaría más cerca de los niveles')].map((x, i) => `<button type="button" class="po-op2" data-qs="${i}" aria-pressed="${S.qsig === i}">${esc(x)}</button>`).join('')}</div><div id="sigBox" aria-live="polite"></div></div>`);
  $$('#mapRes [data-qs]').forEach(b => b.onclick = () => { if (S.qsig === null) registraUna('bay-sig', 3, b.dataset.qs === '0'); S.qsig = +b.dataset.qs; guarda(); $$('#mapRes [data-qs]').forEach(x => x.setAttribute('aria-pressed', x === b)); sig(); }); if (S.qsig !== null) sig();
}
function sig() {
  const ok = S.qsig === 0, sl = (id, n, v) => `<div class="po-tarea"><label for="${id}">${esc(n)}</label><div class="po-in"><input type="range" id="${id}" min="-2" max="2" step=".25" value="${Math.log2(v)}"><output id="${id}O">×${num(v)}</output></div></div>`;
  pon('sigBox', `<div class="${ok ? 'po-ok' : 'po-mal'}">${ok ? '✓' : '✕'} ${esc(t('Con más error residual los niveles pesan menos y domina la información poblacional. Compruébalo moviendo los controles.'))}</div><div class="po-dos">${sl('sK', t('Error residual'), S.ks)}${sl('sW', t('Variabilidad interindividual (ω²)'), S.kw)}</div><div class="po-kpis" id="sigK"></div>`);
  const a = () => { const f = farm(S.caso), tp = tipicos(f, S.caso.pac).CL, m = calculaMAP({sigma: S.ks, omega: S.kw}).p.CL; $('sKO').textContent = '×' + num(S.ks); $('sWO').textContent = '×' + num(S.kw); $('sigK').innerHTML = kpi(t('CL de la población'), num(tp)) + kpi(t('CL con estos supuestos'), num(m), 'L/' + ut(f)) + kpi('MAP', num(S.map.p.CL), t('con el modelo publicado')); actMan(); };
  $('sK').oninput = e => { S.ks = 2 ** +e.target.value; guarda(); a(); }; $('sW').oninput = e => { S.kw = 2 ** +e.target.value; guarda(); a(); }; a();
}

/* ══ 4 · DECIDIR LA DOSIS (unidades 3 y 4) ══ */
function pintaDosis() {
  asegura(); cabCaso('cab4'); const c = S.caso, f = farm(c);
  if (!S.map) { pon('dosBox', `<div class="card"><p class="empty">${esc(t('Antes necesitas la estimación bayesiana del paciente.'))}</p><div class="actions"><button class="btn btn-primary" type="button" id="bIrBay">${esc(t('Ir a «Ajuste bayesiano»'))}</button></div></div>`); $('bIrBay').onclick = () => go(3); return; }
  if (!S.reg2) S.reg2 = {...S.reg1};
  const p = S.map.p;
  pon('dosBox', `<div class="card"><h3>${ico('pencil')}${esc(t('Elige la nueva pauta'))}</h3><p class="sub">${esc(t('Está con {0}. Según el MAP, su CL es {1} L/{2}.', txPauta(f, S.reg1), num(p.CL), ut(f)))}</p>${opPauta(f, 'dos', S.reg2)}
    <form class="po-tarea" id="fCss"><label for="inCss">${esc(f.meta.tipo === 'auc24' ? t('Calcula el AUC₂₄ que daría esa pauta con el CL del MAP') : t('Calcula la concentración media en estado estacionario con esa pauta y el CL del MAP'))}</label><div class="po-in"><input id="inCss" type="text" inputmode="decimal" autocomplete="off" value="${esc(S.css)}"><span>${uMet(f)}</span><button class="btn btn-ghost" type="submit">${esc(t('Comprobar'))}</button></div><div class="po-fb" id="fbCss" aria-live="polite"></div></form>
    <div class="actions"><button class="btn btn-primary btn-big" id="btnAdm" type="button">${ico('play')}${esc(t('Administrar y ver qué ocurre'))}</button></div></div><div id="finRes"></div>`);
  const ch = () => { S.reg2 = {d: +$('dosD').value, tau: +$('dosT').value}; S.fin = null; $('fbCss').innerHTML = ''; $('finRes').innerHTML = ''; guarda(); }; $('dosD').onchange = ch; $('dosT').onchange = ch;
  $('inCss').oninput = e => { S.css = e.target.value; guarda(); };
  $('fCss').onsubmit = e => { e.preventDefault(); const r = S.reg2, v = f.meta.tipo === 'auc24' ? auc24(p, r.d, r.tau) : r.d / p.CL / r.tau, x = leeNum(S.css, v), ok = cerca(x, v, .03); if (!isNaN(x)) registraUna('dos-css', 4, ok);
    const pop = tipicos(f, c.pac).CL, m = ok ? '' : cerca(x, v * p.CL / pop, .015) ? t('Has usado el CL de la población en lugar del MAP.') : f.meta.tipo === 'auc24' && cerca(x, r.d / p.CL, .015) ? t('Ese es el AUC de un intervalo: falta pasar a 24 horas.') : t('No coincide. Recuerda: exposición = dosis / CL.');
    $('fbCss').innerHTML = ok ? `<div class="po-ok">✓ ${esc(t('Correcto.'))} ${f.meta.tipo === 'auc24' ? `${num(r.d, 4)} / ${num(p.CL)} · 24/${r.tau} = <b>${num(v)}</b>` : `${num(r.d, 4)} / (${num(p.CL)} · ${r.tau}) = <b>${num(v)}</b>. ${esc(t('El valle será menor que esta media.'))}`}</div>` : `<div class="po-mal">✕ ${esc(m)}</div>`; };
  $('btnAdm').onclick = () => { S.fin = true; const x = metrica(f, individuales(f, c.pac, c.eta), S.reg2.d, S.reg2.tau), ok = enMeta(f, x); registraUna('dos-fin', 4, ok); if (!S.esEjemplo && !S.hist.some(h => h.f === f.id && h.sem === c.semilla)) S.hist.push({t: ahora(), f: f.id, sem: c.semilla, x: redondea(x, 4), ok, antes: enMeta(f, metrica(f, individuales(f, c.pac, c.eta), S.reg1.d, S.reg1.tau)), ePob: redondea(tipicos(f, c.pac).CL / individuales(f, c.pac, c.eta).CL - 1), eMap: redondea(p.CL / individuales(f, c.pac, c.eta).CL - 1), nm: S.niv.length}); guarda(); pintaFin(); $('finRes').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start'}); };
  if (S.fin) pintaFin();
}
function pintaFin() {
  const c = S.caso, f = farm(c), v = individuales(f, c.pac, c.eta), tp = tipicos(f, c.pac), p = S.map.p, r1 = S.reg1, r2 = S.reg2, M = (q, r) => metrica(f, q, r.d, r.tau), x1 = M(v, r1), x2 = M(v, r2), xp = M(p, r2), ok = enMeta(f, x2), T = Math.max(r1.tau, r2.tau), ts = Array.from({length: 121}, (_, i) => i * T / 120), cu = (q, r) => ts.map(x => cEE(f, q, r.d, r.tau, x % r.tau));
  const opt = mejorPauta(f, p), optv = M(v, opt);
  pon('finRes', `<div class="card po-fin ${ok ? 'si' : 'no'}"><h3>${ico(ok ? 'check' : 'x')}${esc(ok ? t('El paciente ha quedado en la diana') : x2 < f.meta.lo ? t('El paciente ha quedado por debajo de la diana') : t('El paciente ha quedado por encima de la diana'))}</h3>
  <div class="po-kpis">${kpi(t('{0} real', nMet(f)), num(x2), uMet(f), ok ? 'good' : 'bad')}${kpi(t('Lo que predecía el MAP'), num(xp), uMet(f))}${kpi(t('Con la pauta inicial'), num(x1), enMeta(f, x1) ? t('ya estaba en la diana') : t('estaba fuera de la diana'))}${kpi(t('Diana'), `${num(f.meta.lo)}–${num(f.meta.hi)}`, uMet(f))}</div>
  <h4 class="po-h4">${esc(t('Concentración real del paciente en estado estacionario'))}</h4><div id="gFin"></div>
  <div class="table-wrap" tabindex="0" role="region" aria-label="CL"><table class="po-t"><thead><tr><th scope="col"></th><th scope="col">${esc(t('Verdadero'))}</th><th scope="col">${esc(t('Población'))}</th><th scope="col">MAP</th></tr></thead><tbody>${['CL', 'V'].map((k, i) => `<tr><th scope="row">${k} (${i ? 'L' : 'L/' + ut(f)})</th><td><b>${num(v[k])}</b></td><td>${num(tp[k])} (${dif(tp[k], v[k])})</td><td>${num(p[k])} (${dif(p[k], v[k])})</td></tr>`).join('')}</tbody></table></div>
  <p class="po-p">${esc(ok ? t('En la consulta nunca verías los valores verdaderos: los enseñamos para que compruebes cuánto acierta cada método.') : enMeta(f, xp) ? t('Tu decisión era razonable: el MAP predecía que estaría en la diana. Ha fallado la estimación, que siempre tiene incertidumbre. Por eso se repiten los niveles tras cambiar la dosis.') : t('El MAP ya predecía que esta pauta quedaría fuera de la diana. Con {0}, el resultado real habría sido {1} {2}.', txPauta(f, opt), num(optv), uMet(f)))}</p>
  <div class="actions"><button class="btn btn-primary" id="btnOtro" type="button">${ico('refresh')}${esc(t('Otro paciente'))}</button><button class="btn btn-word" id="btnWord" type="button">${ico('doc')}${esc(t('Informe en Word'))}</button><button class="btn btn-ghost" id="btnR" type="button">${ico('download')}${esc(t('Código R del caso'))}</button><button class="btn btn-ghost" id="btnTutC" type="button">${ico('chat')}${esc(t('Comentarlo con el Tutor IA'))}</button></div></div>`);
  grafica('gFin', {xl: t('Tiempo desde la dosis ({0})', uts(f)), yl: 'mg/L', alt: t('Concentración real con la pauta inicial y con la nueva'), series: [{n: t('Pauta inicial'), c: '#5D7691', dash: true, x: ts, y: cu(v, r1)}, {n: t('Nueva pauta'), c: COL.real, w: 2.6, x: ts, y: cu(v, r2)}, {n: t('Predicción del MAP'), c: COL.ind, dash: true, x: ts, y: cu(p, r2)}], ...(f.meta.tipo === 'valle' ? {zona: {lo: f.meta.lo, hi: f.meta.hi, n: t('Diana para el valle')}} : {})});
  $('btnOtro').onclick = () => { S.prev = null; empiezaCaso(semNueva(), c.f); go(1); };
  $('btnR').onclick = () => dl(`posologia_${slug(c.semilla)}.R`, rDelCaso(), 'text/plain;charset=utf-8');
  $('btnTutC').onclick = () => { S.tut.tema = 'caso'; S.tut.modo = 'soc'; guarda(); go(9); };
  $('btnWord').onclick = async () => { try { dl(`posologia_${slug(c.semilla)}.docx`, await wordDeMarkdown(informeMd(), {titulo: t('Informe del caso {0}', c.semilla), subtitulo: `${DES[f.id][0]} · ${new Date().toLocaleDateString(locale())}`, kicker: APP_NAME, pie: t('Fármaco, modelo y paciente ficticios. Uso docente: no sirve para dosificar a personas.')})); } catch (e) { toast(e.message, 7000); } };
}
const dif = (a, b) => { const d = Math.round((a / b - 1) * 100); return (d > 0 ? '+' : '') + d + ' %'; };
const RT = {caso: 'caso', ficticio: 'fármaco ficticio', solo: 'Uso docente. Solo R base; puedes ejecutarlo en RStudio.', 'Parametros tipicos de este paciente (covariables ya aplicadas)': 'Parámetros típicos de este paciente (covariables ya aplicadas)', 'error residual': 'error residual', 'Pauta y niveles medidos': 'Pauta y niveles medidos', 'Modelo: ecuaciones diferenciales resueltas con Runge-Kutta de orden 4': 'Modelo: ecuaciones diferenciales resueltas con Runge-Kutta de orden 4', 'se mide antes de la dosis': 'se mide antes de la dosis', 'Funcion objetivo MAP: datos + informacion a priori': 'Función objetivo MAP: datos + información a priori'};
const rDelCaso = () => scriptR(farm(S.caso), S.caso.pac, S.reg1.d, S.reg1.tau, S.niv, Object.fromEntries(Object.entries(RT).map(([k, v]) => [k, t(v)])));
function informeMd() {
  const c = S.caso, f = farm(c), v = individuales(f, c.pac, c.eta), tp = tipicos(f, c.pac), p = S.map.p, M = (q, r) => num(metrica(f, q, r.d, r.tau));
  return `## ${t('Paciente')}\n${Object.entries(c.pac).map(([k, x]) => `- ${t(COVN[k][0])}: ${vCov(k, x)}`).join('\n')}\n- ${t('Diana')}: ${diana(f)}\n\n## ${t('Pauta y niveles medidos')}\n${txPauta(f, S.reg1)}\n${S.niv.map(q => `- ${t(MU[q.tipo])}: ${num(q.y)} mg/L (t = ${num(q.t)} ${uts(f)})`).join('\n')}\n\n## ${t('Estimación bayesiana (MAP)')}\n| | ${t('Población')} | MAP | ${t('Verdadero')} |\n|---|---|---|---|\n| CL (L/${ut(f)}) | ${num(tp.CL)} | ${num(p.CL)} | ${num(v.CL)} |\n| V (L) | ${num(tp.V)} | ${num(p.V)} | ${num(v.V)} |\n\n## ${t('Decisión')}\n- ${t('Nueva pauta')}: ${txPauta(f, S.reg2)}\n- ${t('Lo que predecía el MAP')}: ${M(p, S.reg2)} ${uMet(f)}\n- ${t('{0} real', nMet(f))}: ${M(v, S.reg2)} ${uMet(f)}`;
}

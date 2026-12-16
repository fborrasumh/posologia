/* ══ Gráficas SVG sin librerías. Se dibujan al ancho real del contenedor (el texto no encoge en móvil) y se repintan al cambiar de tamaño.
   Cada una lleva leyenda, lectura con el puntero y una tabla de datos equivalente. Colores comprobados para daltonismo. ══ */
const COL = {pob: '#1F6FB2', ind: '#E4572E', real: '#0E8C7A', obs: '#0F2237', otro: '#6B4FD8'};
const GR = {};
const num = (x, c = 3) => !isFinite(x) ? '—' : Number(Number(x).toPrecision(c)).toLocaleString(locale(), {maximumSignificantDigits: Math.max(c, 3), useGrouping: Math.abs(x) >= 1e4});
const pct = x => Math.round(x * 100).toLocaleString(locale()) + ' %';
function marcas(a, b, n = 5) { const r = (b - a) / n, p = Math.pow(10, Math.floor(Math.log10(r))), m = [1, 2, 2.5, 5, 10].find(k => k * p >= r) * p, o = []; for (let v = Math.ceil(a / m - 1e-9) * m; v <= b + 1e-9; v += m) o.push(+v.toPrecision(10)); return o; }
function grafica(id, cf) { GR[id] = {cf, f: dibuja}; dibuja(id, cf); }
function dibuja(id, cf) {
  const el = $(id); if (!el || !el.clientWidth) return;
  const W = Math.max(280, Math.min(el.clientWidth, 900)), H = cf.h || Math.round(Math.min(330, Math.max(230, W * .5))), m = {i: 46, d: 12, a: 12, b: 40};
  const ser = cf.series || [], pts = cf.puntos || [], xs = [...ser.flatMap(s => s.x), ...pts.map(p => p.x), ...(cf.banda ? cf.banda.x : [])], ys = [...ser.flatMap(s => s.y), ...pts.map(p => p.y), ...(cf.banda ? cf.banda.hi : []), ...(cf.zona ? [cf.zona.hi] : [])];
  const x0 = cf.x0 ?? Math.min(...xs), x1 = Math.max(...xs), y0 = cf.y0 ?? 0, y1 = y0 + (Math.max(...ys) - y0) * 1.07 || 1;
  const X = v => m.i + (v - x0) / (x1 - x0 || 1) * (W - m.i - m.d), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.a - m.b), lin = (x, y) => x.map((v, i) => `${i ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(Math.max(y0, y[i])).toFixed(1)}`).join('');
  let s = '';
  if (cf.zona) s += `<rect x="${m.i}" width="${W - m.i - m.d}" y="${Y(cf.zona.hi)}" height="${Y(cf.zona.lo) - Y(cf.zona.hi)}" class="po-zona"/>`;
  marcas(y0, y1, 4).forEach(v => { s += `<line x1="${m.i}" x2="${W - m.d}" y1="${Y(v)}" y2="${Y(v)}" class="po-rej"/><text x="${m.i - 7}" y="${Y(v) + 4}" text-anchor="end">${esc(num(v))}</text>`; });
  marcas(x0, x1, W < 430 ? 4 : 7).forEach(v => { s += `<text x="${X(v)}" y="${H - m.b + 17}" text-anchor="middle">${esc(num(v))}</text>`; });
  s += `<line x1="${m.i}" x2="${W - m.d}" y1="${Y(y0)}" y2="${Y(y0)}" class="po-eje"/><text x="${(W + m.i) / 2}" y="${H - 5}" text-anchor="middle" class="po-tit">${esc(cf.xl)}</text>`;
  if (cf.banda) { const b = cf.banda; s += `<path d="${lin(b.x, b.hi)}${lin([...b.x].reverse(), [...b.lo].reverse()).replace('M', 'L')}Z" fill="${b.c || COL.pob}" opacity=".16"/>`; }
  ser.forEach(q => { s += `<path d="${lin(q.x, q.y)}" fill="none" stroke="${q.c}" stroke-width="${q.w || 2.2}" stroke-linejoin="round" stroke-linecap="round"${q.dash ? ' stroke-dasharray="6 5"' : ''}/>`; });
  (cf.flechas || []).forEach(q => { const i = q.i, a = Math.atan2(Y(q.y[i + 1]) - Y(q.y[i]), X(q.x[i + 1]) - X(q.x[i])) * 180 / Math.PI; s += `<path d="M-6-5L6 0L-6 5Z" fill="${q.c}" transform="translate(${X(q.x[i])} ${Y(q.y[i])}) rotate(${a})"/>`; });
  pts.forEach(p => { s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 5.5}" fill="${p.c || COL.obs}" stroke="#fff" stroke-width="2"/>`; });
  const ley = [...(cf.banda ? [`<span><i style="background:${cf.banda.c || COL.pob};opacity:.3;height:12px"></i>${esc(cf.banda.n)}</span>`] : []), ...ser.filter(q => q.n).map(q => `<span><i class="${q.dash ? 'd' : ''}" style="--k:${q.c}"></i>${esc(q.n)}</span>`), ...(pts.length && cf.np ? [`<span><i class="p"></i>${esc(cf.np)}</span>`] : []), ...(cf.zona ? [`<span><i class="z"></i>${esc(cf.zona.n)}</span>`] : [])];
  // tabla equivalente: unas 10 filas
  const base = ser[0], paso = base ? Math.max(1, Math.floor(base.x.length / 10)) : 1, filas = base ? base.x.map((_, i) => i).filter(i => i % paso === 0) : [];
  const abierta = el.querySelector('details')?.open;
  el.innerHTML = `<div class="po-ley" aria-hidden="true">${ley.join('')}</div><p class="po-yl" aria-hidden="true">${esc(cf.yl)}</p><div class="po-svg"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(cf.alt)}">${s}<g class="po-cur" style="display:none"><line y1="${m.a}" y2="${H - m.b}"/></g></svg><div class="po-tip" hidden></div></div>
  <details class="po-det"${abierta ? ' open' : ''}><summary>${esc(t('Ver los datos en una tabla'))}</summary><div class="table-wrap" tabindex="0" role="region" aria-label="${esc(cf.alt)}"><table><thead><tr><th scope="col">${esc(cf.xl)}</th>${ser.map(q => `<th scope="col">${esc(q.n || '')}</th>`).join('')}${cf.banda ? `<th scope="col">P5</th><th scope="col">P95</th>` : ''}</tr></thead><tbody>${filas.map(i => `<tr><td>${num(base.x[i])}</td>${ser.map(q => `<td>${num(q.y[i])}</td>`).join('')}${cf.banda ? `<td>${num(cf.banda.lo[i])}</td><td>${num(cf.banda.hi[i])}</td>` : ''}</tr>`).join('')}${pts.slice(0, 60).map(p => `<tr><td>${num(p.x)}</td><td colspan="${ser.length + (cf.banda ? 2 : 0)}">${esc(cf.np || '')}: ${num(p.y)}</td></tr>`).join('')}</tbody></table></div></details>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.po-tip'), cur = el.querySelector('.po-cur'), fuera = () => { tip.hidden = true; cur.style.display = 'none'; };
  svg.onpointerleave = fuera;
  svg.onpointermove = ev => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width, py = (ev.clientY - r.top) * H / r.height; let h = '', cx = px;
    const pc = pts.map(p => ({p, d: Math.hypot(X(p.x) - px, Y(p.y) - py)})).sort((a, b) => a.d - b.d)[0];
    if (pc && pc.d < 16) { h = `<b>${num(pc.p.x)}</b>${esc(cf.np || '')}: <b>${num(pc.p.y)}</b>`; cx = X(pc.p.x); }
    else if (cf.libre) { let k = null; ser.forEach(q => q.x.forEach((v, i) => { const d = Math.hypot(X(v) - px, Y(q.y[i]) - py); if (!k || d < k.d) k = {d, q, i}; })); if (!k || k.d > 40) return fuera(); h = `<b>${esc(k.q.n || '')}</b>${num(k.q.x[k.i])} → <b>${num(k.q.y[k.i])}</b>`; cx = X(k.q.x[k.i]); }
    else if (base) { const v = x0 + (px - m.i) / (W - m.i - m.d) * (x1 - x0); let i = 0; base.x.forEach((q, j) => { if (Math.abs(q - v) < Math.abs(base.x[i] - v)) i = j; }); cx = X(base.x[i]); h = `<b>${num(base.x[i])}</b>` + ser.filter(q => q.n).map(q => `<span><i style="background:${q.c}"></i>${esc(q.n)}: <b>${num(q.y[i])}</b></span>`).join(''); }
    tip.innerHTML = h; tip.hidden = false; cur.style.display = ''; cur.firstChild.setAttribute('x1', cx); cur.firstChild.setAttribute('x2', cx);
    const a = cx * r.width / W; tip.style.left = Math.max(0, Math.min(a + 12, r.width - tip.offsetWidth - 4)) + 'px'; tip.style.top = '6px';
  };
}
/* histograma de la métrica de exposición, con la diana marcada */
function histo(id, cf) { GR[id] = {cf, f: dibujaH}; dibujaH(id, cf); }
function dibujaH(id, cf) {
  const el = $(id); if (!el || !el.clientWidth) return;
  const W = Math.max(280, Math.min(el.clientWidth, 900)), H = 210, m = {i: 12, d: 12, a: 10, b: 40}, an = (cf.hi - cf.lo) / 8, nb = Math.ceil(Math.max(cuantil(cf.vals, .98), cf.hi * 1.3) / an), x1 = nb * an, n = Array(nb + 1).fill(0);   // barras alineadas con los límites de la diana
  cf.vals.forEach(v => { n[Math.min(nb, Math.floor(v / an))]++; }); n.pop();   // el 2 % más extremo queda fuera del dibujo, no de los porcentajes
  const mx = Math.max(...n), X = v => m.i + v / x1 * (W - m.i - m.d), Y = v => H - m.b - v / mx * (H - m.a - m.b);
  let s = `<rect x="${X(cf.lo)}" width="${X(cf.hi) - X(cf.lo)}" y="${m.a}" height="${H - m.b - m.a}" class="po-zona"/>`;
  n.forEach((k, i) => { if (!k) return; const c = (i + .5) * an, d = c >= cf.lo && c <= cf.hi; s += `<rect x="${X(i * an) + 1}" width="${Math.max(1, X(an) - X(0) - 2)}" y="${Y(k)}" height="${H - m.b - Y(k)}" rx="2" fill="${d ? COL.real : '#7C93AC'}"><title>${num(i * an)}–${num((i + 1) * an)}: ${k}</title></rect>`; });
  marcas(0, x1, W < 430 ? 4 : 7).forEach(v => { s += `<text x="${X(v)}" y="${H - m.b + 17}" text-anchor="middle">${esc(num(v))}</text>`; });
  s += `<line x1="${m.i}" x2="${W - m.d}" y1="${H - m.b}" y2="${H - m.b}" class="po-eje"/><text x="${W / 2}" y="${H - 5}" text-anchor="middle" class="po-tit">${esc(cf.xl)}</text>`;
  el.innerHTML = `<div class="po-ley" aria-hidden="true"><span><i style="background:${COL.real};height:12px"></i>${esc(t('En la diana'))}</span><span><i style="background:#7C93AC;height:12px"></i>${esc(t('Fuera de la diana'))}</span></div><div class="po-svg"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(cf.alt)}">${s}</svg></div>`;
}
let _rt; window.addEventListener('resize', () => { clearTimeout(_rt); _rt = setTimeout(() => Object.entries(GR).forEach(([id, g]) => g.f(id, g.cf)), 200); });

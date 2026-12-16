"""Prueba completa con IA simulada:  NODE_MODULES=/ruta/node_modules python3 tests/smoke_test.py   (necesita axe-core en NODE_MODULES)"""
import asyncio, sys, pathlib, json, os, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from forja_test import Harness
ROOT = pathlib.Path(__file__).resolve().parent.parent; CAP = pathlib.Path(os.environ.get('CAPTURAS', '/tmp/cap')); CAP.mkdir(exist_ok=True)
AXE = (pathlib.Path(os.environ['NODE_MODULES'])/'axe-core/axe.min.js').read_text()
MODO = {'fuga': None}
async def reply(prov, system, user, info):
    if 'Ideas clave' in user:
        exp = user.split('EXPLICACIÓN DEL ESTUDIANTE:\n')[1]
        return ('j', {'ideas': [{'id': 1, 'presente': True, 'cita': exp[:45]}, {'id': 2, 'presente': True, 'cita': 'esta frase no la ha escrito nadie nunca'}, {'id': 3, 'presente': False, 'cita': ''}], 'alex': 'Ahora lo entiendo mejor.'})
    return ('t', f'Buen comienzo. El CL del paciente es {MODO["fuga"]} L/h. ¿Qué te dice el valle?')
async def main():
    res = []
    def check(n, c, x=''): res.append(bool(c)); print('✓' if c else '✕', n, x if (x and not c) or str(x).startswith('·') else '')
    async with Harness(ROOT/'index.html', reply) as h:
        p = h.page
        check('CSP bloquea otros orígenes', await h.csp_bloquea())
        check('sin librerías externas', 'cdnjs' not in (ROOT/'index.html').read_text().split('<style>')[0])
        for prov, m in (('openai', 'gpt-5-mini'), ('gemini', 'gemini-2.5-pro'), ('anthropic', 'claude-sonnet-4-5')):
            ops = await h.modelos(prov); check(f'modelos de la clave ({prov})', m in ops and '__otro' in ops)
        await p.keyboard.press('Escape'); await p.evaluate("localStorage.clear()")
        check('no faltan traducciones del HTML', await h.faltan_traducciones() == [])
        # ejemplo sin clave
        await p.click('#btnEjemplo'); await p.wait_for_timeout(300)
        check('ejemplo: fuera de la diana al principio, dentro al final', await p.evaluate("S.fin&&(()=>{const f=farm(S.caso),v=individuales(f,S.caso.pac,S.caso.eta);return !enMeta(f,metrica(f,v,S.reg1.d,S.reg1.tau))&&enMeta(f,metrica(f,v,S.reg2.d,S.reg2.tau))})()"))
        check('el ejemplo no cuenta como progreso', await p.evaluate("S.ev.length===0&&S.hist.length===0"))
        # flujo completo, los tres fármacos
        for f in ('elchecina', 'palmerina', 'tabarcimab'):
            await p.evaluate("go(1)"); await p.select_option('#selF', f); await p.fill('#inSem', 'prueba1'); await p.click('#fNuevo button')
            await p.fill('#q_cl', '999'); await p.click('form[data-q=cl] button'); check(f'{f}: respuesta errónea detectada', '✕' in await p.inner_text('#fb_cl'))
            pob = await p.evaluate("num(farm(S.caso).tv.CL,6)"); await p.fill('#q_cl', pob); await p.click('form[data-q=cl] button'); check(f'{f}: diagnostica olvidar covariables', 'covariable' in await p.inner_text('#fb_cl'), await p.inner_text('#fb_cl'))
            for q in ('cl', 'v', 'w'):
                await p.fill('#q_'+q, await p.evaluate(f"String(tareasLec().find(x=>x.id==='{q}').v.toPrecision(4)).replace('.',',')")); await p.click(f'form[data-q={q}] button')
            check(f'{f}: las tres transcripciones correctas', all(['✓' in await p.inner_text('#fb_'+q) for q in ('cl', 'v', 'w')]))
            check(f'{f}: solo cuenta el primer intento', await p.evaluate(f"S.ev.filter(e=>e.k==='lec-cl|{f}|PRUEBA1').map(e=>e.ok).join()") == 'false')
            await p.click('[data-sh="1"]'); await p.click('#navNext')
            m = await p.evaluate("(()=>{const f=farm(S.caso);return mejorPauta(f,tipicos(f,S.caso.pac))})()")
            await p.select_option('#simD', str(m['d'])); await p.select_option('#simT', str(m['tau'])); await p.click('#btnSim'); await p.wait_for_timeout(150)
            if f == 'palmerina': await p.wait_for_timeout(4500); await h.shot(str(CAP/'sim.png'))
            await p.click('#btnUsa'); await p.check('#bayBox input[value=pico]'); await p.click('#btnMide')
            await p.focus('#man0'); [await p.keyboard.press('ArrowRight') for _ in range(5)]; check(f'{f}: el control manual funciona con teclado', abs(await p.evaluate("S.man[0]")-.05) < 1e-9)
            await p.click('#btnMap'); await p.click('[data-qs="0"]'); await p.focus('#sK'); [await p.keyboard.press('ArrowRight') for _ in range(8)]
            check(f'{f}: con más error residual el CL va hacia la población', await p.evaluate("(()=>{const f=farm(S.caso),tp=tipicos(f,S.caso.pac).CL;return Math.abs(Math.log(calculaMAP({sigma:S.ks}).p.CL/tp))<=Math.abs(Math.log(S.map.p.CL/tp))+1e-6&&S.ks===4})()"))
            await p.click('#navNext'); b = await p.evaluate("mejorPauta(farm(S.caso),S.map.p)"); await p.select_option('#dosD', str(b['d'])); await p.select_option('#dosT', str(b['tau']))
            await p.fill('#inCss', await p.evaluate("(()=>{const f=farm(S.caso),r=S.reg2,c=S.map.p.CL;return String((f.meta.tipo==='auc24'?auc24(S.map.p,r.d,r.tau):r.d/c/r.tau).toPrecision(4))})()")); await p.click('#fCss button'); check(f'{f}: cálculo de exposición', '✓' in await p.inner_text('#fbCss'))
            await p.click('#btnAdm'); await p.wait_for_timeout(500); check(f'{f}: desenlace con valores verdaderos', await p.locator('#gFin svg').count() == 1)
        await p.click('#btnAdm'); check('administrar dos veces no duplica el caso', await p.evaluate("S.hist.length") == 3)
        await h.descarga('#btnWord', '/tmp/c.docx'); await h.descarga('#btnR', '/tmp/c.R'); import docx
        tx = '\n'.join(q.text for q in docx.Document('/tmp/c.docx').paragraphs); check('Word legible', 'PRUEBA1' in tx and 'Tabarcimab' in tx); check('código R con los niveles', 'optim(' in open('/tmp/c.R').read())
        # validación
        for e in ('ninguno', 'sincov', 'unidades', 'invertida', 'estructura'):
            for f in ('elchecina', 'palmerina', 'tabarcimab'):
                await p.evaluate(f"S.val={{tab:'a',a:{{f:'{f}',err:'{e}',hip:null,n:0}},b:{{f:'{f}',sem:'Q',esc:'sesgado',resp:null}}}};go(5)"); await p.click(f'[data-h={e}]'); r = await p.inner_text('#valFb')
                enc = e == 'ninguno' or await p.evaluate("(()=>{const s=GR.gTr.cf.series;return Math.max(...s[0].y.map((v,i)=>Math.abs(v-s[2].y[i])))/Math.max(...s[0].y)<1e-9})()")
                if not ('✓' in r and enc): check(f'transcripción {e}/{f}', False, r)
        check('transcripción: los 15 diagnósticos correctos hacen coincidir las curvas', True)
        await p.evaluate("S.val.a={f:'elchecina',err:'sincov',hip:null,n:0};go(5)"); await p.click('[data-h=unidades]'); check('diagnóstico equivocado se rechaza', '✕' in await p.inner_text('#valFb')); await p.wait_for_timeout(4000); await h.shot(str(CAP/'trans.png'))
        await p.focus('#vt_a'); await p.keyboard.press('ArrowRight'); check('pestañas con flechas', await p.evaluate("S.val.tab") == 'b'); await p.click('[data-v=valido]'); check('VPC: conclusión errónea', '✕' in await p.inner_text('#valFb')); await p.click('[data-v=sesgado]'); check('VPC: conclusión correcta', '✓' in await p.inner_text('#valFb')); await h.shot(str(CAP/'vpc.png'))
        # PKPD
        for m in ('emax', 'sigm', 'ce', 'indir'):
            await p.evaluate("go(6)"); await p.click('#pd_'+m); await p.click('#pdBox [data-p="0"]'); check(f'PKPD {m}', '✓' in await p.inner_text('#pdFb') and await p.locator('#gPD2 svg').count() == 1)
            await p.evaluate(f"S.ret={{m:'{m}',a:1,b:1,resp:null}}"); await p.click('#pd_reto'); await p.click(f'[data-r={m}]'); check(f'reto {m}', '✓' in await p.inner_text('#retFb'))
        await h.shot(str(CAP/'reto.png'))
        # práctica: 40 respuestas adaptativas, alternando acierto y fallo
        await p.evaluate("S.pr=null;go(7)")
        for i in range(40):
            if await p.locator('#inG').count():
                v = await p.evaluate("(()=>{const g=problema(S.pr.id,S.pr.sem);return String(+g.v.toPrecision(5))})()"); await p.fill('#inG', v if i % 2 else '-777')
            else: await p.click('#praBox [data-o="%d"]' % (0 if i % 2 else 2))
            await p.click('#cf%d' % (i % 3 + 1)); await p.click('#btnComp'); ok = '✓' in await p.inner_text('#praBox [role=status]')
            if ok != bool(i % 2): check(f'corrección {i}', False, await p.evaluate("S.pr.id"))
            if i == 3: await p.wait_for_timeout(200); await h.shot(str(CAP/'prac.png'))
            await p.click('#btnSig')
        ids = await p.evaluate("S.ev.filter(e=>e.c).map(e=>e.id)"); check('la práctica recorre las 6 unidades y no usa las reservadas', await p.evaluate("new Set(S.ev.filter(e=>e.c).map(e=>e.u)).size") == 6 and not [i for i in ids if i[-1] in 'cd' and i[0] != 'g'], ids)
        for modo, n in (('pre', 7), ('post', 10)):
            await p.click(f'[data-m={modo}]')
            for i in range(12):
                await p.click('#praBox [data-o="%d"]' % (0 if i < n else 1)); await p.click('#exS' if i < 11 else '#exF')
            check(f'{modo}: {n}/12', await p.evaluate(f"S.{modo}.ok") == n)
        check('la prueba final no enseña respuestas', await p.locator('#praBox .po-op').count() == 0)
        await p.click('[data-m=post]'); check('la prueba final no se repite', await p.evaluate("S.pr.fin") is True)
        await p.evaluate("go(8)"); check('ganancia normalizada = 3/5', '0,6' in await p.inner_text('#progBox')); await p.wait_for_timeout(4300); await h.shot(str(CAP/'prog.png'))
        await p.fill('#inAlias', 'zorro7'); await h.descarga('#btnExp', '/tmp/p.json'); await h.descarga('#btnCsv', '/tmp/p.csv'); j = json.load(open('/tmp/p.json')); check('JSON de progreso', j['alias'] == 'zorro7' and j['post']['ok'] == 10 and len(j['eventos']) > 60); check('CSV con BOM y ;', open('/tmp/p.csv', 'rb').read(3) == b'\xef\xbb\xbf' and ';' in open('/tmp/p.csv', encoding='utf-8-sig').readline())
        # profesorado
        open('/tmp/malo.json', 'w').write('{"x":1}'); await p.evaluate("go(11)"); await p.set_input_files('#agF', ['/tmp/p.json', '/tmp/p.json', '/tmp/malo.json']); await p.wait_for_timeout(300); tx = await p.inner_text('#agR'); check('panel: agrega y rechaza el ajeno', 'malo.json' in tx and 'zorro7' not in tx and await p.evaluate("AGR.length") == 2)
        await p.click('#fPC button'); check('solución de un caso por código', 'caso=CLASE1' in await p.inner_text('#pcU')); await h.shot(str(CAP/'prof.png'))
        await h.descarga('#btnGift', '/tmp/b.gift'); g = open('/tmp/b.gift').read(); check('GIFT: 42 preguntas, una correcta cada una', len(re.findall(r'^::', g, re.M)) == 42 and len(re.findall(r'^=', g, re.M)) == 42 and len(re.findall(r'^~', g, re.M)) == 126)
        # tutor
        await p.evaluate("localStorage.setItem('ia_openai_key','sk-test');localStorage.setItem(APP+'_prov','openai');empiezaCaso('ZETA','elchecina');S.tut.tema='caso';go(9)"); MODO['fuga'] = await p.evaluate("num(individuales(farm(S.caso),S.caso.pac,S.caso.eta).CL)")
        await p.fill('#inTut', 'No sé por dónde empezar. Escríbeme a ana@umh.es'); await p.click('#btnTut'); await p.wait_for_selector('#mEnvio.on'); check('aviso previo con muestra enmascarada', 'ana@umh.es' not in await p.inner_text('#envioTxt') and '[CORREO]' in await p.inner_text('#envioTxt'))
        await p.check('#envioOk'); await p.click('#envioSi'); await h.esp("S.tut.chat.length===2"); r = await p.evaluate("S.tut.chat[1]"); check('el filtro quita la frase con la solución', MODO['fuga'] not in r['c'] and r['q'] == 1 and 'valle' in r['c'], r)
        env = h.seen[-1]['system'] + h.seen[-1]['user']; check('no se envían la solución ni el correo', MODO['fuga'] not in env and 'ana@umh.es' not in env)
        await p.click('#tt_ens'); await p.fill('#inEns', 'El CV describe cuánto cambia el aclaramiento entre unas personas y otras, mientras que lo otro es precisión.'); await p.click('#btnEns'); await h.esp("S.tut.ev"); check('Enseña a la IA: la cita inventada no cuenta', await p.evaluate("S.tut.ev.k.map(x=>x.ok).join()") == 'true,false,false'); await h.shot(str(CAP/'ens.png'))
        h.reply = lambda *a: asyncio.sleep(0, ('err', 429, '{"error":{"code":"insufficient_quota","message":"You exceeded your current quota"}}')); await h.idioma('pt'); await p.click('#btnEns'); await p.wait_for_timeout(1500); check('error de saldo en portugués', 'não tem saldo' in await p.inner_text('#ensEst')); await h.idioma('es')
        # persistencia
        await p.evaluate("guardaYa()"); n = await p.evaluate("S.ev.length"); await p.reload(); await p.wait_for_timeout(700); check('persiste al recargar', await p.evaluate("S.ev.length") == n)
        # idiomas: ninguna clave sin traducir en todas las pantallas
        await p.evaluate("window._f=new Set();const _t=t;t=(k,...a)=>{if(LANG!=='es'&&D()[k]===undefined&&/[a-záéíóú]{3}/i.test(k))_f.add(k);return _t(k,...a)}")
        for l in ('en', 'pt'):
            await h.idioma(l); await p.evaluate("cargaEjemplo()")
            for i in range(12): await p.evaluate(f"go({i})")
            for m in ('emax', 'sigm', 'ce', 'indir', 'reto'): await p.evaluate(f"S.pd.m='{m}';S.pd.q={{emax:0,sigm:0,ce:1,indir:0}};go(6)")
            await p.evaluate("S.val.tab='b';S.val.b.resp=S.val.b.esc;go(5);S.niv=null;go(3);S.map=null;go(4);for(const g in GEN){S.pr={modo:'libre',id:g,por:'nueva',sem:'x',sel:null,txt:'1',conf:1,hecho:true};go(7)}")
        check('sin frases sin traducir al usar la app', await p.evaluate("[..._f]") == [], await p.evaluate("[..._f]"))
        await h.idioma('en'); await p.evaluate("cargaEjemplo();go(4)"); await p.wait_for_timeout(200); await h.shot(str(CAP/'en.png')); await h.idioma('es')
        # accesibilidad
        await p.emulate_media(reduced_motion='reduce'); await p.evaluate(AXE); tot = {}
        for l in ('es', 'en', 'pt'):
            await h.idioma(l); await p.evaluate("cargaEjemplo();S.qsig=0;S.pd.m='ce';S.pd.q={ce:0};S.pr=null;S.tut.modo='soc'")
            for i in range(12):
                await p.evaluate(f"go({i})"); await p.wait_for_timeout(120)
                if i in (2, 4, 11): await p.evaluate("document.querySelectorAll('.screen.on details').forEach(d=>d.open=true)")
                v = await p.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].html.slice(0,140),(v.nodes[0].any[0]||{}).message]))")
                for x in v: tot.setdefault(x[0], []).append((l, i, x[1:]))
        check('axe: 0 infracciones WCAG 2.2 A/AA en 12 pantallas × 3 idiomas', not tot, json.dumps({k: v[:3] for k, v in tot.items()}, ensure_ascii=False, indent=1))
        # sin red
        await h.idioma('es'); await h.ctx.set_offline(True); await p.evaluate("empiezaCaso('OFF','palmerina');S.pr=null;go(7)"); await p.click('#cf2'); await p.evaluate("cargaEjemplo();go(4)"); check('sin red: práctica y laboratorio funcionan', await p.locator('#gFin svg').count() == 1); await h.ctx.set_offline(False)
        check('sin errores de página', not h.errors, h.errors)
        for l in ('es', 'en', 'pt'):
            malas = [i for i in range(12) if await h.desborde_movil(f"localStorage.setItem(APP+'_lang','{l}');initI18n();cargaEjemplo();S.qsig=0;S.pd.q={{emax:0}};go({i})")]; check(f'sin desborde en móvil ({l})', not malas, malas)
        # gama baja y capturas móviles
        c = await h.browser.new_context(viewport={'width': 390, 'height': 800}, device_scale_factor=2); await c.route('**/*', h._route); g = await c.new_page(); cdp = await c.new_cdp_session(g); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4}); await g.goto((ROOT/'index.html').as_uri()); await g.wait_for_selector('#cardGuia .po-ub'); ms = await g.evaluate("performance.now()"); check('CPU ×4: portada útil en menos de 3 s', ms < 3000, f'· {ms:.0f} ms')
        await g.evaluate("cargaEjemplo();go(2)"); t = await g.evaluate("(()=>{const a=performance.now();resSim();return performance.now()-a})()"); check('CPU ×4: simular tarda menos de 2 s', t < 2000, f'· {t:.0f} ms')
        for i in (0, 3, 4): await g.evaluate(f"go({i})"); await g.wait_for_timeout(500); await g.screenshot(path=str(CAP/f'mov{i}.png'), full_page=True)
        u = (ROOT/'index.html').as_uri() + '?caso=clase1&f=palmerina'; await p.goto(u); await p.wait_for_timeout(500); check('enlace con caso', await p.evaluate("S.caso.semilla+S.caso.f+step") == 'CLASE1palmerina1')
    print(sum(res), 'de', len(res)); sys.exit(0 if all(res) else 1)
asyncio.run(main())

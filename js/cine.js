/* BLUES · cine (24-dic-2026, Iago: «publica… mantén las interacciones como hasta ahora»)
   Las láminas dejan de estar quietas: encima de cada <img> se pone SU vídeo en bucle (cine/dN/<lámina>.mp4, mismo encuadre, personajes
   quietos; se mueven humo, luz, agua, nubes, trenes…), y entre algunos planos entra un PLANO DE CONTEXTO (cine/dN/ctx_*.mp4 con su sonido).
   - No cambia ni un plano, ni su número, ni una interacción: el avance, la campana y «Qué suma» siguen igual. El plano de contexto es un
     prólogo del plano al que llega (B.CINE.ctx, data/cine.js); solo sale al avanzar de forma natural, no con ← → ni con los puntos.
   - Todo se baja en la precarga del acto y se sirve desde la memoria; además queda guardado en el navegador (Cache Storage), así que la
     segunda vez no se vuelve a descargar.
   - Red de seguridad: si el vídeo no puede o el ordenador no da abasto, se quitan los vídeos y vuelve la lámina con los efectos de antes
     (js/vida.js); la próxima vez se prueba en 720p y, si tampoco, se queda como antes. Quitarlo a mano: ?cine=0 (y ?cine=1 lo repone).
   - Deshacer del todo: quitar de index.html js/cine.js y data/cine.js (el motor sigue funcionando sin ellos). */
'use strict';
(function (B) {
  const C = B.cine = {}, D = B.CINE || { lam: {}, ctx: {}, marcha: {}, una: {} };
  const K = 'lm_blues_cine', DIAS = 30 * 864e5;
  const lee = () => { try { return JSON.parse(localStorage.getItem(K) || 'null') || {}; } catch (e) { return {}; } };
  const pone = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { } };
  let on = true, est = lee();
  try {
    if (/[?&]cine=1/.test(location.search)) { est = {}; pone(est); }
    if (/[?&]cine=0/.test(location.search)) on = false;
    if (est.t && Date.now() - est.t > DIAS) { est = {}; pone(est); }
    if (est.modo === 'no') on = false;
    const v = document.createElement('video');
    if (!v.canPlayType || !v.canPlayType('video/mp4; codecs="avc1.640028"')) on = false;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) on = false;
    if (navigator.connection && (navigator.connection.saveData || navigator.connection.type === 'cellular')) on = false;   // con datos del móvil, las láminas de siempre
  } catch (e) { }
  C.activo = () => on;

  /* qué vídeo le toca a cada lámina: 1080p; en móvil (o si este ordenador ya se quedó corto) 720p */
  const movil = () => Math.min(screen.width || 9999, screen.height || 9999) < 500;
  const menor = () => est.modo === '720' || movil() || !!(B.motor && B.motor.pequena && B.motor.pequena());
  const talla = r => { if (!r) return null; const p = r.replace(/^(cine\/[^/]+\/)/, '$1720/'); return menor() && B.existe(p) ? p : B.existe(r) ? r : null; };
  const deLamina = r => on ? talla(D.lam[String(r || '').replace('/1280/', '/')]) : null;
  C.deLamina = deLamina;
  C.tiene = r => { const u = deLamina(r); return !!(u && B.vid[u]); };

  C.portada = () => on ? talla('cine/portada/travesia.mp4') : null;

  /* lo que hay que bajar con el acto */
  C.recursos = function (laminas, planos) {
    if (!on) return [];
    const r = []; laminas.forEach(x => { const u = deLamina(x); if (u) r.push(u); });
    planos.forEach(p => { const x = D.ctx[p.id]; if (x) { x.clips.forEach(k => r.push(talla(k[0]))); if (x.son) r.push(x.son); } if (D.son && D.son[p.id]) r.push(D.son[p.id].src); });
    return r.filter(Boolean);
  };

  function cinta(url, bucle) {
    const v = document.createElement('video');
    v.className = 'cinta'; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = !!bucle; v.preload = 'auto';
    v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
    v.src = url; return v;
  }
  const anda = v => { v._quieta = false; if (B.pausado) return; const p = v.play(); if (p && p.catch) p.catch(() => { }); };
  const suelta = v => { if (!v) return; try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { } v.remove(); };
  /* avisa cuando el primer fotograma ya está pintado */
  const alPintar = (v, fn) => { let h = false; const ya = () => { if (h) return; h = true; fn(); }; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(ya); v.addEventListener('playing', () => setTimeout(ya, 60), { once: true }); };

  /* ── la lámina que se ve, con su vídeo encima ── */
  const pos = {};   // por dónde iba cada bucle (al volver a una lámina, sigue)
  C.ve = function (pl) {
    if (!pl || !pl._kb) return;
    const im = pl._kb.querySelector('.lam.var.on') || pl._kb.querySelector('.lam.maestra');
    const r = im && im.dataset ? im.dataset.r : null, u = r ? deLamina(r) : null, url = u && B.vid[u], act = pl._cinta;
    if (act && act._r === r) return;
    if (act) { if (act.duration) pos[act._r] = act.currentTime; act.style.transition = 'none'; act.style.opacity = 0; const a = act; setTimeout(() => suelta(a), 60); pl._cinta = null; }
    const nom = String(r || '').split('/').pop().replace('.webp', '');
    pl.classList.toggle('cine-tren', !!url && !!D.marcha[nom] && !(D.quieto || {})[pl.dataset.p]);   // «quieto»: el estor de la ventanilla se dibuja encima y tiene que casar
    if (!url) return;
    const una = !!D.una[nom], v = cinta(url, !una); v._r = r; v._t0 = performance.now();
    if (pos[r] && !(una && D.una[nom] > 0)) v.addEventListener('loadedmetadata', () => { try { v.currentTime = una ? Math.min(pos[r], v.duration - .05) : pos[r] % v.duration; } catch (e) { } }, { once: true });
    im.insertAdjacentElement('afterend', v); pl._cinta = v;
    const sale = () => { if (pl._cinta === v) v.classList.add('on'); };
    alPintar(v, sale);
    v.addEventListener('error', () => { if (pl._cinta === v) { suelta(v); pl._cinta = null; } });
    /* «una»: vídeo que no se repite (el segundo tren del acto 2). Espera esos segundos en su primer fotograma y luego corre una vez */
    if (una && D.una[nom] > 0) { v._quieta = true; v.classList.add('ya'); B.espera(D.una[nom]).then(() => { if (pl._cinta === v && v.isConnected) anda(v); }); }
    else anda(v);
  };

  /* ── plano de contexto: prólogo del plano al que se llega ── */
  C.contexto = async function (p, c, api) {
    const x = on && D.ctx[p.id]; if (!x) return 0;
    const urls = x.clips.map(k => B.vid[talla(k[0])]); if (urls.some(u => !u)) return 0;
    const el = B.el('div', 'plano ctx-cine'), vs = urls.map((u, i) => { const v = cinta(u, false); v._quieta = true; if (i === 0) v.classList.add('ya'); el.appendChild(v); return v; });
    let cart = null;
    if (x.cartel) { cart = B.el('div', 'ctx-cartel'); cart.textContent = x.cartel[0]; cart.style.left = (x.cartel[1] / 19.2) + '%'; cart.style.top = (x.cartel[2] / 10.8) + '%'; cart.style.fontSize = 'calc(var(--u)*' + (x.cartel[3] / 19.2).toFixed(3) + ')'; el.appendChild(cart); }
    /* el sonido manda: el del plano de contexto entra ya, y el del plano siguiente entra un poco antes que su imagen */
    B.ambiente([]); B.musica(null);
    const son = x.son && B.buf[x.son] ? B.suena(x.son, { bus: B.bus.amb, vol: x.vol || .8, fade: .3, grupo: 'ctx' }) : null;
    let fin = false; const calla = f => { if (fin) return; fin = true; if (son) son.parar(f); };
    c.alMorir.push(() => calla(.35));
    anda(vs[0]);
    await Promise.race([new Promise(r => alPintar(vs[0], r)), new Promise(r => setTimeout(r, 700))]);
    if (c.muerto) { el.remove(); return 0; }
    api.monta(el);
    if (cart) B.espera(.9, c).then(ok => { if (ok) cart.classList.add('on'); });
    const total = x.clips.reduce((a, k) => a + k[1], 0), ANT = Math.min(.9, total / 4);
    let seguir = true;
    for (let i = 0; i < vs.length && seguir; i++) {
      if (i) { anda(vs[i]); vs[i].classList.add('ya'); }
      const ult = i === vs.length - 1;
      seguir = await api.espera(x.clips[i][1] - (ult ? ANT : 0), c); if (c.muerto) return 0;
      if (seguir === 'salta') break;
    }
    if (cart) cart.classList.remove('on');
    B.ambiente(p.amb || []); B.musica(p.mus || null);
    if (seguir !== 'salta') { await api.espera(ANT, c); if (c.muerto) return 0; }
    calla(1.1);
    return x.pre || 1.3;
  };

  /* detrás de un cristal desenfocado (la lata) el vídeo se queda quieto: desenfocar un vídeo en marcha cuesta mucho a un ordenador justo */
  C.quieta = function (ctl) {
    const pl = document.querySelector('#pelicula .plano.on'), v = pl && pl._cinta; if (!v) return;
    setTimeout(() => { if (ctl.muerto || pl._cinta !== v) return; v._quieta = true; try { v.pause(); } catch (e) { } }, 500);
    ctl.alMorir.push(() => { if (v._quieta && pl._cinta === v) anda(v); });
  };

  /* sonido propio de un plano (p. ej. el segundo tren que llega y frena en la estación del acto 2) */
  C.sonido = function (p, c) {
    const s = on && D.son && D.son[p.id]; if (!s || !B.buf[s.src]) return;
    const h = B.suena(s.src, { bus: B.bus.amb, vol: s.vol, fade: .4, grupo: 'ctx' }); c.alMorir.push(() => h.parar(1.2));
  };

  /* ── ¿puede este ordenador? se mira cuántos fotogramas se pierden; si va mal un buen rato, fuera vídeos ── */
  let mal = 0, ant = null;
  setInterval(() => {
    if (!on || B.pausado || document.hidden) { ant = null; return; }
    const pl = document.querySelector('#pelicula .plano.on:last-child'), v = pl && (pl._cinta || pl.querySelector('.cinta.ya'));
    if (!v || v.paused || v.ended || v.readyState < 2 || !v.getVideoPlaybackQuality) { ant = null; return; }
    const q = v.getVideoPlaybackQuality(), t = performance.now();
    if (!ant || ant.v !== v) { ant = { v, t, n: q.totalVideoFrames, d: q.droppedVideoFrames, c: v.currentTime }; return; }
    if (t - ant.t < 3000) return;
    const n = q.totalVideoFrames - ant.n, d = q.droppedVideoFrames - ant.d, s = (t - ant.t) / 1000, buenos = (n - d) / s;
    mal = buenos < 14 ? mal + 1 : Math.max(0, mal - 1);
    ant = { v, t, n: q.totalVideoFrames, d: q.droppedVideoFrames, c: v.currentTime };
    if (mal >= 4) C.apaga('lento (' + buenos.toFixed(1) + ' cuadros por segundo)');
  }, 1000);
  C.apaga = function (porque) {
    if (!on) return; on = false;
    est = { modo: est.modo === '720' || menor() ? 'no' : '720', t: Date.now(), porque }; pone(est);
    console.info('Blues · cine apagado: ' + porque + '. Próxima vez: ' + est.modo);
    B.$$('#pelicula .cinta').forEach(v => { if (!v.closest('.ctx-cine')) suelta(v); });
    if (B.motor && B.motor.sinCine) B.motor.sinCine();
  };
})(window.BLUES);

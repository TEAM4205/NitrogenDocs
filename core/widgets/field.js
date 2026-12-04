// @field — campo VEX de 144x144 in para dibujar y probar autónomos.
// Ejes iguales que geo.cpp: origen al centro, X a la derecha, Y hacia arriba,
// heading en grados, horario positivo, 0 = mirando a +Y.
(() => {
  const COLORES = { rojo: '#d1242f', azul: '#2f6fd6', amarillo: '#e3b341', verde: '#2da44e', gris: '#8c959f', negro: '#24292f', blanco: '#f6f8fa' };
  const rad = g => g * Math.PI / 180;

  // Guion de autónomo -> pasos {dur (s), de, a} con poses {x, y, h}.
  // shortcut: velocidad constante, sin rampas ni derrape; si hace falta tiempo realista, meter un perfil trapezoidal aquí.
  function plan(inicio, guion, vel, vgiro) {
    const pasos = [];
    let p = { x: inicio.x, y: inicio.y, h: inicio.h };
    const girar = d => { if (!d) return; const a = { ...p, h: p.h + d }; pasos.push({ dur: Math.abs(d) / vgiro, de: p, a }); p = a; };
    const avanzar = d => { const a = { ...p, x: p.x + d * Math.sin(rad(p.h)), y: p.y + d * Math.cos(rad(p.h)) }; pasos.push({ dur: Math.abs(d) / vel, de: p, a }); p = a; };
    const corto = h => ((h - p.h) % 360 + 540) % 360 - 180; // giro más corto hasta el heading h
    guion.split('\n').forEach((linea, i) => {
      const [cmd, ...args] = linea.replace(/\/\/.*/, '').trim().split(/\s+/);
      const v = args.map(Number);
      if (!cmd) return;
      if (v.some(Number.isNaN)) throw Error(`Línea ${i + 1}: "${linea.trim()}" tiene números inválidos`);
      const pide = n => { if (v.length < n) throw Error(`Línea ${i + 1}: ${cmd} necesita ${n} número(s)`); };
      if (cmd === 'avanzar') { pide(1); avanzar(v[0]); }
      else if (cmd === 'girar') { pide(1); girar(v[0]); }
      else if (cmd === 'apuntar') { pide(1); girar(corto(v[0])); }
      else if (cmd === 'ir' || cmd === 'ir_atras') {
        pide(2);
        const dx = v[0] - p.x, dy = v[1] - p.y, atras = cmd === 'ir_atras';
        if (dx || dy) {
          girar(corto(Math.atan2(dx, dy) * 180 / Math.PI + (atras ? 180 : 0)));
          avanzar(Math.hypot(dx, dy) * (atras ? -1 : 1));
        }
      }
      else if (cmd === 'esperar') { pide(1); pasos.push({ dur: v[0] / 1000, de: p, a: p }); }
      else throw Error(`Línea ${i + 1}: comando desconocido "${cmd}"`);
    });
    return pasos;
  }

  function pose(inicio, pasos, t) {
    for (const s of pasos) {
      if (t < s.dur) {
        const k = t / s.dur;
        return { x: s.de.x + (s.a.x - s.de.x) * k, y: s.de.y + (s.a.y - s.de.y) * k, h: s.de.h + (s.a.h - s.de.h) * k };
      }
      t -= s.dur;
    }
    return pasos.length ? pasos[pasos.length - 1].a : inicio;
  }

  async function field(el, cfg) {
    if (typeof cfg !== 'object') throw Error('el cuerpo del bloque debe ser JSON');
    cfg = { campo: 'override', ...cfg }; // La pista de la temporada por defecto; "campo": false = campo vacío
    if (cfg.campo) {
      const r = await fetch(Nitro.core + 'widgets/campos/' + cfg.campo + '.json');
      if (!r.ok) throw Error(`no existe widgets/campos/${cfg.campo}.json`);
      const base = await r.json();
      cfg = { ...base, ...cfg, robot: { ...base.robot, ...cfg.robot }, elementos: [...(base.elementos || []), ...(cfg.elementos || [])] };
    }
    const R = { x: 0, y: 0, h: 0, ancho: 15, largo: 15, color: 'rojo', ...cfg.robot };
    const vel = cfg.vel || 50, vgiro = cfg.giro || 270;

    const cv = Nitro.el('canvas', { class: 'w-field', role: 'img', 'aria-label': 'Campo VEX con la ruta del autónomo' });
    const ctx = cv.getContext('2d');
    const ta = Nitro.editor([].concat(cfg.auton || []).join('\n'), 8);
    const err = Nitro.el('div', { class: 'w-error', hidden: true });
    const info = Nitro.el('div', { class: 'w-info' }), cursor = Nitro.el('div', { class: 'w-info' }, 'Clic en el campo agrega «ir x y»');
    let pasos = [], total = 0, t = 0, run = 0;

    function replan() {
      try { pasos = plan(R, ta.value, vel, vgiro); err.hidden = true; }
      catch (e) { pasos = []; err.textContent = e.message; err.hidden = false; }
      total = pasos.reduce((s, p) => s + p.dur, 0);
    }

    function draw() {
      const d = devicePixelRatio, px = Math.round(cv.clientWidth * d) || 400;
      if (cv.width !== px) cv.width = cv.height = px;
      const s = px / 144, P = (x, y) => [(x + 72) * s, (72 - y) * s];

      ctx.fillStyle = Nitro.color('field');
      ctx.fillRect(0, 0, px, px);
      ctx.strokeStyle = Nitro.color('line');
      ctx.lineWidth = d;
      ctx.beginPath();
      for (let i = 24; i < 144; i += 24) { ctx.moveTo(i * s, 0); ctx.lineTo(i * s, px); ctx.moveTo(0, i * s); ctx.lineTo(px, i * s); }
      ctx.stroke();
      ctx.lineWidth = 3 * d;
      ctx.strokeRect(0, 0, px, px);

      const col = c => COLORES[c] || c;
      for (const e of cfg.elementos || []) {
        ctx.fillStyle = ctx.strokeStyle = col(e.color) || Nitro.color(e.texto ? 'fg' : 'muted');
        ctx.lineWidth = (e.grosor || 0.5) * s;
        const [x, y] = e.puntos ? [0, 0] : P(e.x, e.y);
        if (e.puntos) { // polígono libre: [[x, y], ...]
          ctx.beginPath();
          for (const q of e.puntos) ctx.lineTo(...P(q[0], q[1]));
          ctx.closePath();
          e.contorno ? ctx.stroke() : ctx.fill();
        } else if (e.lados) { // polígono regular (octágono de los goals): r = distancia a los vértices
          ctx.beginPath();
          for (let i = 0; i < e.lados; i++) {
            const a = (i + 0.5) * 2 * Math.PI / e.lados;
            ctx.lineTo(x + Math.cos(a) * e.r * s, y + Math.sin(a) * e.r * s);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = Nitro.color('fg');
          ctx.stroke();
        } else if (e.x2 !== undefined) {
          const [x2, y2] = P(e.x2, e.y2);
          ctx.lineWidth = (e.grosor || 1) * s;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
        } else if (e.texto) {
          ctx.font = `${(e.tam || 4) * s}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(e.texto, x, y);
        } else if (e.w) {
          const h = e.h || e.w;
          ctx.fillRect(x - e.w * s / 2, y - h * s / 2, e.w * s, h * s);
        } else {
          const r = (e.r || 2) * s;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
          if (e.color2) { // pin de dos colores: mitad derecha con color2
            ctx.fillStyle = col(e.color2);
            ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2); ctx.fill();
          }
          ctx.strokeStyle = Nitro.color('fg'); ctx.lineWidth = 0.15 * s;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke();
        }
      }

      ctx.setLineDash([4 * d, 4 * d]);
      ctx.strokeStyle = Nitro.color('accent');
      ctx.lineWidth = 2 * d;
      ctx.beginPath();
      ctx.moveTo(...P(R.x, R.y));
      for (const st of pasos) ctx.lineTo(...P(st.a.x, st.a.y));
      ctx.stroke();
      ctx.setLineDash([]);

      const p = pose(R, pasos, t), w = R.ancho * s, l = R.largo * s;
      ctx.save();
      ctx.translate(...P(p.x, p.y));
      ctx.rotate(rad(p.h));
      ctx.globalAlpha = .85;
      ctx.fillStyle = COLORES[R.color] || R.color;
      ctx.fillRect(-w / 2, -l / 2, w, l);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = Nitro.color('fg');
      ctx.lineWidth = 2 * d;
      ctx.strokeRect(-w / 2, -l / 2, w, l);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -l / 2); ctx.stroke(); // línea = frente
      ctx.restore();

      const h = ((p.h % 360) + 360) % 360;
      info.textContent = `x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  h ${h.toFixed(0)}°   t ${t.toFixed(1)} / ${total.toFixed(1)} s`;
    }

    function play() {
      replan();
      const id = ++run;
      let prev = performance.now();
      t = 0;
      const tick = now => {
        if (id !== run || !cv.isConnected) return;
        t = Math.min(total, t + (now - prev) / 1000);
        prev = now;
        draw();
        if (t < total) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    function reset() { run++; replan(); t = 0; draw(); }

    const coords = e => {
      const r = cv.getBoundingClientRect();
      return [Math.round((e.clientX - r.left) / r.width * 144 - 72), Math.round(72 - (e.clientY - r.top) / r.height * 144)];
    };
    cv.addEventListener('click', e => {
      const [x, y] = coords(e);
      ta.value = (ta.value.trim() ? ta.value.trimEnd() + '\n' : '') + `ir ${x} ${y}`;
      reset();
    });
    cv.addEventListener('mousemove', e => { const [x, y] = coords(e); cursor.textContent = `cursor (${x}, ${y})`; });
    ta.addEventListener('input', reset);

    el.append(Nitro.el('div', { class: 'w-field-wrap' }, cv, Nitro.el('div', {},
      ta, err,
      Nitro.el('div', { class: 'w-row' },
        Nitro.el('button', { class: 'w-btn main', onclick: play }, '▶ Reproducir'),
        Nitro.el('button', { class: 'w-btn', onclick: reset }, '⟲ Reiniciar')),
      info, cursor,
      Nitro.el('div', { class: 'w-info' }, 'avanzar d · girar g · apuntar h · ir x y · ir_atras x y · esperar ms'),
    )));
    replan();
    new ResizeObserver(() => draw()).observe(cv);
  }

  Nitro.widget('field', Object.assign(field, { plan, pose }));
})();

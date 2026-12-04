// @lab — mini simulación escrita en JS dentro del propio .md (sin crear un widget nuevo).
// El código recibe `lab`:
//   lab.ctx, lab.canvas, lab.w (640), lab.h (320)   canvas para dibujar
//   lab.slider(nombre, min, max, valor, paso)        devuelve el valor; moverlo reinicia la simulación
//   lab.loop((dt, t) => { ... })                     anima cada frame hasta que la función devuelva false
//   lab.texto(str)                                   escribe debajo del canvas
//   lab.color('accent')                              color del tema (fg, muted, line, soft, accent...)
Nitro.widget('lab', (el, cfg, raw) => {
  const W = 640, H = 320, vals = {}, hechos = {};
  const cv = Nitro.el('canvas', { class: 'w-lab', width: W, height: H }), ctx = cv.getContext('2d');
  const ctrls = Nitro.el('div', { class: 'w-row' }), out = Nitro.el('pre', { class: 'w-out', hidden: true });
  let run = 0;

  function start() {
    const id = ++run;
    out.hidden = true;
    out.textContent = '';
    ctx.reset?.();
    ctx.clearRect(0, 0, W, H);
    const lab = {
      canvas: cv, ctx, w: W, h: H, color: Nitro.color,
      texto(s) { out.hidden = false; out.textContent += s + '\n'; },
      slider(n, min, max, v, paso = (max - min) / 100) {
        vals[n] ??= v;
        if (!hechos[n]) {
          const o = Nitro.el('output', {}, vals[n]);
          ctrls.append(Nitro.el('label', {}, n, Nitro.el('input', {
            type: 'range', min, max, step: paso, value: vals[n],
            oninput: e => { vals[n] = +e.target.value; o.value = vals[n]; start(); },
          }), o));
          hechos[n] = true;
        }
        return vals[n];
      },
      loop(fn) {
        let prev = performance.now(), t = 0;
        const tick = now => {
          if (id !== run || !cv.isConnected) return;
          const dt = Math.min(0.05, (now - prev) / 1000);
          prev = now;
          t += dt;
          try { if (fn(dt, t) === false) return; } catch (e) { lab.texto('Error: ' + e.message); return; }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
    };
    try { new Function('lab', raw)(lab); } catch (e) { lab.texto('Error: ' + e.message); }
  }

  el.append(cv, ctrls, out,
    Nitro.el('div', { class: 'w-row' }, Nitro.el('button', { class: 'w-btn', onclick: start }, '⟲ Reiniciar')),
    Nitro.el('details', {}, Nitro.el('summary', {}, 'Ver código'), Nitro.el('pre', {}, Nitro.el('code', {}, raw))));
  start();
});

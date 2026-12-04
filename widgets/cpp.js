// @cpp — editor + intérprete de C++ en el navegador (JSCPP).
// Soporta C++ básico (iostream, cmath, funciones, arrays, structs); no PROS ni plantillas complejas.
const JSCPP_URL = 'https://cdn.jsdelivr.net/npm/JSCPP@2.0.6/dist/JSCPP.es5.min.js';

Nitro.widget('cpp', (el, cfg, raw) => {
  const codigo = typeof cfg === 'object' ? cfg.codigo : raw;
  const ta = Nitro.editor(codigo);
  const entrada = Nitro.el('textarea', { class: 'w-code', rows: 2, placeholder: 'Entrada (cin), opcional', value: (typeof cfg === 'object' && cfg.entrada) || '' });
  const salida = Nitro.el('pre', { class: 'w-out', hidden: true });

  async function ejecutar() {
    salida.hidden = false;
    salida.textContent = 'Ejecutando…';
    let out = '';
    try {
      await Nitro.script(JSCPP_URL);
      const code = JSCPP.run(ta.value, entrada.value, { stdio: { write: s => { out += s; } }, maxTimeout: 3000 });
      out += `\n[terminó con código ${code}]`;
    } catch (e) {
      out += '\n[error] ' + (e.message || e);
    }
    salida.textContent = out;
  }

  el.append(ta, entrada, Nitro.el('div', { class: 'w-row' }, Nitro.el('button', { class: 'w-btn main', onclick: ejecutar }, '▶ Ejecutar')), salida);
});

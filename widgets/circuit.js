// @circuit — simulador de circuitos de Falstad. Cuerpo = texto de "File > Export As > Text" en falstad.com/circuit.
// Opcional como JSON: { "texto": "...", "alto": 420 }.
Nitro.widget('circuit', (el, cfg, raw) => {
  const texto = typeof cfg === 'object' ? cfg.texto : raw;
  el.append(Nitro.el('iframe', {
    class: 'embed', loading: 'lazy', title: 'Simulador de circuitos',
    style: `height:${cfg.alto || 420}px`,
    src: 'https://www.falstad.com/circuit/circuitjs.html?cct=' + encodeURIComponent(texto),
  }));
});

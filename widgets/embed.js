// @embed — incrusta cualquier página https (Wokwi, Desmos, YouTube, GeoGebra...).
// Cuerpo = la URL, o JSON: { "url": "https://...", "alto": 400 }.
Nitro.widget('embed', (el, cfg, raw) => {
  const url = (typeof cfg === 'object' ? cfg.url : raw).trim();
  if (!url.startsWith('https://')) throw Error('la URL debe empezar con https://');
  el.append(Nitro.el('iframe', { class: 'embed', loading: 'lazy', allowFullscreen: true, title: url, style: `height:${cfg.alto || 400}px`, src: url }));
});

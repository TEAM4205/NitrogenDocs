// Nitrogen Docs — core. Sin build: servir documentation/ y abrir /core/ (ver core/guia.md).
// Páginas = archivos .md (rutas relativas a documentation/), menú = core/nav.json,
// widgets = bloques ```@nombre que cargan core/widgets/nombre.js la primera vez que aparecen,
// niveles = párrafos "@nov ..." / "@dev ..." y bloques "::: nov" / "::: dev" (se muestra uno según el interruptor).
(() => {
  const CORE = new URL('.', document.currentScript.src).href;
  const ROOT = CORE; // core.js vive en la raíz del repo, así que ROOT incluye /NitrogenDocs/
  const MERMAID = 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const scripts = {};
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  };

  // API pública para los widgets.
  const Nitro = window.Nitro = {
    core: CORE,
    widgets: {},
    widget(name, fn) { Nitro.widgets[name] = fn; },
    // Carga un <script> una sola vez.
    script(src) {
      return scripts[src] ??= new Promise((ok, fail) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = ok;
        s.onerror = () => { delete scripts[src]; fail(Error('no se pudo cargar ' + src)); };
        document.head.append(s);
      });
    },
    // Nitro.el('button', { class: 'w-btn', onclick: fn }, 'texto', otroNodo)
    el(tag, attrs = {}, ...kids) {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) {
        if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else if (k in e) e[k] = v;
        else e.setAttribute(k, v);
      }
      e.append(...kids);
      return e;
    },
    // Color del tema actual: Nitro.color('accent'), 'fg', 'muted', 'line', 'soft', 'field'...
    color: token => getComputedStyle(document.body).getPropertyValue('--' + token).trim(),
    dark: () => matchMedia('(prefers-color-scheme: dark)').matches,
    // <textarea> para código: Tab mete 4 espacios, Esc suelta el foco (para salir con el teclado).
    editor(code, rows) {
      const t = Nitro.el('textarea', { class: 'w-code', spellcheck: false, rows: rows || Math.min(20, code.split('\n').length + 1), value: code });
      t.addEventListener('keydown', e => {
        if (e.key === 'Escape') t.blur();
        else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); t.setRangeText('    ', t.selectionStart, t.selectionEnd, 'end'); }
      });
      return t;
    },
  };

  marked.use({
    gfm: true,
    renderer: {
      code(code, info) {
        const lang = (info || '').trim().split(/\s+/)[0];
        if (lang === 'mermaid') return `<pre class="mermaid">${esc(code)}</pre>`;
        if (/^@[\w-]+$/.test(lang)) return `<div class="widget" data-w="${lang.slice(1)}" data-raw="${esc(code)}"><em>Cargando…</em></div>`;
        const html = lang && hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : esc(code);
        return `<pre><code class="hljs">${html}</code></pre>`;
      },
    },
  });

  const CALLOUTS = { NOTE: 'nota', NOTA: 'nota', TIP: 'consejo', CONSEJO: 'consejo', IMPORTANT: 'importante', IMPORTANTE: 'importante', WARNING: 'cuidado', CUIDADO: 'cuidado', CAUTION: 'peligro', PELIGRO: 'peligro' };
  const slug = s => s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s+/g, '-');

  // "::: nov" ... ":::" -> <div class="n-nov"> (los bloques enteros: tablas, código, listas).
  const bloques = md => md.replace(/^:::[ \t]*(nov|dev)[ \t]*$/gm, '\n<div class="n-$1">\n').replace(/^:::[ \t]*$/gm, '\n</div>\n');

  async function enhance(page) {
    const main = $('#page');

    // Enlaces: .md relativos -> navegación interna; #ancla -> ancla de esta página; externos -> pestaña nueva.
    for (const a of main.querySelectorAll('a[href]')) {
      const h = a.getAttribute('href');
      if (h.startsWith('#')) a.href = '#' + page + h;
      else if (/^[a-z][\w+.-]*:|^\/\//i.test(h)) a.target = '_blank';
      else {
        const abs = new URL(h, ROOT + page).href;
        a.href = abs.startsWith(ROOT) && /\.md(#|$)/.test(abs) ? '#' + abs.slice(ROOT.length) : abs;
      }
    }
    for (const img of main.querySelectorAll('img[src]')) img.src = new URL(img.getAttribute('src'), ROOT + page).href;

    // > [!NOTA] estilo GitHub (acepta los nombres en inglés y en español).
    for (const q of main.querySelectorAll('blockquote')) {
      const p = q.firstElementChild, m = p?.tagName === 'P' && p.innerHTML.match(/^\[!(\w+)\]\s*/);
      const tipo = m && CALLOUTS[m[1].toUpperCase()];
      if (!tipo) continue;
      p.innerHTML = p.innerHTML.slice(m[0].length);
      if (!p.innerHTML.trim()) p.remove();
      q.className = 'callout ' + tipo;
      q.prepend(Nitro.el('div', { class: 'callout-t' }, tipo[0].toUpperCase() + tipo.slice(1)));
    }

    // "@nov texto" / "@dev texto" al inicio de un párrafo o ítem: solo se ve en ese nivel.
    // Va después de los avisos para que también funcione dentro de ellos.
    for (const e of main.querySelectorAll('p, li')) {
      const m = e.innerHTML.match(/^@(nov|dev)\s+/);
      if (!m) continue;
      e.innerHTML = e.innerHTML.slice(m[0].length);
      e.classList.add('n-' + m[1]);
    }

    // Ids de títulos + índice lateral. Los h3 con forma de nombre de función se ven como firma.
    const toc = $('#toc'), used = {};
    toc.replaceChildren();
    for (const h of main.querySelectorAll('h1, h2, h3')) {
      let id = slug(h.textContent);
      if (used[id]) id += '-' + used[id]++; else used[id] = 1;
      h.id = id;
      if (h.tagName === 'H3' && /^[\w:]+$/.test(h.textContent)) h.classList.add('sig');
      if (h.tagName !== 'H1') toc.append(Nitro.el('a', { href: '#' + page + '#' + id, class: h.tagName.toLowerCase() }, h.textContent));
    }
    if (toc.children.length) toc.prepend(Nitro.el('h3', {}, 'En esta página'));
    document.title = (main.querySelector('h1')?.textContent || page) + ' · Nitrogen Docs';

    for (const pre of main.querySelectorAll('pre:has(> code)')) {
      pre.append(Nitro.el('button', { class: 'copy', onclick: e => { navigator.clipboard.writeText(pre.querySelector('code').textContent); e.target.textContent = '✓'; } }, 'Copiar'));
    }

    const diagramas = main.querySelectorAll('pre.mermaid');
    if (diagramas.length) {
      try {
        await Nitro.script(MERMAID);
        mermaid.initialize({ startOnLoad: false, theme: Nitro.dark() ? 'dark' : 'default' });
        await mermaid.run({ nodes: diagramas, suppressErrors: true });
      } catch (e) { console.error(e); }
    }

    await Promise.all([...main.querySelectorAll('.widget')].map(async el => {
      const name = el.dataset.w, raw = el.dataset.raw;
      let cfg = raw;
      try { cfg = JSON.parse(raw); } catch {}
      try {
        if (!Nitro.widgets[name]) await Nitro.script(CORE + 'widgets/' + name + '.js');
        if (!Nitro.widgets[name]) throw Error(`widgets/${name}.js no llamó a Nitro.widget('${name}', …)`);
        el.replaceChildren();
        await Nitro.widgets[name](el, cfg, raw);
      } catch (e) {
        el.replaceChildren(Nitro.el('div', { class: 'w-error' }, `@${name}: ${e.message}`));
      }
    }));
  }

  let home = '', current = null, flat = []; // flat = [{ ruta, titulo, seccion }] en el orden del menú

  // Migas de pan arriba y "Anterior / Siguiente" abajo.
  function chrome(page) {
    const i = flat.findIndex(p => p.ruta === page), me = flat[i];
    $('#crumbs').replaceChildren(...(me ? [me.seccion, '›', me.titulo] : [page]).map(t => Nitro.el('span', {}, t)));
    const pager = Nitro.el('nav', { class: 'pager', 'aria-label': 'Anterior y siguiente' });
    const link = (p, cls, txt) => pager.append(Nitro.el('a', { class: cls, href: '#' + p.ruta }, txt, Nitro.el('b', {}, p.titulo)));
    if (flat[i - 1]) link(flat[i - 1], 'prev', '« Anterior: ');
    if (flat[i + 1] && i >= 0) link(flat[i + 1], 'next', 'Siguiente: ');
    if (pager.children.length) $('#page').append(pager);
  }

  async function show() {
    const [path, anchor] = decodeURIComponent(location.hash.slice(1)).split('#');
    const page = path || home, changed = page !== current;
    document.body.classList.remove('menu');
    if (changed) {
      current = page;
      let md;
      try {
        const r = await fetch(ROOT + page, { cache: 'no-cache' });
        if (!r.ok) throw Error(r.status + ' ' + r.statusText);
        md = await r.text();
      } catch (e) {
        md = `# Página no encontrada\n\n> [!CUIDADO]\n> No se pudo abrir \`${page}\`: ${e.message}`;
      }
      if (current !== page) return; // otra navegación llegó mientras cargaba
      $('#page').innerHTML = marked.parse(bloques(md));
      await enhance(page);
      chrome(page);
    }
    for (const a of document.querySelectorAll('#nav a')) a.classList.toggle('on', a.getAttribute('href') === '#' + page);
    const target = anchor && document.getElementById(anchor);
    if (target) target.scrollIntoView();
    else if (changed) scrollTo(0, 0);
  }

  async function nav() {
    let secciones = [];
    try {
      secciones = await (await fetch(CORE + 'nav.json', { cache: 'no-cache' })).json();
    } catch (e) {
      $('#nav').append(Nitro.el('div', { class: 'w-error' }, 'core/nav.json inválido: ' + e.message));
    }
    for (const s of secciones) {
      for (const [titulo, ruta] of Object.entries(s.paginas)) flat.push({ ruta, titulo, seccion: s.seccion });
      $('#nav').append(
        Nitro.el('h3', {}, s.seccion),
        Nitro.el('ul', {}, ...Object.entries(s.paginas).map(([titulo, ruta]) => Nitro.el('li', {}, Nitro.el('a', { href: '#' + ruta }, titulo)))),
      );
    }
    return flat[0]?.ruta;
  }

  // Interruptor Principiante / Programador (se recuerda en el navegador).
  function nivel(n) {
    document.body.dataset.n = n;
    store.set('nitro-n', n);
    for (const b of document.querySelectorAll('.mode button')) b.setAttribute('aria-pressed', b.dataset.n === n);
  }
  for (const b of document.querySelectorAll('.mode button')) b.onclick = () => nivel(b.dataset.n);
  nivel(store.get('nitro-n') === 'dev' ? 'dev' : 'nov');

  // Buscador: baja todas las páginas del menú la primera vez que se usa y busca por palabras.
  let indice;
  const cargar = () => indice ??= Promise.all(flat.map(async p => {
    try {
      const t = await (await fetch(ROOT + p.ruta, { cache: 'no-cache' })).text();
      return { ...p, texto: t.replace(/^(:::.*|@(nov|dev)\s+)/gm, '').replace(/[`*#>|]/g, '') };
    } catch { return { ...p, texto: '' }; }
  }));

  async function buscar(q) {
    const box = $('#results'), palabras = q.toLowerCase().split(/\s+/).filter(Boolean);
    document.body.classList.toggle('searching', palabras.length > 0);
    box.hidden = !palabras.length;
    if (!palabras.length) return;
    const docs = await cargar();
    if (q !== $('#q').value) return; // el usuario siguió escribiendo
    const hits = docs.map(d => {
      const t = d.titulo.toLowerCase(), x = d.texto.toLowerCase();
      if (!palabras.every(w => t.includes(w) || x.includes(w))) return null;
      const score = palabras.reduce((s, w) => s + (t.includes(w) ? 10 : 0) + x.split(w).length - 1, 0);
      const i = Math.max(0, x.indexOf(palabras[0]));
      return { d, score, frag: d.texto.slice(Math.max(0, i - 60), i + 120).replace(/\s+/g, ' ') };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    box.replaceChildren(
      Nitro.el('h1', {}, hits.length ? `Resultados para «${q}»` : `Sin resultados para «${q}»`),
      ...hits.map(h => Nitro.el('a', { class: 'hit', href: '#' + h.d.ruta, onclick: () => { $('#q').value = ''; buscar(''); } },
        Nitro.el('b', {}, h.d.titulo), Nitro.el('small', {}, h.d.seccion), Nitro.el('span', {}, '…' + h.frag + '…'))));
  }
  $('#q').addEventListener('input', e => buscar(e.target.value.trim()));
  $('#q').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; buscar(''); } });

  $('#menu').onclick = () => document.body.classList.toggle('menu');
  addEventListener('hashchange', show);
  nav().then(h => { home = h || 'core/guia.md'; show(); });
})();

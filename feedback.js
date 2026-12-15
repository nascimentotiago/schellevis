// Feedback for the client (Tiago 2026-12-10): comments in three kinds: algemeen (all products, or one category),
// per kleur (every product in one colour), per product (optionally one colour / view, with a pin on the image).
// Tags say what a comment is about (bovenkant, zijkant ...). Storage: a Google Sheet (feedback/Code.gs) when
// feedback_config.js sets FEEDBACK_URL; without it, this browser only (for testing).
// Hooks used by overzicht.html: fb.count(id), fb.lb(lb), fb.open(opts); it calls window.render() after a change.
(() => {
const URL_ = window.FEEDBACK_URL || '';
const TAGS = ['Bovenkant', 'Zijkant', 'Randen', 'Vorm & maat', 'Kleur', 'Licht & scherpte'];
const SCOPES = { all:'Algemeen', cat:'Algemeen', colour:'Per kleur', product:'Per product' };
const ST = { open:'Open', besproken:'Besproken', opgelost:'Opgelost' };
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e) { return d; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} } };
if (location.hash.includes('beheer')) LS.set('fb_admin', true);
const admin = ['127.0.0.1', 'localhost'].includes(location.hostname) || LS.get('fb_admin', false);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---- storage ------------------------------------------------------------------------------------------
const api = URL_ ? {
  async list() { const r = await fetch(URL_, { cache:'no-store' }); const j = await r.json(); if (!j.ok) throw j.error; return j.items; },
  async post(b) { const r = await fetch(URL_, { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body:JSON.stringify(b) });
                  const j = await r.json(); if (!j.ok) throw j.error; return j; },
  add(it) { return this.post({ action:'add', item:it }).then(j => j.item); },
  update(id, ch) { return this.post({ action:'update', id, ...ch }); },
} : {   // test mode: this browser only, starts with the points from the mail
  async list() { let a = LS.get('fb_local', null);
    if (!a) { try { a = await (await fetch('feedback_seed.json', { cache:'no-store' })).json(); } catch(e) { a = []; } LS.set('fb_local', a); }
    return a.filter(x => x.status !== 'verwijderd'); },
  async add(it) { const a = LS.get('fb_local', []); it.t = new Date().toISOString(); a.push(it); LS.set('fb_local', a); return it; },
  async update(id, ch) { const a = LS.get('fb_local', []), it = a.find(x => x.id === id); if (it) Object.assign(it, ch, { edited:new Date().toISOString() }); LS.set('fb_local', a); },
};

let items = [], mine = new Set(LS.get('fb_mine', [])), err = '';
async function load() {
  try { items = await api.list(); err = ''; } catch(e) { err = 'Feedback kon niet geladen worden. Probeer het later opnieuw.'; }
  paint(true); if (window.render && prods().length && prods()[0].cdone) window.render(); if (window.lbRef && lbOn()) fb.lb(window.lbRef, true);
}
const prods = () => window.products || [];
const P = id => prods().find(p => p.id === id);
const C = c => (window.COLORS && COLORS[c] || [c])[0];
const top = () => items.filter(x => !x.reply_to);
const replies = id => items.filter(x => x.reply_to === id).sort((a, b) => a.t < b.t ? -1 : 1);
const lbOn = () => document.getElementById('lb').classList.contains('on');

// ---- styles + skeleton --------------------------------------------------------------------------------
const css = `
.fb-btn { display:inline-flex; align-items:center; gap:7px; }
.chip.fb-btn, .chip.fb-btn.on { background:#2b5fd9; color:#fff; } .chip.fb-btn:hover { background:#2350bd; }
.fb-btn svg, .fbc svg, .lbc svg { width:14px; height:14px; stroke:currentColor; stroke-width:1.7; fill:none; stroke-linecap:round; stroke-linejoin:round; }
.fbc { pointer-events:auto; display:flex; align-items:center; gap:4px; height:28px; padding:0 9px; border-radius:999px; border:0; cursor:pointer;
       font:600 11px/1 Inter, system-ui, sans-serif; background:#2b5fd9; color:#fff; }
.lbc { position:relative; width:34px; height:34px; border-radius:50%; border:0; cursor:pointer; display:grid; place-items:center; background:rgba(40,40,38,.06); color:var(--ink); }
.lbc:hover { background:rgba(40,40,38,.11); } .lbc.on { background:#2b5fd9; color:#fff; }
.lbc i { position:absolute; top:-3px; right:-3px; min-width:16px; height:16px; padding:0 4px; border-radius:8px; background:#2b5fd9; color:#fff; font:600 10px/16px Inter, system-ui, sans-serif; font-style:normal; }
.lbc.on i { background:#fff; color:#2b5fd9; }
.chip.fbf.on { background:#2b5fd9; }
#fbp { position:fixed; top:0; right:0; bottom:0; width:440px; max-width:100vw; z-index:70; background:#fff; box-shadow:-12px 0 40px rgba(0,0,0,.08);
       display:none; flex-direction:column; font-size:13px; }
body.fb-on #fbp { display:flex; }
@media (min-width:1300px) { body.fb-on .wrap { padding-right:488px; } body.fb-on .lb-img { padding-right:512px; } body.fb-on .lb-nav.next { right:456px; } body.fb-on .lb-bar { padding-right:464px; } }
.fb-h { display:flex; justify-content:space-between; align-items:center; padding:18px 20px 12px; }
.fb-h b { font-size:15px; font-weight:600; } .fb-h small { color:var(--muted); margin-left:8px; font-weight:400; font-size:12px; }
.fb-scroll { flex:1; overflow:auto; padding:0 20px 40px; }
.fb-new { background:#f4f6f9; border-radius:14px; padding:14px; margin-bottom:18px; display:flex; flex-direction:column; gap:10px; }
.fb-row { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.fb-lbl { font-size:12px; color:var(--muted); width:100%; }
.fb-seg { display:flex; gap:2px; padding:3px; border-radius:999px; background:rgba(40,40,38,.07); width:100%; }
.fb-seg button { flex:1; border:0; background:transparent; font:500 12px/1 Inter, system-ui, sans-serif; padding:8px 6px; border-radius:999px; cursor:pointer; color:var(--ink); opacity:.6; }
.fb-seg button.on { background:#fff; opacity:1; box-shadow:0 1px 2px rgba(0,0,0,.08); }
.fb-seg button:disabled { opacity:.25; cursor:default; }
.fb-new select, .fb-new input, .fb-new textarea { font:400 13px/1.4 Inter, system-ui, sans-serif; color:var(--ink); border:1px solid var(--line); border-radius:10px;
       padding:8px 10px; background:#fff; width:100%; }
.fb-new textarea { min-height:78px; resize:vertical; }
.fb-new select { -webkit-appearance:none; appearance:none; padding-right:36px; cursor:pointer;
       background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5l3 3 3-3' fill='none' stroke='%23282826' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 14px center / 12px 12px; }
.fb-tag { border:0; font:500 12px/1 Inter, system-ui, sans-serif; padding:7px 10px; border-radius:999px; background:#fff; color:var(--ink); cursor:pointer; }
.fb-tag.on { background:var(--ink); color:#fff; }
.fb-go { border:0; background:var(--ink); color:#fff; font:500 13px/1 Inter, system-ui, sans-serif; padding:10px 14px; border-radius:999px; cursor:pointer; }
.fb-go:disabled { opacity:.35; cursor:default; }
.fb-pinb { border:0; background:#fff; font:500 12px/1 Inter, system-ui, sans-serif; padding:7px 10px; border-radius:999px; cursor:pointer; color:var(--ink); }
.fb-pinb.on { background:#2b5fd9; color:#fff; }
.fb-filt { display:flex; flex-wrap:wrap; gap:6px; margin:4px 0 14px; }
.fb-filt .chip { padding:7px 11px; font-size:12px; }
.fb-g { font-size:12px; font-weight:600; color:var(--muted); margin:18px 0 8px; text-transform:none; }
.fb-it { background:#f1f1ef; border-radius:16px; padding:12px; margin-bottom:10px; }
.fb-card { background:#fff; border-radius:11px; padding:12px 14px; box-shadow:0 1px 2px rgba(0,0,0,.04); }
.fb-who { display:flex; justify-content:space-between; gap:8px; align-items:baseline; margin-bottom:5px; font-size:12px; }
.fb-who b { font-weight:600; font-size:13px; } .fb-who span { color:var(--muted); }
.fb-top { display:flex; justify-content:space-between; gap:8px; align-items:flex-start; padding:0 4px; margin-bottom:9px; }
.fb-top .fb-sc { margin-bottom:0; flex-direction:column; align-items:flex-start; gap:7px; }
.fb-ttl { display:flex; flex-wrap:wrap; gap:5px; align-items:baseline; } .fb-tags { display:flex; flex-wrap:wrap; gap:5px; } .fb-top .fb-st { flex:none; }
.fb-it > .fb-ft { padding:0 4px; justify-content:center; } .fb-ft.fb-del { margin-top:10px; } .fb-sc .t { background:#fff !important; }
.fb-r { margin:0 0 8px 16px; } .fb-r .fb-card { padding:9px 12px; } .fb-r .fb-tx { font-size:13px; } .fb-r .fb-ft { justify-content:flex-end; margin-top:4px; padding:0 4px; }
.fb-it.done { opacity:.55; } .fb-it.hl { border-color:#2b5fd9; box-shadow:0 0 0 1px #2b5fd9; }
.fb-sc { display:flex; flex-wrap:wrap; gap:5px; align-items:center; margin-bottom:7px; }
.fb-sc .s { font-weight:600; } .fb-sc a { color:var(--ink); cursor:pointer; text-decoration:underline; text-underline-offset:2px; }
.fb-sc .t { font-size:11px; padding:4px 7px; border-radius:999px; background:rgba(40,40,38,.06); }
.fb-sc .pin { font-size:11px; padding:4px 7px; border-radius:999px; background:#2b5fd9; color:#fff; }
.fb-tx { line-height:1.5; white-space:pre-wrap; }
.fb-ft { display:flex; justify-content:space-between; gap:8px; align-items:center; margin-top:9px; color:var(--muted); font-size:12px; }
.fb-ft button { border:0; background:none; color:var(--muted); font:500 12px/1 Inter, system-ui, sans-serif; cursor:pointer; padding:2px 0; }
.fb-ft button:hover { color:var(--ink); }
.fb-st { border:0; font:500 11px/1 Inter, system-ui, sans-serif; padding:5px 10px; border-radius:999px; background:#ffd8bf; color:#9a3f0f; text-align:center; text-align-last:center; }
.fb-st.besproken { background:#d6e0ff; color:#2348b8; } .fb-st.opgelost { background:#cdeedb; color:#17663a; }
.fb-st.pick { position:relative; cursor:pointer; } .fb-st.pick select { position:absolute; inset:0; width:100%; height:100%; opacity:0; cursor:pointer; border:0; }
.fb-re { margin:10px 0 0 0; }

.fb-re form { display:flex; gap:6px; margin-top:8px; } .fb-re input { flex:1; background:#fff; font:400 13px/1.3 Inter, system-ui, sans-serif; border:1px solid var(--line); border-radius:999px; padding:7px 11px; }
.fb-re form button { border:0; background:var(--ink); color:#fff; border-radius:999px; padding:0 12px; font:500 12px/1 Inter, system-ui, sans-serif; cursor:pointer; }
.fb-empty { color:var(--muted); padding:20px 0; }
.fb-err { color:#b4501b; margin-bottom:10px; }
.fb-test { font-size:12px; color:#b4501b; background:#fff1e8; border-radius:10px; padding:8px 10px; margin-bottom:12px; }
#fbpins { position:absolute; pointer-events:none; z-index:1; }
#fbpins .p { position:absolute; width:24px; height:24px; margin:-12px 0 0 -12px; border-radius:50%; background:#2b5fd9; color:#fff; border:2px solid #fff;
             font:600 11px/20px Inter, system-ui, sans-serif; text-align:center; box-shadow:0 1px 4px rgba(0,0,0,.3); pointer-events:auto; cursor:pointer; }
#fbpins .p.new { background:#d9402b; }
.lb-img.zoomed #fbpins, .lb-img.is3d #fbpins { display:none; }
.lb-img.pinning img { cursor:crosshair !important; }
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
const ICON = '<svg viewBox="0 0 16 16"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg>';
document.body.insertAdjacentHTML('beforeend', `<aside id="fbp" aria-label="Feedback"></aside>`);

// ---- state of the panel -------------------------------------------------------------------------------
const draft = { scope:'all', cat:'', colour:'', product:'', pc:'', view:'', tag:'', text:'', x:null, y:null, pin:false };
const sg = it => it.status === 'opgelost' ? 'opgelost' : 'open';   // filter group: besproken counts as open
const view = { status:'open', kind:'', focus:'' };   // list filters; focus = product id (from the big view)
let open_ = false;

function scopeText(it) {
  const p = P(it.product);
  if (it.scope === 'all') return '<a class="s" data-fcat="" title="Toon alle producten">Alle producten</a>';
  if (it.scope === 'cat') return `<a class="s" data-fcat="${esc(it.cat)}" title="Toon deze categorie">${esc(it.cat)}</a>`;
  if (it.scope === 'colour') return `<span class="s">Alle producten in ${esc(C(it.colour))}</span>`;
  const bits = [it.colour ? esc(C(it.colour)) : '', it.view ? { full:'totaal', detail:'detail', '3d':'3D' }[it.view] : ''].filter(Boolean).join(' · ');
  return `<a data-go="${esc(it.id)}">${esc(p ? p.name + ' ' + (p.size || '') : it.product)}</a>${bits ? `<span style="color:var(--muted)">${bits}</span>` : ''}`;
}
const fmt = t => { if (!t) return ''; const d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString('nl-NL', { day:'numeric', month:'short' }) + ' ' + d.toLocaleTimeString('nl-NL', { hour:'2-digit', minute:'2-digit' }); };

function card(it, n) {
  const st = it.status || 'open', rs = replies(it.id);
  const stEl = admin ? `<span class="fb-st ${st} pick">${ST[st] || st}<select data-st="${esc(it.id)}" aria-label="Status">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${l}</option>`).join('')}</select></span>`
                     : `<span class="fb-st ${st}">${ST[st] || st}</span>`;
  const del = admin || mine.has(it.id) ? `<button data-del="${esc(it.id)}">Verwijderen</button>` : '';
  return `<div class="fb-it ${st === 'opgelost' ? 'done' : ''}" id="fb-${esc(it.id)}">
    <div class="fb-top"><div class="fb-sc"><div class="fb-ttl">${scopeText(it)}</div>${it.x != null || (it.tags || []).length ? `<div class="fb-tags">${it.x != null ? `<span class="pin" title="Punt op de foto">${n ? 'punt ' + n : 'punt op foto'}</span>` : ''}${(it.tags || []).map(t => `<span class="t">${esc(t)}</span>`).join('')}</div>` : ''}</div>${stEl}</div>
    <div class="fb-card"><div class="fb-who"><b>${esc(it.who || '')}</b><span>${fmt(it.t)}</span></div><div class="fb-tx">${esc(it.text)}</div></div>
    <div class="fb-re">${rs.map(r => `<div class="fb-r"><div class="fb-card"><div class="fb-who"><b>${esc(r.who || '')}</b><span>${fmt(r.t)}</span></div><div class="fb-tx">${esc(r.text)}</div></div>${admin || mine.has(r.id) ? `<div class="fb-ft"><button data-del="${esc(r.id)}">Verwijderen</button></div>` : ''}</div>`).join('')}
      <form data-re="${esc(it.id)}"><input placeholder="Reageren…" aria-label="Reageren"><button>Stuur</button></form></div>
    ${del ? `<div class="fb-ft fb-del">${del}</div>` : ''}</div>`;
}

function paint(bg) {   // bg = background refresh: wait while someone is typing
  const el = document.getElementById('fbp'); if (!el || !open_) return;
  const keep = el.querySelector('.fb-scroll'), sc = keep ? keep.scrollTop : 0, act = document.activeElement;
  const typing = act && el.contains(act) && (act.tagName === 'TEXTAREA' || act.tagName === 'INPUT');
  if (typing && bg) return;
  const refocus = typing && act.dataset.f;
  const cats = [...new Set(prods().map(p => p.cat))], cols = [...new Set(prods().flatMap(p => p.colors))];
  const fp = P(draft.product);
  const T = top().filter(it => sg(it) === view.status
                            && (!view.kind || SCOPES[it.scope] === view.kind)
                            && (!view.focus || appliesTo(it, P(view.focus))));
  const groups = ['Algemeen', 'Per kleur', 'Per product'].map(g => [g, T.filter(it => SCOPES[it.scope] === g).sort((a, b) => a.t < b.t ? 1 : -1)]).filter(([, a]) => a.length);
  const nOpen = top().filter(it => (it.status || 'open') === 'open').length;
  const pinN = pinsFor().map(x => x.id);
  el.innerHTML = `<div class="fb-h"><div><b>Feedback</b><small>${nOpen} open</small></div><button class="lb-x" data-fbx aria-label="Sluiten">&times;</button></div>
  <div class="fb-scroll">
    ${URL_ ? '' : '<div class="fb-test">Testmodus: opmerkingen worden alleen in deze browser bewaard.</div>'}
    ${err ? `<div class="fb-err">${err}</div>` : ''}
    <div class="fb-new">
      <div class="fb-lbl">Waar gaat je opmerking over?</div>
      <div class="fb-seg" data-seg>${[['all', 'Algemeen'], ['colour', 'Per kleur'], ['product', 'Per product']].map(([k, l]) =>
        `<button data-sc="${k}" class="${(draft.scope === k || (k === 'all' && draft.scope === 'cat')) ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${draft.scope === 'all' || draft.scope === 'cat' ? `<select data-f="cat"><option value="">Alle producten</option>${cats.map(c => `<option ${draft.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
      ${draft.scope === 'colour' ? `<select data-f="colour">${cols.map(c => `<option value="${c}" ${draft.colour === c ? 'selected' : ''}>Alle producten in ${esc(C(c))}</option>`).join('')}</select>` : ''}
      ${draft.scope === 'product' ? `<select data-f="product"><option value="">Kies een product…</option>${prods().map(p => `<option value="${p.id}" ${draft.product === p.id ? 'selected' : ''}>${esc(p.name + ' ' + (p.size || ''))}</option>`).join('')}</select>
        ${fp ? `<div class="fb-row"><select data-f="pc" style="flex:1"><option value="">Alle kleuren</option>${fp.colors.map(c => `<option value="${c}" ${draft.pc === c ? 'selected' : ''}>Alleen ${esc(C(c))}</option>`).join('')}</select>
          <select data-f="view" style="flex:1"><option value="">Totaal + detail</option><option value="full" ${draft.view === 'full' ? 'selected' : ''}>Alleen totaal</option><option value="detail" ${draft.view === 'detail' ? 'selected' : ''}>Alleen detail</option><option value="3d" ${draft.view === '3d' ? 'selected' : ''}>3D</option></select></div>
          ${lbOn() && window.lbRef && lbRef.p.id === fp.id && lbRef.k !== '3d' ? `<div class="fb-row"><button class="fb-pinb ${draft.pin || draft.x != null ? 'on' : ''}" data-pin>${draft.x != null ? 'Punt gezet · opnieuw' : draft.pin ? 'Klik nu op de foto…' : 'Punt op de foto aanwijzen'}</button>${draft.x != null ? '<button class="fb-pinb" data-unpin>Punt weg</button>' : ''}</div>` : ''}` : ''}` : ''}
      <select data-f="tag"><option value="">Onderdeel (optioneel)</option>${TAGS.map(t => `<option ${draft.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <textarea data-f="text" placeholder="Je opmerking…">${esc(draft.text)}</textarea>
      <div class="fb-row"><input data-f="who" placeholder="Je naam" value="${esc(LS.get('fb_who', ''))}" style="flex:1"><button class="fb-go" data-add>Plaatsen</button></div>
    </div>
    <div class="fb-filt">${[['open', 'Open'], ['opgelost', 'Opgelost']].map(([k, l]) =>
        `<button class="chip ${view.status === k ? 'on' : ''}" data-vs="${k}">${l}<span class="n">${top().filter(it => sg(it) === k).length}</span></button>`).join('')}

      ${view.focus ? `<button class="chip on" data-vf>${esc((P(view.focus) || {}).name || view.focus)} ×</button>` : ''}</div>
    ${groups.map(([g, a]) => `<div class="fb-g">${g}</div>${a.map(it => card(it, pinN.indexOf(it.id) + 1)).join('')}`).join('') || '<div class="fb-empty">Geen opmerkingen met deze filters.</div>'}
  </div>`;
  el.querySelector('.fb-scroll').scrollTop = sc;
  if (refocus) { const r = el.querySelector(`[data-f="${refocus}"]`); if (r) { r.focus(); r.setSelectionRange(r.value.length, r.value.length); } }
  syncAdd();
}
function syncAdd() { const b = document.querySelector('#fbp [data-add]'); if (!b) return;
  b.disabled = !draft.text.trim() || (draft.scope === 'product' && !draft.product); }

// a comment applies to a product when it is about all, its category, one of its colours, or the product itself
function appliesTo(it, p) { if (!p) return false;
  return it.scope === 'all' || (it.scope === 'cat' && it.cat === p.cat) || (it.scope === 'colour' && p.colors.includes(it.colour)) || (it.scope === 'product' && it.product === p.id); }

// ---- events -------------------------------------------------------------------------------------------
const panel = document.getElementById('fbp');
panel.addEventListener('click', async e => {
  const t = e.target, q = s => t.closest(s);
  if (q('[data-fbx]')) return fb.close();
  if (q('[data-sc]')) { draft.scope = q('[data-sc]').dataset.sc; if (draft.scope === 'colour' && !draft.colour) draft.colour = 'grijs'; draft.x = draft.y = null; draft.pin = false; paint(); pins(); return; }
  if (q('[data-pin]')) { draft.pin = true; document.getElementById('lbi').classList.add('pinning'); paint(); return; }
  if (q('[data-unpin]')) { draft.x = draft.y = null; draft.pin = false; paint(); pins(); return; }
  if (q('[data-vs]')) { view.status = q('[data-vs]').dataset.vs; paint(); return; }
  if (q('[data-vk]')) { const v = q('[data-vk]').dataset.vk; view.kind = view.kind === v ? '' : v; paint(); return; }
  if (q('[data-vf]')) { view.focus = ''; paint(); return; }
  if (q('[data-fcat]')) { window.ovShowCat && ovShowCat(q('[data-fcat]').dataset.fcat); return; }
  if (q('[data-go]')) { goTo(items.find(x => x.id === q('[data-go]').dataset.go)); return; }
  if (q('[data-del]')) { const id = q('[data-del]').dataset.del; if (!confirm('Deze opmerking verwijderen?')) return;
    await api.update(id, { status:'verwijderd' }).catch(() => alert('Verwijderen mislukt.')); load(); return; }
  if (q('[data-add]') && !q('[data-add]').disabled) {
    const who = (panel.querySelector('[data-f="who"]').value || '').trim(); if (!who) { panel.querySelector('[data-f="who"]').focus(); return; }
    LS.set('fb_who', who);
    const it = { id:uid(), who, scope:draft.scope, text:draft.text.trim(), tags:draft.tag ? [draft.tag] : [], status:'open' };
    if (draft.scope === 'all' && draft.cat) { it.scope = 'cat'; it.cat = draft.cat; }
    if (draft.scope === 'colour') it.colour = draft.colour;
    if (draft.scope === 'product') { it.product = draft.product; if (draft.pc) it.colour = draft.pc; if (draft.view) it.view = draft.view;
      if (draft.x != null) { it.x = +draft.x.toFixed(4); it.y = +draft.y.toFixed(4); } }
    q('[data-add]').disabled = true; q('[data-add]').textContent = 'Bezig…';
    try { await api.add(it); mine.add(it.id); LS.set('fb_mine', [...mine]);
          Object.assign(draft, { text:'', x:null, y:null, pin:false, tag:'' }); view.status = 'open'; }
    catch(e) { alert('Plaatsen mislukt. Je tekst staat er nog; probeer het opnieuw.'); }
    document.activeElement && document.activeElement.blur(); load(); return;
  }
});
panel.addEventListener('change', e => {
  const f = e.target.dataset.f, st = e.target.dataset.st;
  if (st) { api.update(st, { status:e.target.value }).then(load, () => alert('Status opslaan mislukt.')); return; }
  if (f === 'tag') draft.tag = e.target.value;
  if (f === 'cat') draft.cat = e.target.value;
  if (f === 'colour') draft.colour = e.target.value;
  if (f === 'product') { draft.product = e.target.value; draft.pc = ''; draft.view = ''; draft.x = draft.y = null; }
  if (f === 'pc') { draft.pc = e.target.value; draft.auto = false; }
  if (f === 'view') { draft.view = e.target.value; draft.auto = false; }
  if (['product', 'pc', 'view', 'cat', 'colour'].includes(f)) { paint(); pins(); }
});
panel.addEventListener('input', e => { if (e.target.dataset.f === 'text') { draft.text = e.target.value; syncAdd(); }
  if (e.target.dataset.f === 'who') LS.set('fb_who', e.target.value.trim()); });
panel.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, inp = f.querySelector('input'), btn = f.querySelector('button'), txt = inp.value.trim(); if (!txt || f.dataset.busy) return;   // busy: no double replies (Tiago 2026-12-15)
  let who = LS.get('fb_who', ''); if (!who) { who = (prompt('Je naam?') || '').trim(); if (!who) return; LS.set('fb_who', who); }
  f.dataset.busy = '1'; if (btn) btn.disabled = true; inp.disabled = true; const it = { id:uid(), who, scope:'reply', reply_to:f.dataset.re, text:txt, status:'open' };
  try { await api.add(it); mine.add(it.id); LS.set('fb_mine', [...mine]); inp.value = ''; } catch(err) { alert('Reageren mislukt.'); }
  delete f.dataset.busy; if (btn) btn.disabled = false; inp.disabled = false; document.activeElement.blur(); load(); });

// open the big view on the product / colour / view of a comment
function goTo(it) { if (!it || !it.product) return; const p = P(it.product); if (!p) return;
  let fig = document.querySelector(`#grid figure[data-id="${p.id}"]`);
  if (!fig) { const tmp = document.createElement('figure'); tmp.dataset.id = p.id; fig = tmp; }
  window.lbOpen(fig);
  if (it.colour) lbRef.c = it.colour; if (it.view) lbRef.k = it.view; window.lbShow();
  setTimeout(() => { const c = document.getElementById('fb-' + it.id); if (c) { c.classList.add('hl'); c.scrollIntoView({ block:'nearest' }); setTimeout(() => c.classList.remove('hl'), 1600); } }, 50);
}

// ---- pins on the big image ----------------------------------------------------------------------------
function pinsFor() { const L = window.lbRef; if (!L || !L.p || !lbOn()) return [];
  return top().filter(it => it.product === L.p.id && it.x != null && (!it.colour || it.colour === L.c) && (!it.view || it.view === L.k)
                           && sg(it) === view.status); }
function pins() {
  const box = document.getElementById('lbi'), img = document.getElementById('lbimg'); if (!box) return;
  let lay = document.getElementById('fbpins'); if (!lay) { lay = document.createElement('div'); lay.id = 'fbpins'; box.appendChild(lay); }
  if (!lbOn() || !img.getAttribute('src') || window.lbRef.k === '3d') { lay.innerHTML = ''; return; }
  Object.assign(lay.style, { left:img.offsetLeft + 'px', top:img.offsetTop + 'px', width:img.offsetWidth + 'px', height:img.offsetHeight + 'px' });
  const ps = pinsFor();
  lay.innerHTML = ps.map((it, i) => `<span class="p" data-pin-id="${esc(it.id)}" style="left:${it.x * 100}%;top:${it.y * 100}%" title="${esc(it.text.slice(0, 80))}">${i + 1}</span>`).join('')
    + (draft.x != null && draft.scope === 'product' && draft.product === lbRef.p.id ? `<span class="p new" style="left:${draft.x * 100}%;top:${draft.y * 100}%">+</span>` : '');
}
document.getElementById('lbi').addEventListener('click', e => {
  const pn = e.target.closest('[data-pin-id]');
  if (pn) { e.stopPropagation(); fb.open({ focus:lbRef.p.id }); const c = document.getElementById('fb-' + pn.dataset.pinId);
    if (c) { c.classList.add('hl'); c.scrollIntoView({ block:'center' }); setTimeout(() => c.classList.remove('hl'), 1600); } return; }
  if (draft.pin && e.target.id === 'lbimg') { e.stopPropagation(); e.preventDefault();
    const r = e.target.getBoundingClientRect(); draft.x = (e.clientX - r.left) / r.width; draft.y = (e.clientY - r.top) / r.height;
    draft.pin = false; document.getElementById('lbi').classList.remove('pinning');
    if (!draft.pc) draft.pc = lbRef.c; if (!draft.view) draft.view = lbRef.k; paint(); pins(); }
}, true);
window.addEventListener('resize', pins);
document.getElementById('lbimg').addEventListener('load', pins);

// ---- public hooks -------------------------------------------------------------------------------------
const fb = window.fb = {
  // threads about this product itself (not the general ones), still open
  count(id) { return top().filter(it => it.scope === 'product' && it.product === id && (it.status || 'open') !== 'opgelost').length; },
  open(o = {}) {
    open_ = true; document.body.classList.add('fb-on');
    if (o.product) { Object.assign(draft, { scope:'product', product:o.product, pc:o.colour || '', view:o.view || '', x:null, y:null, auto:true }); }
    if (o.focus !== undefined) view.focus = o.focus;
    paint(); requestAnimationFrame(pins);
    if (o.product) setTimeout(() => { const t = panel.querySelector('textarea'); t && t.focus(); }, 30);
  },
  close() { open_ = false; draft.pin = false; document.body.classList.remove('fb-on'); document.getElementById('lbi').classList.remove('pinning'); requestAnimationFrame(pins); },
  toggle(o) { open_ ? fb.close() : fb.open(o); },
  // called by lbShow(): the comment button in the big view + pins
  lb(L, bg) { window.lbRef = L; const b = document.getElementById('lbc'); if (!b) return;
    const n = fb.count(L.p.id); b.innerHTML = ICON + (n ? `<i>${n}</i>` : ''); b.classList.toggle('on', open_);
    if (open_ && view.focus && view.focus !== L.p.id) { view.focus = L.p.id; }
    if (open_ && draft.scope === 'product' && draft.product && draft.product !== L.p.id && !draft.text) { Object.assign(draft, { product:L.p.id, pc:L.c, view:L.k, x:null, y:null, auto:true }); }
    // the colour / view in the form follow the big view until the user picks one; a pin belongs to one image
    if (open_ && draft.scope === 'product' && draft.product === L.p.id && (draft.auto || draft.x != null) && (draft.pc !== L.c || draft.view !== L.k)) {
      if (draft.x != null && !draft.auto) { /* user chose: keep */ } else { draft.pc = L.c; draft.view = L.k === '3d' ? '3d' : L.k; draft.x = draft.y = null; } }
    if (open_) paint(bg); requestAnimationFrame(pins); },
  closedLb() { if (open_) { view.focus = ''; paint(); } pins(); },
  get open_() { return open_; },
};
document.getElementById('lbc').addEventListener('click', e => { e.stopPropagation();
  if (open_) fb.close(); else fb.open({ product:lbRef.p.id, colour:lbRef.c, view:lbRef.k, focus:lbRef.p.id }); fb.lb(lbRef); });
document.getElementById('fbopen').addEventListener('click', () => fb.toggle({ focus:'' }));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && open_ && !lbOn()) fb.close(); });

load(); setInterval(() => { if (!document.hidden) load(); }, URL_ ? 30000 : 60000);
})();

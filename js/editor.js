// dig 인라인 편집기 — 관리자 로그인 상태에서 사이트 위 요소를 눌러 바로 수정하는 팝업.
// app.js 가 window.DigEditor.open({...}) 으로 사용합니다.
(function () {
  'use strict';

  const CSS = `
.dge-ov{position:fixed;inset:0;z-index:200000;background:rgba(6,6,8,.72);backdrop-filter:blur(14px);display:flex;align-items:center;justify-content:center;padding:24px;animation:dgeIn .25s ease}
@keyframes dgeIn{from{opacity:0}to{opacity:1}}
.dge-panel{width:min(520px,100%);max-height:88vh;overflow-y:auto;background:#0f0f12;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:30px;box-shadow:0 40px 100px rgba(0,0,0,.6);color:#f5f5f5;font-family:Inter,system-ui,sans-serif}
.dge-title{font-size:11px;letter-spacing:.22em;color:#888;text-transform:uppercase;margin-bottom:20px}
.dge-field{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
.dge-label{font-size:12px;color:#999}
.dge-in{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.14);color:#f5f5f5;font:inherit;font-size:14px;outline:none;resize:vertical}
.dge-in:focus{border-color:rgba(255,255,255,.4)}
.dge-chips{display:flex;flex-wrap:wrap;gap:6px}
.dge-chip{padding:7px 13px;border-radius:100px;background:transparent;color:#aaa;border:1px solid rgba(255,255,255,.16);font:inherit;font-size:12px;cursor:pointer}
.dge-chip.on{background:#f5f5f5;color:#0a0a0a;border-color:#f5f5f5}
.dge-img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:#1a1a1e}
.dge-file{display:block;padding:12px;border-radius:12px;border:1px dashed rgba(255,255,255,.25);color:#ccc;font-size:13px;text-align:center;cursor:pointer}
.dge-file:hover{border-color:rgba(255,255,255,.6)}
.dge-file input{display:none}
.dge-row{display:flex;gap:8px}
.dge-btns{display:flex;gap:8px;margin-top:22px}
.dge-btn{flex:1;padding:13px;border-radius:12px;border:1px solid rgba(255,255,255,.15);background:transparent;color:#ccc;font:inherit;font-size:13px;cursor:pointer}
.dge-btn.main{background:#f5f5f5;color:#0a0a0a;border-color:#f5f5f5;font-weight:600}
.dge-btn.del{flex:0 0 auto;color:#ff8080;border-color:rgba(255,80,80,.35)}
.dge-btn:disabled{opacity:.5;cursor:default}
.dge-msg{font-size:12px;color:#9ad;margin-top:12px;min-height:16px}
.dge-fx-prev{position:relative;width:100%;aspect-ratio:16/9;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.12);background:#16161a}
.dge-fx-host{position:absolute;inset:0}
.dge-fx-prev .dd-canvas{display:block;width:100%;height:100%}
.dge-fx-now{position:absolute;left:12px;top:12px;padding:5px 11px;border-radius:100px;background:rgba(0,0,0,.5);backdrop-filter:blur(8px);font-size:11px;color:#fff;pointer-events:none}
.dge-fx-group{font-size:10px;letter-spacing:.18em;color:#666;margin:14px 0 8px}
.dge-fx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px}
.dge-fx{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px 9px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.02);color:#bbb;font:inherit;font-size:11px;cursor:pointer;transition:border-color .2s,background .2s}
.dge-fx:hover{border-color:rgba(255,255,255,.35);color:#fff}
.dge-fx.on{background:#f5f5f5;border-color:#f5f5f5;color:#0a0a0a}
.dge-fx i{font-style:normal;font-size:15px;line-height:22px;height:22px;width:22px;display:flex;align-items:center;justify-content:center}
.dge-fx i img{width:22px;height:22px;object-fit:contain}
.dge-fx.on i img{filter:invert(1)}
.dge-fx.on i img.emo{filter:none}
.dge-mini{padding:6px 10px;border-radius:100px;border:1px solid rgba(255,255,255,.15);background:transparent;color:#aaa;font:inherit;font-size:11px;cursor:pointer;align-self:flex-start}
body.dig-edit [data-edit],body.dig-edit [data-edit-work],body.dig-edit [data-edit-doodle],body.dig-edit [data-edit-list],body.dig-edit [data-edit-link],body.dig-edit [data-edit-notice]{outline:1px dashed rgba(255,214,90,.55);outline-offset:4px;cursor:pointer!important;border-radius:6px}
body.dig-edit [data-edit]:hover,body.dig-edit [data-edit-work]:hover,body.dig-edit [data-edit-doodle]:hover,body.dig-edit [data-edit-list]:hover,body.dig-edit [data-edit-link]:hover,body.dig-edit [data-edit-notice]:hover{outline:2px solid #ffd65a;background-color:rgba(255,214,90,.06)}
`;

  let styleEl = null, ov = null, onKey = null, cleanups = [];

  function ensureStyle() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.textContent = CSS;
    document.head.appendChild(styleEl);
  }

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function close() {
    cleanups.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    cleanups = [];
    if (ov) { ov.remove(); ov = null; }
    if (onKey) { document.removeEventListener('keydown', onKey); onKey = null; }
  }

  // fields: [{ name, label, type: 'text'|'textarea'|'image'|'chips', value, options:[{id,label}], placeholder }]
  function open(opts) {
    ensureStyle();
    close();
    const values = {};
    const watchers = [];
    const changed = () => watchers.forEach((fn) => fn());
    ov = h('div', 'dge-ov');
    const panel = h('div', 'dge-panel');
    panel.appendChild(h('div', 'dge-title', opts.title || '수정'));
    const msg = h('div', 'dge-msg');

    (opts.fields || []).forEach((f) => {
      values[f.name] = f.value == null ? '' : f.value;
      const wrap = h('div', 'dge-field');
      if (f.label) wrap.appendChild(h('div', 'dge-label', f.label));

      if (f.type === 'textarea' || f.type === 'text' || !f.type) {
        const inp = h(f.type === 'textarea' ? 'textarea' : 'input', 'dge-in');
        if (f.type === 'textarea') inp.rows = 4;
        inp.value = values[f.name];
        if (f.placeholder) inp.placeholder = f.placeholder;
        inp.addEventListener('input', () => { values[f.name] = inp.value; });
        wrap.appendChild(inp);
      } else if (f.type === 'chips') {
        const box = h('div', 'dge-chips');
        (f.options || []).forEach((o) => {
          const b = h('button', 'dge-chip' + (o.id === values[f.name] ? ' on' : ''), o.label);
          b.type = 'button';
          b.addEventListener('click', () => {
            values[f.name] = o.id;
            [...box.children].forEach((c) => c.classList.remove('on'));
            b.classList.add('on');
          });
          box.appendChild(b);
        });
        wrap.appendChild(box);
      } else if (f.type === 'effect') {
        const DD = window.DigDoodle;
        const prev = h('div', 'dge-fx-prev');
        const host = h('div', 'dge-fx-host');
        const now = h('div', 'dge-fx-now');
        prev.append(host, now);
        wrap.appendChild(prev);
        let stage = null;
        const list = (DD && DD.EFFECT_LIST) || [];
        const nameOf = (id) => (list.find((e) => e.id === id) || { ko: id }).ko;
        const refresh = () => {
          now.textContent = '미리보기 · ' + nameOf(values[f.name] || 'none');
          if (!DD) return;
          if (!stage) { stage = DD.createStage(host); cleanups.push(() => stage.destroy()); }
          const img = f.imageField ? values[f.imageField] : '';
          stage.set({ key: 'preview', image: img || '', effect: values[f.name] || 'none' });
        };
        let group = null, grid = null;
        const btns = [];
        list.forEach((e) => {
          if (e.group !== group) {
            group = e.group;
            if (group) wrap.appendChild(h('div', 'dge-fx-group', group));
            grid = h('div', 'dge-fx-grid'); wrap.appendChild(grid);
          }
          const b = h('button', 'dge-fx' + (e.id === values[f.name] ? ' on' : ''));
          b.type = 'button';
          const ic = h('i');
          if (e.icon && /^[ktp]_/.test(e.icon) && DD.ASSET_BASE) {
            const im = document.createElement('img'); im.src = DD.ASSET_BASE + e.icon + '.png'; im.alt = '';
            if (['t_blossom', 'p_bubble', 'p_coin1'].includes(e.icon)) im.className = 'emo';
            ic.appendChild(im);
          } else ic.textContent = e.icon === 'none' ? '○' : String(e.icon || '').replace('text:', '');
          b.append(ic, h('span', '', e.ko));
          b.addEventListener('click', () => {
            values[f.name] = e.id;
            btns.forEach((x) => x.classList.remove('on')); b.classList.add('on');
            refresh();
          });
          btns.push(b); grid.appendChild(b);
        });
        watchers.push(refresh);
        requestAnimationFrame(refresh);
      } else if (f.type === 'image') {
        const img = h('img', 'dge-img');
        const sync = () => { img.style.display = values[f.name] ? '' : 'none'; if (values[f.name]) img.src = values[f.name]; };
        const file = h('label', 'dge-file', '📷 사진 선택 (자동으로 줄여서 올라가요)');
        const fi = document.createElement('input');
        fi.type = 'file'; fi.accept = 'image/*';
        file.appendChild(fi);
        fi.addEventListener('change', () => {
          const fl = fi.files && fi.files[0];
          fi.value = '';
          if (!fl) return;
          msg.textContent = '사진 줄이는 중...';
          const shrink = window.DigDoodle && window.DigDoodle.compressImage;
          if (!shrink) { msg.textContent = '사진 도구를 불러오지 못했어요.'; return; }
          shrink(fl).then((url) => {
            values[f.name] = url; url_.value = ''; sync(); changed();
            msg.textContent = '사진 준비 완료 · ' + Math.round(url.length / 1024) + 'KB';
          }).catch((err) => { msg.textContent = err.message; });
        });
        const url_ = h('input', 'dge-in');
        url_.placeholder = '또는 이미지 주소 (https://...)';
        if (/^https?:/.test(values[f.name])) url_.value = values[f.name];
        url_.addEventListener('input', () => { values[f.name] = url_.value.trim(); sync(); changed(); });
        const rm = h('button', 'dge-mini', '사진 빼기');
        rm.type = 'button';
        rm.addEventListener('click', () => { values[f.name] = ''; url_.value = ''; sync(); changed(); });
        wrap.append(img, file, url_);
        if (!f.required) wrap.appendChild(rm);
        sync();
      }
      panel.appendChild(wrap);
    });

    const btns = h('div', 'dge-btns');
    const mk = (label, cls, fn) => { const b = h('button', 'dge-btn ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); btns.appendChild(b); return b; };
    const run = (fn) => {
      const all = [...btns.children];
      all.forEach((b) => { b.disabled = true; });
      msg.textContent = '저장 중...';
      Promise.resolve().then(fn).then(close).catch((err) => {
        all.forEach((b) => { b.disabled = false; });
        msg.textContent = (err && err.message) || String(err);
      });
    };
    if (opts.onDelete) mk(opts.deleteLabel || '삭제', 'del', () => { if (confirm(opts.deleteConfirm || '정말 삭제할까요?')) run(() => opts.onDelete()); });
    if (opts.onReset) mk('원래대로', '', () => run(() => opts.onReset()));
    mk('취소', '', close);
    mk(opts.saveLabel || '저장', 'main', () => {
      for (const f of opts.fields || []) {
        if (f.required && !String(values[f.name] || '').trim()) { msg.textContent = (f.label || f.name) + ' 은(는) 꼭 넣어주세요.'; return; }
      }
      run(() => opts.onSave(values));
    });
    panel.append(btns, msg);
    ov.appendChild(panel);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    const first = panel.querySelector('input.dge-in, textarea.dge-in');
    if (first) first.focus();
  }

  function setEditing(on) {
    ensureStyle();
    document.body.classList.toggle('dig-edit', !!on);
  }

  window.DigEditor = { open, close, setEditing };
})();

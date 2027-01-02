window.__resources = {};
// Portfolio behavior. Templates and layout are in index.html and css/style.css.
window.createPortfolioComponent = function (DCLogic) {

class Component extends DCLogic {
  state = {
    lang: 'ko', expanded: false, hoverCard: -1, mounted: false,
    isAdmin: false, authed: false, loaded: false, loadFail: false,
    notices: [], dismissed: {},
    email: '', pw: '', error: '',
    workOff: {}, workClicks: {}, archiveAll: false, toast: '',
    extra: [],
    ddSel: 0, doodles: [],
    content: { text: {}, lists: {} }, workEdits: {}, editOn: true,
  };

  initFirebase() {
    if (this._fb) return;
    if (typeof firebase === 'undefined' || typeof firebase.firestore !== 'function') {
      this._fbTries = (this._fbTries || 0) + 1;
      if (this._fbTries < 40) setTimeout(() => this.initFirebase(), 150);
      return;
    }
    const cfg = {
      apiKey: "AIzaSyAZVnGsBwmxvYlbmen_4FFLNoy8nTpkNI0",
      authDomain: "game-3-495eb.firebaseapp.com",
      projectId: "game-3-495eb",
      storageBucket: "game-3-495eb.firebasestorage.app",
      messagingSenderId: "253912114906",
      appId: "1:253912114906:web:70a3ee2285f8b0574b67e3",
    };
    try {
      this._fb = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
      this._db = firebase.firestore();
      this._auth = firebase.auth();
      this._auth.onAuthStateChanged(u => {
        this.setState({ authed: !!u });
        if (u && this.state.isAdmin) this._goSite();
      });
      this._db.collection('announcements').orderBy('createdAt', 'desc').onSnapshot(snap => {
        const notices = snap.docs.map(d => {
          const v = d.data();
          const ts = v.createdAt && v.createdAt.toDate ? v.createdAt.toDate() : new Date();
          return { id: d.id, text: v.text || '', date: `${ts.getFullYear()}.${String(ts.getMonth()+1).padStart(2,'0')}.${String(ts.getDate()).padStart(2,'0')}` };
        });
        this._put({ notices });
      }, err => console.warn('notices error', err));
      this._db.collection('workStates').onSnapshot(snap => {
        const workOff = {};
        const workClicks = {};
        snap.docs.forEach(d => {
          const v = d.data() || {};
          if (v.disabled) workOff[d.id] = true;
          workClicks[d.id] = Number(v.clicks) || 0;
        });
        this._put({ workOff, workClicks });
      }, err => console.warn('workStates error', err));
      this._db.collection('works').orderBy('createdAt', 'asc').onSnapshot({ includeMetadataChanges: true }, snap => {
        if (snap.metadata.fromCache) return; // 서버 응답이 아니면 무시
        const extra = snap.docs.map(d => {
          const v = d.data() || {};
          return {
            id: d.id,
            title: v.title || '(제목 없음)',
            tag: v.tag || 'Project',
            stack: v.stack || '',
            year: v.year || '',
            href: v.href || '#',
            desc: v.desc || '',
            image: v.image || '',
            key: v.key || '',
            download: /export=download/.test(v.href || ''),
            isExtra: true,
          };
        });
        this._put({ extra });
        this._gotData('works');
      }, err => console.warn('works error', err));
      this._db.collection('doodles').orderBy('createdAt', 'desc').onSnapshot(snap => {
        const doodles = snap.docs.map(d => {
          const v = d.data() || {};
          return { id: d.id, title: v.title || '', desc: v.desc || '', image: v.image || '', link: v.link || '', effect: v.effect || 'none' };
        });
        this._put({ doodles });
      }, err => console.warn('doodles error', err));
      this._db.collection('siteContent').doc('main').onSnapshot({ includeMetadataChanges: true }, doc => {
        if (doc.metadata.fromCache) return;
        const v = (doc && doc.exists && doc.data()) || {};
        this._put({ content: { text: v.text || {}, lists: v.lists || {} } });
        this._gotData('siteContent');
      }, err => console.warn('siteContent error', err));
      this._db.collection('workEdits').onSnapshot({ includeMetadataChanges: true }, snap => {
        if (snap.metadata.fromCache) return; // 서버 응답이 아니면 무시
        const workEdits = {};
        snap.docs.forEach(d => { workEdits[d.id] = d.data() || {}; });
        this._put({ workEdits });
        this._gotData('workEdits');
      }, err => console.warn('workEdits error', err));
    } catch (e) { console.warn('firebase init failed', e); }
  }

  // 따로따로 도착하는 데이터를 모아 한 프레임에 한 번만 다시 그린다
  _put(patch) {
    if (!this._late) {
      this._late = {};
      const flush = () => { const p = this._late; this._late = null; clearTimeout(tm); cancelAnimationFrame(rf); this.setState(p); };
      const rf = requestAnimationFrame(flush), tm = setTimeout(flush, 120);
    }
    Object.assign(this._late, patch);
  }

  // 내용이 서버에서 다 온 뒤에만 로딩 화면을 연다 (코드에 남은 옛 내용이 보이지 않게)
  _gotData(name) {
    this._got = this._got || {};
    this._got[name] = true;
    if (this._dataReady || !['works', 'workEdits', 'siteContent'].every(k => this._got[k])) return;
    this._dataReady = true;
    clearTimeout(this._failTimer);
    if (this.state.loadFail) this.setState({ loadFail: false });
  }

  _ddItems() {
    return (this.state.doodles || []).map(u => ({
      key: 'u:' + u.id, id: u.id, effect: u.effect || 'none',
      name: u.title || '', desc: u.desc || '', image: u.image || '', link: u.link || '',
    }));
  }

  /* ---------- 인라인 편집 ---------- */
  _editing() {
    return !!(this.state.authed && this.state.editOn && !this.state.isAdmin);
  }

  _fv() { return firebase.firestore.FieldValue; }

  _needDb() {
    if (!this._db) throw new Error('Firebase 연결 대기 중입니다.');
    return this._db;
  }

  _saveText(key, val) {
    const k = this.state.lang + '.' + key;
    const v = val == null ? this._fv().delete() : String(val);
    return this._needDb().collection('siteContent').doc('main').set({ text: { [k]: v } }, { merge: true });
  }

  _saveList(name, arr) {
    return this._needDb().collection('siteContent').doc('main').set({ lists: { [name]: arr } }, { merge: true });
  }

  _openEdit(el) {
    const E = window.DigEditor;
    if (!E) return;
    const d = el.dataset;
    const R = this._raw || {};
    if (d.edit) {
      const key = d.edit;
      const raw = R.text ? R.text(key) : '';
      const long = key.startsWith('t.') && (raw.length > 24 || raw.includes('\n'));
      E.open({
        title: '글자 수정',
        fields: [{ name: 'v', type: long ? 'textarea' : 'text', value: raw }],
        onSave: (v) => this._saveText(key, v.v),
        onReset: () => this._saveText(key, null),
      });
    } else if (d.editLink) {
      const name = d.editLink;
      E.open({
        title: '링크 수정',
        fields: [
          { name: 'label', label: '보이는 글자', value: R.text('cx.' + name) },
          { name: 'href', label: '링크 주소', value: R.text('cx.' + name + 'Href') },
        ],
        onSave: (v) => Promise.all([this._saveText('cx.' + name, v.label), this._saveText('cx.' + name + 'Href', v.href)]),
        onReset: () => Promise.all([this._saveText('cx.' + name, null), this._saveText('cx.' + name + 'Href', null)]),
      });
    } else if (d.editWork) {
      this._openWork(d.editWork);
    } else if (d.editDoodle) {
      this._openDoodle(d.editDoodle);
    } else if (d.editList) {
      const [name, idx] = d.editList.split(':');
      this._openListItem(name, Number(idx));
    } else if (d.editNotice) {
      this._openNotice(d.editNotice);
    }
  }

  _openNotice(id) {
    const E = window.DigEditor;
    const col = () => this._needDb().collection('announcements');
    if (id === 'new') {
      E.open({
        title: '새 공지',
        fields: [{ name: 'text', label: '공지 내용', type: 'textarea', value: '', required: true }],
        saveLabel: '공지 올리기',
        onSave: (v) => col().add({ text: v.text.trim(), createdAt: this._fv().serverTimestamp() }),
      });
      return;
    }
    const n = (this.state.notices || []).find(x => x.id === id);
    if (!n) return;
    E.open({
      title: '공지 수정',
      fields: [{ name: 'text', label: '공지 내용', type: 'textarea', value: n.text, required: true }],
      onSave: (v) => col().doc(id).set({ text: v.text.trim() }, { merge: true }),
      deleteLabel: '공지 삭제',
      onDelete: () => col().doc(id).delete(),
    });
  }

  _goSite() {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    this.setState({ isAdmin: false, error: '' });
  }

  _workFields(w) {
    return [
      { name: 'title', label: '제목', value: w.title || '', required: true },
      { name: 'tag', label: '태그 (예: 3D · Multi)', value: w.tag || '' },
      { name: 'stack', label: '스택', value: w.stack || '' },
      { name: 'year', label: '연도', value: w.year || '' },
      { name: 'href', label: '링크', value: w.href && w.href !== '#' ? w.href : '', required: true },
      { name: 'desc', label: '설명', type: 'textarea', value: w.desc || '' },
      { name: 'image', label: '카드 사진 (선택)', type: 'image', value: w.image || '' },
      { name: 'state', label: '공개 상태', type: 'chips', value: (this.state.workOff || {})[w.clickKey] ? 'off' : 'on',
        options: [{ id: 'on', label: '활성' }, { id: 'off', label: '비활성' }] },
    ];
  }

  _saveWorkState(key, title, state) {
    const was = !!(this.state.workOff || {})[key];
    const off = state === 'off';
    if (!key || was === off) return Promise.resolve();
    return this._needDb().collection('workStates').doc(key).set({
      disabled: off, title, updatedAt: this._fv().serverTimestamp(),
    }, { merge: true });
  }

  _openWork(editId) {
    const E = window.DigEditor;
    const list = (this._raw && this._raw.works) || [];
    if (editId === 'new') {
      E.open({
        title: '새 카드 추가',
        fields: this._workFields({ year: String(new Date().getFullYear()) }),
        saveLabel: '카드 추가',
        onSave: (v) => {
          const key = v.title.trim().toLowerCase().replace(/[^a-z0-9\uac00-\ud7a3]+/g, '-') + '-' + Date.now().toString(36);
          return this._needDb().collection('works').add({
            title: v.title.trim(), tag: v.tag.trim() || 'Project', stack: v.stack.trim(), year: v.year.trim(),
            href: v.href.trim(), desc: v.desc.trim(), image: v.image || '', key,
            createdAt: this._fv().serverTimestamp(),
          }).then(() => this._saveWorkState(key, v.title.trim(), v.state));
        },
      });
      return;
    }
    const w = list.find(x => x.editId === editId);
    if (!w) return;
    const clean = (v) => ({ title: v.title.trim(), tag: v.tag.trim(), stack: v.stack.trim(), year: v.year.trim(), href: v.href.trim(), desc: v.desc.trim(), image: v.image || '' });
    if (editId.startsWith('base:')) {
      const ref = () => this._needDb().collection('workEdits').doc('base-' + editId.slice(5));
      E.open({
        title: '카드 수정',
        fields: this._workFields(w),
        onSave: (v) => ref().set(clean(v), { merge: true }).then(() => this._saveWorkState(w.clickKey, w.title, v.state)),
        onReset: () => ref().delete(),
        deleteLabel: '카드 삭제',
        onDelete: () => ref().set({ hidden: true }, { merge: true }),
      });
    } else {
      const id = editId.slice(6);
      const ref = () => this._needDb().collection('works').doc(id);
      E.open({
        title: '카드 수정',
        fields: this._workFields(w),
        onSave: (v) => ref().set({ ...clean(v), key: w.clickKey }, { merge: true }).then(() => this._saveWorkState(w.clickKey, w.title, v.state)),
        deleteLabel: '카드 삭제',
        onDelete: () => ref().delete(),
      });
    }
  }

  _doodleFields(d) {
    return [
      { name: 'title', label: '이름', value: d.name || '', required: true },
      { name: 'desc', label: '설명', type: 'textarea', value: d.desc || '' },
      { name: 'image', label: '사진', type: 'image', value: d.image || '', required: true },
      { name: 'link', label: '링크 (선택 · 아래에 "링크 열기" 버튼)', value: d.link || '' },
      { name: 'effect', label: '애니메이션 효과', type: 'effect', imageField: 'image', value: d.effect || 'none' },
    ];
  }

  _openDoodle(id) {
    const E = window.DigEditor;
    const pack = (v) => ({ title: v.title.trim(), desc: v.desc.trim(), image: v.image || '', link: v.link.trim(), effect: v.effect || 'none' });
    if (id === 'new') {
      E.open({
        title: '새 두들 추가',
        fields: this._doodleFields({}),
        saveLabel: '두들 추가',
        onSave: (v) => this._needDb().collection('doodles').add({ ...pack(v), createdAt: this._fv().serverTimestamp() })
          .then(() => this.setState({ ddSel: 0 })),
      });
      return;
    }
    const d = this._ddItems().find(x => x.id === id);
    if (!d) return;
    const ref = () => this._needDb().collection('doodles').doc(id);
    E.open({
      title: '두들 수정',
      fields: this._doodleFields(d),
      onSave: (v) => ref().set(pack(v), { merge: true }),
      deleteLabel: '두들 삭제',
      onDelete: () => ref().delete(),
    });
  }

  _openListItem(name, idx) {
    const E = window.DigEditor;
    const cur = ((this._raw && this._raw.lists && this._raw.lists[name]) || []).map(x => ({ ...x }));
    const isNew = idx < 0;
    const item = isNew ? {} : (cur[idx] || {});
    const fields = name === 'timeline'
      ? [
        { name: 'year', label: '연도', value: item.year || '' },
        { name: 'role', label: '제목', value: item.role || '', required: true },
        { name: 'desc', label: '설명', type: 'textarea', value: item.desc || '' },
      ]
      : [
        { name: 'label', label: '분류 이름', value: item.label || '', required: true },
        { name: 'list', label: '항목 (쉼표로 구분)', type: 'textarea', value: (item.list || []).join(', ') },
      ];
    const toItem = (v) => name === 'timeline'
      ? { year: v.year.trim(), role: v.role.trim(), desc: v.desc.trim() }
      : { label: v.label.trim(), list: v.list.split(',').map(x => x.trim()).filter(Boolean) };
    E.open({
      title: isNew ? '항목 추가' : '항목 수정',
      fields,
      saveLabel: isNew ? '추가' : '저장',
      onSave: (v) => {
        if (isNew) cur.push(toItem(v)); else cur[idx] = toItem(v);
        return this._saveList(name, cur);
      },
      onDelete: isNew ? null : () => { cur.splice(idx, 1); return this._saveList(name, cur); },
    });
  }

  _ddIndex(items) {
    const n = items.length;
    return n ? Math.max(0, Math.min(this.state.ddSel, n - 1)) : 0;
  }

  _ddGo(step) {
    const n = this._ddItems().length;
    if (!n) return;
    const i = this._ddIndex(this._ddItems());
    this.setState({ ddSel: (i + step + n) % n });
  }

  _syncDoodleStage() {
    const host = this.doodleStageRef && this.doodleStageRef.current;
    const items = this._ddItems();
    if (!host || !items.length) return;
    if (!this._ddStage || this._ddStage.host !== host) {
      if (this._ddStage) this._ddStage.destroy();
      this._ddStage = window.DigDoodle.createStage(host);
    }
    this._ddStage.set(items[this._ddIndex(items)]);
    // 스와이프로 넘기기
    const flow = this.doodleFlowRef && this.doodleFlowRef.current;
    if (flow && flow !== this._ddFlowEl) {
      this._ddFlowEl = flow;
      let sx = null;
      flow.addEventListener('pointerdown', e => { sx = e.clientX; });
      flow.addEventListener('pointerup', e => {
        if (sx == null) return;
        const dx = e.clientX - sx; sx = null;
        if (Math.abs(dx) > 50) this._ddGo(dx < 0 ? 1 : -1);
      });
    }
  }

  componentDidUpdate() {
    this._observeReveal();
    this._syncDoodleStage();
    if (window.DigEditor) window.DigEditor.setEditing(this._editing());
  }

  _observeReveal() {
    if (!this._io) return;
    // 처음 보는 요소만 등록 (보이는 순간 한 번 나타나고 감시를 끝냄)
    document.querySelectorAll('[data-reveal]:not(.in)').forEach(el => {
      if (this._seen.has(el)) return;
      this._seen.add(el);
      this._io.observe(el);
    });
  }

  _bump(key) {
    if (!this._db) return;
    this._db.collection('workStates').doc(key)
      .set({ clicks: firebase.firestore.FieldValue.increment(1) }, { merge: true })
      .catch(err => console.warn('click count failed', err));
  }

  syncRoute() {
    const h = (location.hash || '').toLowerCase();
    const p = (location.pathname || '').toLowerCase();
    const isAdmin = h.includes('auth-admin') || p.includes('auth-admin');
    if (isAdmin && this._auth && this._auth.currentUser) { this._goSite(); return; }
    this.setState({ isAdmin });
  }

  _login() {
    if (!this._auth) { this.setState({ error: 'Firebase 연결 대기 중입니다. 잠시 후 다시 시도하세요.' }); return; }
    const { email, pw } = this.state;
    if (!email || !pw) { this.setState({ error: '이메일과 비밀번호를 입력하세요.' }); return; }
    this.setState({ error: '' });
    this._auth.signInWithEmailAndPassword(email.trim(), pw)
      .then(() => { this.setState({ pw: '', error: '' }); this._goSite(); })
      .catch(err => this.setState({ error: '로그인 실패: ' + (err.code || err.message) }));
  }

  setLang(next) {
    if (next === this.state.lang) return;
    document.body.classList.remove('lang-flip');
    void document.body.offsetWidth;
    document.body.classList.add('lang-flip');
    setTimeout(() => { document.documentElement.lang = next; this.setState({ lang: next }); }, 220);
  }

  componentDidMount() {
    this.heroRef = React.createRef();
    this.stackRef = React.createRef();
    this.cursorRef = React.createRef();
    this.progressRef = React.createRef();
    this.doodleStageRef = React.createRef();
    this.doodleFlowRef = React.createRef();
    this.trackRef = React.createRef();

    // fake progress → hide loader
    // 로딩 로고를 첫 화면 로고와 같은 자리에 맞춤 (맨 위에서 시작할 때만)
    const alignLogo = () => {
      const logo = this.loaderLogoRef?.current;
      const hero = this.heroRef?.current;
      if (!logo || !hero || window.scrollY > 0) return;
      const r = hero.getBoundingClientRect();
      logo.style.left = (r.left + r.width / 2) + 'px';
      logo.style.top = (r.top + r.height / 2) + 'px';
      logo.style.fontSize = getComputedStyle(hero).fontSize;
    };
    // 글꼴이 준비된 뒤에 로고를 보여줌 (임시 글꼴 → 진짜 글꼴로 번쩍 바뀌는 것 방지, 최대 4초)
    const fontsReady = () => new Promise(resolve => {
      if (!document.fonts || !document.fonts.load) { resolve(); return; }
      const limit = Date.now() + 4000;
      setTimeout(resolve, 4000);
      const check = () => {
        Promise.all(["800 100px 'Unbounded'", "800 40px 'Nanum Round'"].map(f => document.fonts.load(f, 'orrn 0')))
          .then(r => {
            // 아직 CSS가 안 붙었으면 빈 배열이 옴 → 다시 확인
            if (r.every(x => x.length)) resolve();
            else if (Date.now() < limit) setTimeout(check, 40);
          }, () => resolve());
      };
      check();
    });
    const hold = (e) => { if (!this.state.loaded && !this.state.isAdmin && e.cancelable) e.preventDefault(); };
    ['wheel', 'touchmove'].forEach(k => window.addEventListener(k, hold, { passive: false }));
    this._unhold = () => ['wheel', 'touchmove'].forEach(k => window.removeEventListener(k, hold));
    let pct = 0;
    const step = () => {
      alignLogo();
      const mark = this.loaderLogoRef?.current;
      const info = this.loaderMetaRef?.current;
      if (mark) mark.style.opacity = 1;
      if (info && info.style.opacity !== '1') { info.style.transition = 'none'; info.style.opacity = 1; }
      pct = Math.min(this._dataReady ? 100 : 90, pct + Math.random() * 20 + 22);
      const bar = this.loaderBarRef?.current;
      const txt = this.loaderPctRef?.current;
      if (bar) bar.style.width = pct + '%';
      if (txt) txt.textContent = String(Math.floor(pct)).padStart(2, '0');
      if (pct < 100) setTimeout(step, 40);
      else {
        const meta = this.loaderMetaRef?.current;
        if (meta) meta.style.opacity = 0;
        setTimeout(() => { alignLogo(); this._unhold(); window.scrollTo({ top: 0, behavior: 'instant' }); document.getElementById('boot')?.remove(); this.setState({ loaded: true }); }, 120);
      }
    };
    fontsReady().then(step);
    this._failTimer = setTimeout(() => { if (!this._dataReady) this.setState({ loadFail: true }); }, 12000);

    this.initFirebase();
    this.syncRoute();
    try { this.setState({ dismissed: JSON.parse(localStorage.getItem('digNoticeOff')) || {} }); } catch (e) { /* ignore */ }
    try { if (localStorage.getItem('digEditOff') === '1') this.setState({ editOn: false }); } catch (e) { /* ignore */ }
    // 편집 모드: 표시된 요소를 누르면 수정 팝업
    this._onEditClick = (e) => {
      if (!this._editing()) return;
      const t = e.target && e.target.closest && e.target.closest('[data-edit],[data-edit-work],[data-edit-doodle],[data-edit-list],[data-edit-link],[data-edit-notice]');
      if (!t || t.closest('.dge-ov')) return;
      e.preventDefault();
      e.stopPropagation();
      this._openEdit(t);
    };
    document.addEventListener('click', this._onEditClick, true);
    this._onHash = () => this.syncRoute();
    window.addEventListener('hashchange', this._onHash);
    window.addEventListener('popstate', this._onHash);

    // rAF-throttled scroll handler
    let ticking = false;
    let lastY = 0;
    // 위치는 크기가 바뀔 때만 재고, 스크롤 중에는 계산만 한다
    let spots = [], track = null, trackTop = 0, trackH = 0, winH = window.innerHeight, nowLink = null;
    const native = !!(window.CSS && CSS.supports('(animation-timeline: view()) and (view-timeline-inset: 55% 45%)'));
    let wasDown = null, turnY = 0, away = false;
    const measure = () => {
      winH = window.innerHeight;
      const y = window.scrollY;
      spots = [...document.querySelectorAll('nav .p56 a')].map(a => {
        const s = document.getElementById((a.getAttribute('href') || '').slice(1));
        return s ? { a, top: s.getBoundingClientRect().top + y } : null;
      }).filter(Boolean);
      track = this.trackRef?.current;
      if (track) { const r = track.getBoundingClientRect(); trackTop = r.top + y; trackH = r.height; }
    };
    const apply = () => {
      ticking = false;
      const y = lastY;
      const down = y > 80;
      // 내리면 메뉴 숨김, 올리면 나타남 (손떨림 정도의 움직임은 무시)
      const yy = Math.min(y, document.documentElement.scrollHeight - winH);
      if (away ? yy > turnY : yy < turnY) turnY = yy;
      const next = yy < 120 ? false : away ? turnY - yy < 14 : yy - turnY > 14;
      if (next !== away) { away = next; turnY = yy; document.body.classList.toggle('nav-away', away); }
      if (down !== wasDown) { wasDown = down; document.body.classList.toggle('scrolled', down); }
      const el = this.heroRef?.current;
      if (!native && el && (y < winH || !el._gone)) {
        el._gone = y >= winH;
        el.style.transform = `translateY(${Math.min(y, winH) * 0.25}px)`;
        el.style.opacity = Math.max(1 - y / 700, 0);
      }
      // 지금 보는 구역의 메뉴를 검게
      let now = null;
      spots.forEach(s => { if (s.top - y < winH * 0.45) now = s.a; });
      if (now !== nowLink) { nowLink?.classList.remove('on'); now?.classList.add('on'); nowLink = now; }
      // 이력의 선을 스크롤에 맞춰 채움
      if (!native && track && trackTop - y < winH && trackTop + trackH > y) {
        const at = Math.max(0, Math.min(trackH, winH * 0.55 - trackTop + y));
        track.firstElementChild.style.transform = `translateY(${at - trackH}px)`;
      }
    };
    this._sizer = new ResizeObserver(() => { measure(); this._onScroll(); });
    this._sizer.observe(document.body);
    // 화면 밖의 움직임은 멈춤
    this._idle = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('resting', !e.isIntersecting)));
    requestAnimationFrame(() => document.querySelectorAll('.tool-window,#top').forEach(el => this._idle.observe(el)));
    this._onScroll = () => {
      lastY = Math.max(0, window.scrollY);
      if (!ticking) { ticking = true; requestAnimationFrame(apply); }
    };
    window.addEventListener('scroll', this._onScroll, { passive: true });

    // reveal observer
    this._seen = new WeakSet();
    this._io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); this._io.unobserve(e.target); } });
    }, { threshold: 0.05 });
    requestAnimationFrame(() => this._observeReveal());



    this.forceUpdate();
  }

  componentWillUnmount() {
    window.removeEventListener('scroll', this._onScroll);
    clearTimeout(this._failTimer);
    window.removeEventListener('hashchange', this._onHash);
    window.removeEventListener('popstate', this._onHash);
    document.removeEventListener('click', this._onEditClick, true);

    this._io?.disconnect();
    this._sizer?.disconnect();
    this._idle?.disconnect();
    if (this._ddStage) { this._ddStage.destroy(); this._ddStage = null; }
  }

  renderVals() {
    const lang = this.state.lang;
    // 작품 수에 맞춰 제목 숫자가 바뀜 (Seven of my favorites.)
    const hiddenBase = Object.keys(this.state.workEdits || {}).filter(k => /^base-[0-4]$/.test(k) && this.state.workEdits[k].hidden).length;
    const workCount = 5 - hiddenBase + (this.state.extra || []).length;
    const countWord = ['A few', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'][workCount] || String(workCount);
    const touch = !!(window.matchMedia && matchMedia('(hover: none), (max-width: 700px)').matches);
    const T = {
      ko: {
        heroKicker: '포트폴리오 · 2022',
        heroTag: '나 그렇게 똑똑한 사람 아니고요.',
        scroll: 'Scroll',
        aboutTitle: '코드를 쓰는 것보다\n딸깍 하는 걸 좋아합니다.',
        aboutP1: '안녕하세요 orrn입니다. 코딩을 해서 돈을 좀 벌면 좋겠는데 못 벌고 있고요. 도메인 없어서 눈물 나고요. 잘 짜여진 코드 보면 침 흘리고요.',
        aboutP2: '프로젝트 한 10개 했었던 것 같고요. 절실하게 돈이 필요한 사람입니다.',
        stat1: 'Years shipping',
        stat2: 'Projects',
        stat3: 'Curiosity',
        stat4: 'Clients',
        workTitle: countWord + '\nof my favorites.',
        workHint: touch ? '카드를 옆으로 밀어서 보고, 눌러서 열어보세요.' : '카드에 마우스를 올리면 겹쳐있던 프로젝트가 부채꼴로 펼쳐집니다.',
        archiveTitle: '전체 작업물\n한 눈에.',
        hoverHint: touch ? 'Swipe to browse' : 'Hover to unfold',
        stackTitle: '툴은 계속 바뀌고,\n원칙만 남습니다.',
        timelineTitle: '지금까지의 궤적.',
        contactLine1: '연락하기.',
        contactLine2: '뭔가',
        contactLine3: '만들어요.',
        contactBody: '궁금한 점이나 나누고 싶은 이야기가 있다면 메일로 남겨주세요.',
        sendMail: '메일 보내기',
        copyOr: '또는 눌러서 복사',
        quote: '사랑은 언제나 눈물이 되며 돈만 쓰고 떠난다',
        footer: 'Designed & built with care.',
        doodleTitle: '',
        doodleHint: '',
        doodleLink: '링크 열기',
      },
      en: {
        heroKicker: 'Portfolio · 2022',
        heroTag: 'Full-stack builder who goes a little too deep.',
        scroll: 'Scroll',
        aboutTitle: 'I like taking code away\nmore than writing it.',
        aboutP1: "Hi, I'm orrn. I move across frontend and backend because I want to understand the whole product. Thin interfaces, clear logic — that's what I believe in.",
        aboutP2: 'Lately I care about realtime collaboration, 3D interaction, and well-composed system design. Just a slightly odd person.',
        stat1: 'Years shipping',
        stat2: 'Projects',
        stat3: 'Curiosity',
        stat4: 'Clients',
        workTitle: countWord + '\nof my favorites.',
        workHint: touch ? 'Swipe through the cards, tap one to open it.' : 'Hover the stack — cards fan out like a deck of files.',
        archiveTitle: 'Everything,\nin one view.',
        hoverHint: touch ? 'Swipe to browse' : 'Hover to unfold',
        stackTitle: 'Tools change,\nprinciples remain.',
        timelineTitle: 'The trajectory.',
        contactLine1: "Get in touch.",
        contactLine2: 'make',
        contactLine3: 'something.',
        contactBody: 'Interesting projects, odd ideas, serious offers — all welcome. Email is the fastest way.',
        sendMail: 'Send an email',
        copyOr: 'or click to copy',
        quote: 'Good interfaces disappear. The work is what stays.',
        footer: 'Designed & built with care.',
        doodleTitle: '',
        doodleHint: '',
        doodleLink: 'Open link',
      }
    }[lang];

    // ---- 인라인 편집 덮어쓰기 ----
    const editing = this._editing();
    const ovText = (this.state.content && this.state.content.text) || {};
    const ovOf = (key, def) => {
      let v = ovText[lang + '.' + key];
      // 숫자·링크·이메일은 영어판에서 따로 안 고쳤으면 한국어판 값을 같이 씀
      if (v == null && lang === 'en' && /^(cx\.(stat|email|github)|t\.stat\d)/.test(key)) v = ovText['ko.' + key];
      return v == null ? def : v;
    };
    const CX_DEF = {
      navLogo: 'orrn', navWork: 'Work', navArchive: 'Archive', navDoodle: 'Doodle', navAbout: 'About',
      navStack: 'Stack', navJourney: 'Journey', navContact: 'Contact', heroWord: 'orrn',
      aboutEyebrow: '01 — About', stat1Num: '4', stat1Unit: 'y', stat2Num: '32', stat3Num: '∞', stat4Num: '08',
      workEyebrow: '02 — Selected Work', archiveEyebrow: '03 — Archive', doodleEyebrow: 'Doodle',
      stackEyebrow: '04 — Toolkit', timelineEyebrow: '05 — Journey', contactEyebrow: '06 — Contact',
      email: 'rladnwns54@gmail.com', emailHref: 'mailto:rladnwns54@gmail.com',
      github: 'rladnwns41-ship-it', githubHref: 'https://github.com/rladnwns41-ship-it',
      quoteSign: 'orrn · 2026', footerCopy: '© 2026 ORRN — ',
    };
    const T0 = { ...T };
    const cx = {};
    Object.keys(CX_DEF).forEach(k => { cx[k] = ovOf('cx.' + k, CX_DEF[k]); });
    Object.keys(T).forEach(k => { T[k] = String(ovOf('t.' + k, T[k])).trim(); });
    const EMPTY = '＋ 눌러서 입력';
    const ui = lang === 'ko'
      ? { notice: '공지', close: '공지 닫기', prev: '이전', next: '다음', pick: '두들 선택', off: '지금은 비활성화되어 있습니다', more: '더보기', less: '접기', terms: '이용약관', privacy: '개인정보처리방침', loadFail: '내용을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', retry: '다시 시도' }
      : { notice: 'Notice', close: 'Dismiss notice', prev: 'Previous', next: 'Next', pick: 'Select doodle', off: 'Currently unavailable', more: 'More', less: 'Less', terms: 'Terms', privacy: 'Privacy', loadFail: "Couldn't load the content. Please check your connection.", retry: 'Try again' };
    if (editing) {
      Object.keys(T).forEach(k => { if (!T[k]) T[k] = EMPTY; });
      Object.keys(cx).forEach(k => { if (!cx[k]) cx[k] = EMPTY; });
    }

    const heroWord = cx.heroWord;

    const baseWorks = [
      { title: '메챠 카멜레온', tag: '3D · Multi', stack: 'Web · 3D · Multiplayer', year: '2026', href: 'https://meccha-chameleon-km4t.onrender.com', desc: '웹에서 돌아가게 작게 만들어봤고요. 3D고요 멀티고요.', descEn: "A small take that runs right in the browser. 3D, and multiplayer." },
      { title: 'PR51', tag: 'Pixel RPG', stack: '2D · Multi', year: '2026', href: 'https://pr51.onrender.com', desc: '픽셀 2D RPG고요 멀티고요 아기자기하고요.', descEn: "A cozy 2D pixel RPG with multiplayer." },
      { title: 'DOTVERSE', tag: 'Block · Database', stack: 'Visual Blocks · Realtime DB', year: '2026', href: 'https://dotevers.onrender.com/', desc: '블록 코딩으로 작품을 만들고 실시간 데이터베이스까지 다루는 제작 플랫폼이고요.', descEn: "A platform for building with visual blocks, all the way to a realtime database." },
      { title: 'Coop', tag: 'Messenger · Download', stack: 'Desktop · 1:1 Realtime', year: '2026', href: 'https://drive.usercontent.google.com/download?id=19MTgeIjDL3cLoIMRGYAb-zxCvBJIpFPW&export=download&confirm=t', download: true, desc: '단 한 사람과만 대화하며 같이 나무를 키우는 메신저고요. 누르면 바로 다운로드되고요.', descEn: "A messenger for just two people who grow a tree together. Downloads on click." },
      { title: 'SecLite', tag: 'Security · Download', stack: 'Hardened · Isolated Browser', year: '2026', href: 'https://drive.google.com/drive/folders/1HbKlQEwGvwStandZxj3cuKdcSgR79qDY', desc: '격리랑 하드닝으로 보안 하나는 빡세게 챙긴 브라우저고요. 눌러서 받으시고요.', descEn: "A browser that takes isolation and hardening seriously. Click to download." },
    ];

    const workKey = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9\uac00-\ud7a3]+/g, '-').replace(/^-+|-+$/g, '');
    const workOff = this.state.workOff || {};
    const workClicks = this.state.workClicks || {};
    const workEdits = this.state.workEdits || {};
    const workTitles = baseWorks.map((w, i) => {
      const e = workEdits['base-' + i] || {};
      const m = { ...w, editId: 'base:' + i, clickKey: workKey(w.title), hidden: !!e.hidden, image: '' };
      ['title', 'tag', 'stack', 'year', 'href', 'desc', 'image'].forEach(f => { if (e[f] != null && e[f] !== '') m[f] = e[f]; });
      if (m.desc !== w.desc) m.descEn = '';
      if (e.image === '') m.image = '';
      m.download = /export=download/.test(m.href || '');
      return m;
    }).filter(w => !w.hidden).concat((this.state.extra || []).map(w => ({
      ...w, editId: 'extra:' + w.id, clickKey: w.key || workKey(w.title),
    })));
    const metaOf = (w) => [w.year, w.stack].filter(Boolean).join(' · ');
    const clicksText = (c) => (c ? c + (c === 1 ? ' click' : ' clicks') : '');
    // 설명 안에 붙은 주소는 숨김 (카드 자체가 링크)
    const descOf = (w) => ((lang === 'en' && w.descEn) || w.desc || '').replace(/https?:\/\/\S+/g, '').replace(/ {2,}/g, ' ').trim();
    const clicksOf = (w) => workClicks[w.clickKey] || 0;
    const showToast = (msg) => {
      this.setState({ toast: msg });
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => this.setState({ toast: '' }), 2600);
    };

    // 카드마다 다른 둥근 무늬 (사진을 넣으면 사진이 대신 보임)
    const SHAPES = [
      '<circle cx="100" cy="100" r="92"/>',
      '<g fill="none" stroke="F" stroke-width="17"><circle cx="100" cy="100" r="18"/><circle cx="100" cy="100" r="51"/><circle cx="100" cy="100" r="84"/></g>',
      '<path fill-rule="evenodd" d="M8 100a61 61 0 1 0 122 0a61 61 0 1 0-122 0zM70 100a61 61 0 1 0 122 0a61 61 0 1 0-122 0z"/>',
      '<circle cx="52" cy="52" r="44"/><rect x="104" y="8" width="88" height="88" rx="26"/><rect x="8" y="104" width="88" height="88" rx="26"/><circle cx="148" cy="148" r="44"/>',
      '<rect x="8" y="12" width="184" height="50" rx="25"/><rect x="8" y="75" width="112" height="50" rx="25"/><circle cx="160" cy="100" r="25"/><circle cx="33" cy="163" r="25"/><rect x="74" y="138" width="118" height="50" rx="25"/>',
      [0, 1, 2, 3].map(a => [0, 1, 2, 3].map(b => `<circle cx="${28 + a * 48}" cy="${28 + b * 48}" r="${5 + (a + b) * 2.7}"/>`).join('')).join(''),
    ];
    const SKINS = [['#fff', '#000'], ['#2a2a2a', '#fff'], ['#cfcfcf', '#000']];
    const cardBg = (w, i) => {
      if (w.image) return '#000; color:#fff';
      const [bg, fg] = SKINS[i % SKINS.length];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="${fg}">${SHAPES[i % SHAPES.length].replace(/"F"/g, `"${fg}"`)}</svg>`;
      return `${bg} url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}') 50% 43% / 62% auto no-repeat; color:${fg}`;
    };

    const n = workTitles.length;
    const expanded = this.state.expanded;
    // 카드가 적으면 더 넓게 펼쳐서 제목이 보이게
    const fanStep = Math.max(40, Math.min(150, ((window.innerWidth || 1200) * 0.8 - 320) / Math.max(1, workTitles.length - 1)));

    // 마우스가 있는 칸의 카드만 넓게 벌림. 전체 폭과 앞뒤 순서는 고정이라 깜빡이지 않음
    const hc = expanded && this.state.hoverCard < n ? this.state.hoverCard : -1;
    const fanSpan = fanStep * (n - 1);
    const openGap = 252;
    const spread = hc >= 0 && hc < n - 1 && n > 2 && fanStep < openGap && fanSpan > openGap;
    const tight = spread ? (fanSpan - openGap) / (n - 2) : fanStep;
    const fanXOf = (i) => (spread && i > hc ? (i - 1) * tight + openGap : i * tight) - fanSpan / 2;

    const works = workTitles.map((w, i) => {
      const centerIdx = (n - 1) / 2;
      const rel = i - centerIdx; // -7..7
      // stacked pose (slight offset)
      const stackedX = rel * 2;
      const stackedY = i * 1.2;
      const stackedRot = rel * 0.6;
      // fan pose (arc)
      const lifted = i === hc;
      const fanX = fanXOf(i);
      const fanY = Math.abs(rel) * 6 - (lifted ? 22 : 0);
      const fanRot = (lifted ? 0.25 : 1) * rel * Math.min(4.2, 14 / Math.max(1, (n - 1) / 2));
      const fanRY = rel * -1.5;

      const dx = expanded ? fanX : stackedX;
      const dy = expanded ? fanY : stackedY;
      const rz = expanded ? fanRot : stackedRot;
      const ry = expanded ? fanRY : 0;

      const z = i + 1;
      const wk = w.clickKey;
      const off = !!workOff[wk];
      const hits = workClicks[wk] || 0;

      return {
        ...w,
        num: 'NO. ' + String(i + 1).padStart(2, '0'),
        img: w.image || 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
        imgStyle: w.image ? 'position:absolute; inset:0; width:100%; height:100%; object-fit:cover; border-radius:34px; opacity:0.5; filter:grayscale(1);' : 'display:none;',
        badgeStyle: off
          ? 'position:absolute; inset:0; border-radius:34px; background:rgba(0,0,0,0.78); display:flex; align-items:center; justify-content:center; text-align:center; padding:20px; font-size:12px; letter-spacing:0.12em; color:#d8d8d8; line-height:1.6;'
          : 'display:none;',
        badgeText: ui.off,
        meta: metaOf(w),
        clickLabel: clicksText(hits),
        open: () => {
          // 모서리가 겹친 곳을 눌러도 벌어져 있는 카드가 열리게
          if (hc >= 0 && hc !== i && !touch) { works[hc].open(); return; }
          if (off) { showToast(w.title + ' — ' + ui.off); return; }
          this._bump(wk);
          if (w.download) {
            const a = document.createElement('a');
            a.href = w.href;
            a.rel = 'noopener';
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => a.remove(), 2000);
            return;
          }
          window.open(w.href, '_blank', 'noopener,noreferrer');
        },
        enter: () => {},
        leave: () => {},
        style: `position:absolute; left:50%; top:50%; width:240px; height:340px; border-radius:34px; background:${cardBg(w, i)}; overflow:hidden; box-shadow:0 0 0 2px #000, 0 16px 40px rgba(0,0,0,0.4); transform: translate(-50%,-50%) translateX(${dx}px) translateY(${dy}px) rotateZ(${rz}deg) rotateY(${ry}deg); transform-style:preserve-3d; z-index:${z}; transition: transform ${hc >= 0 ? 0.6 : 0.85}s cubic-bezier(.22,.61,.36,1), box-shadow 0.5s cubic-bezier(.22,.61,.36,1); --dx:${dx}px; --dy:${dy}px; --rz:${rz}deg; --ry:${ry}deg; will-change: transform;`
      };
    });

    const archiveSorted = workTitles
      .map((w, i) => ({ w, i }))
      .sort((a, b) => (clicksOf(b.w) - clicksOf(a.w)) || (a.i - b.i))
      .map(x => x.w);
    const archiveShown = this.state.archiveAll ? archiveSorted : archiveSorted.slice(0, 3);

    const btnBase = 'background:transparent; border:none; color:#000; font-family:inherit; font-size:11px; padding:6px 12px; border-radius:100px; cursor:pointer; letter-spacing:0.08em; transition:all .3s;';
    const btnActive = 'background:#000; color:#fff; ' + btnBase.replace('color:#000;','');
    const koBtnStyle = lang === 'ko' ? 'background:#000; color:#fff; border:none; font-family:inherit; font-size:11px; padding:6px 12px; border-radius:100px; cursor:pointer; letter-spacing:0.08em; transition:all .3s;' : btnBase + ' color:#666;';
    const enBtnStyle = lang === 'en' ? 'background:#000; color:#fff; border:none; font-family:inherit; font-size:11px; padding:6px 12px; border-radius:100px; cursor:pointer; letter-spacing:0.08em; transition:all .3s;' : btnBase + ' color:#666;';

    const scrollToId = (id) => (e) => {
      if (e && e.preventDefault) e.preventDefault();
      const target = document.getElementById(id);
      if (!target) return;
      const startY = window.scrollY;
      const endY = target.getBoundingClientRect().top + startY - 60;
      const dist = endY - startY;
      const dur = Math.min(1400, 600 + Math.abs(dist) * 0.3);
      const t0 = performance.now();
      const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        window.scrollTo({ top: startY + dist * ease(p), behavior: 'instant' });
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const iconRow1 = [], iconRow2 = [], iconRow3 = [];

    const tickerData = [
      { name: 'TypeScript', tag: 'lang' }, { name: 'React', tag: 'ui' }, { name: 'Next.js', tag: 'framework' },
      { name: 'Remix', tag: 'framework' }, { name: 'Node', tag: 'runtime' }, { name: 'Go', tag: 'lang' },
      { name: 'Rust', tag: 'lang' }, { name: 'Postgres', tag: 'db' }, { name: 'Redis', tag: 'cache' },
      { name: 'Three.js', tag: 'gl' }, { name: 'GSAP', tag: 'motion' }, { name: 'Figma', tag: 'design' },
    ];
    const tickerLoop = [...tickerData, ...tickerData];
    const tickerLoop2 = ['systems', 'realtime', 'interaction', 'observability', 'performance', 'craft', 'motion', 'accessibility', 'systems', 'realtime', 'interaction', 'observability', 'performance', 'craft', 'motion', 'accessibility'];

    const s = { width: 28, height: 28 };
    const logos = [
      { name: 'TypeScript', svg: `<svg width="28" height="28" viewBox="0 0 128 128"><rect width="128" height="128" rx="18" fill="#3178C6"/><path fill="#fff" d="M74.5 96V83.7h13.9v-8.2H50v8.2h13.9V96zM89 71.4c-2 3-6.2 5.1-11.6 5.1-5.5 0-10-1.7-13-4.4l3.6-6.3c2.4 2 5.3 3.4 8.6 3.4 3.1 0 4.9-1.2 4.9-3.1 0-2.2-2.4-2.9-6.1-4-6.5-1.9-10.6-4.3-10.6-10.1 0-5.9 4.7-9.9 12.3-9.9 4.8 0 8.7 1.4 11.5 3.8L84.9 52c-2.1-1.6-4.7-2.7-7.3-2.7-2.9 0-4.4 1.2-4.4 2.9 0 2.1 2.5 2.8 6.6 4 6.8 2 10.5 4.7 10.5 10.3 0 2-.4 3.7-1.3 4.9z"/></svg>` },
      { name: 'React', svg: `<svg width="30" height="28" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="2" fill="#61DAFB"/><g stroke="#61DAFB" stroke-width="1" fill="none"><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></g></svg>` },
      { name: 'Next.js', svg: `<svg width="28" height="28" viewBox="0 0 128 128"><circle cx="64" cy="64" r="64" fill="#000"/><path fill="#fff" d="M76 34h8v60l-46-60h-9v60h7V45l45 59h9V34z"/></svg>` },
      { name: 'Node.js', svg: `<svg width="30" height="28" viewBox="0 0 128 128"><path fill="#83CD29" d="M64 4L10 34v60l54 30 54-30V34L64 4zm0 8l45 25v50l-45 25-45-25V37l45-25z"/><path fill="#83CD29" d="M64 44c-8 0-14 3-14 9 0 5 4 7 12 9l4 1c8 1 10 3 10 6s-3 5-9 5-9-2-10-6h-7c1 8 7 12 17 12s16-5 16-11c0-6-4-8-13-10l-4-1c-7-1-9-2-9-5s3-4 8-4c6 0 8 2 9 5h7c-1-6-6-10-16-10z"/></svg>` },
      { name: 'Go', svg: `<svg width="34" height="28" viewBox="0 0 128 96"><path fill="#00ADD8" d="M8 40c-1 0-1 0-1-1l3-4h50v5H8zm-8 12c-1 0-1-1 0-1l4-5h64v5H0zm12 12c-1 0-1 0 0-1l3-4h28v4H12zm60-24c-9 2-15 3-24 5-2 0-2 1-1 3 6 8 6 15 3 25-4 12-13 20-25 22-20 3-33-9-32-27 1-17 12-30 28-33 15-3 27 2 33 15 4 7 3 14-1 20l-6-1c4-6 5-11 1-17-4-6-13-8-21-6-11 3-19 12-19 24 0 12 10 21 22 19 8-1 15-6 18-14 1-2 0-3-1-3l-13 1c-1 0-1-1-1-2l3-4c1-1 2-1 3-1h32c1 0 2 0 1 2-1 4-4 8-6 10 5 3 11 5 18 5s13-3 17-8c3-4 4-9 4-14 0-14-13-22-27-19z"/></svg>` },
      { name: 'Rust', svg: `<svg width="30" height="28" viewBox="0 0 128 128"><g fill="#DEA584"><circle cx="64" cy="64" r="52" fill="#DEA584"/><path fill="#000" d="M64 20L52 34h-14v14L24 60v8l14 12v14h14l12 14 12-14h14v-14l14-12v-8l-14-12V34h-14L64 20zm0 10l8 10h10v10l10 8v6l-10 8v10h-10l-8 10-8-10h-10v-10l-10-8v-6l10-8V40h10l8-10z"/></g></svg>` },
      { name: 'Postgres', svg: `<svg width="28" height="28" viewBox="0 0 128 128"><path fill="#336791" d="M64 8c-32 0-56 20-56 48 0 32 26 64 56 64s56-32 56-64c0-28-24-48-56-48z"/><path fill="#fff" d="M44 50c0-6 5-10 12-10 5 0 9 2 11 5-2 1-3 3-3 5 0 3 2 5 5 5s5-2 5-5c0-8-8-14-18-14-13 0-22 8-22 20 0 14 12 24 26 24 3 0 5 0 8-1v-8c-3 1-5 2-8 2-9 0-16-6-16-14 0-5 4-9 10-9zm40 0v40h-7V50h7z"/></svg>` },
      { name: 'Redis', svg: `<svg width="30" height="28" viewBox="0 0 128 128"><path fill="#DC382D" d="M126 76c0 4-6 8-16 12-9 4-32 10-48 10s-39-6-49-10c-9-4-15-8-15-12V52c0 4 6 8 15 12 10 4 33 10 49 10s39-6 48-10c10-4 16-8 16-12v24z"/><path fill="#912626" d="M126 52c0 4-6 8-16 12-9 4-32 10-48 10s-39-6-49-10c-9-4-15-8-15-12s6-8 15-12c10-4 33-10 49-10s39 6 48 10c10 4 16 8 16 12z"/></svg>` },
      { name: 'Three.js', svg: `<svg width="28" height="28" viewBox="0 0 128 128"><path fill="#eaeaea" d="M64 8L10 116l108-30L64 8zm0 24l32 62-58 15L64 32z"/></svg>` },
      { name: 'GraphQL', svg: `<svg width="28" height="28" viewBox="0 0 128 128"><path fill="#E10098" d="M64 4L14 32v64l50 28 50-28V32L64 4zm0 12l40 22v52l-40 22-40-22V38l40-22z"/><circle cx="64" cy="16" r="6" fill="#E10098"/><circle cx="112" cy="32" r="6" fill="#E10098"/><circle cx="112" cy="96" r="6" fill="#E10098"/><circle cx="64" cy="112" r="6" fill="#E10098"/><circle cx="16" cy="96" r="6" fill="#E10098"/><circle cx="16" cy="32" r="6" fill="#E10098"/></svg>` },
      { name: 'Docker', svg: `<svg width="34" height="28" viewBox="0 0 128 96"><path fill="#2496ED" d="M120 40c-3-2-9-3-14-2-1-4-3-8-6-11l-2-2-2 2c-4 4-6 10-5 15 1 3 3 6 5 8-4 2-11 3-13 3H8c-1 0-2 1-2 2-1 8 1 17 6 24 6 8 15 12 27 12 26 0 45-12 54-33 3 0 10 0 13-6l1-2-2-2c-1 0-4-2-6-3zM24 40h13v11H24V40zm16 0h13v11H40V40zm16 0h12v11H56V40zm16 0h12v11H72V40zM40 24h13v11H40V24zm16 0h12v11H56V24zm16 0h12v11H72V24zm0-16h12v11H72V8z"/></svg>` },
      { name: 'Figma', svg: `<svg width="20" height="28" viewBox="0 0 90 128"><path fill="#F24E1E" d="M22 0h23v43H22C10 43 0 33 0 22S10 0 22 0z"/><path fill="#A259FF" d="M45 43h23c12 0 22-10 22-22S80 0 68 0H45v43z"/><path fill="#0ACF83" d="M45 86h23c12 0 22-10 22-22s-10-22-22-22H45v44z"/><path fill="#FF7262" d="M22 86h23V43H22C10 43 0 53 0 64s10 22 22 22z"/><circle cx="67" cy="107" r="21" fill="#1ABCFE"/></svg>` },
    ];
    const logosDsi = logos.map(l => ({ ...l, dsi: { __html: l.svg } }));
    const logoLoop = [...logosDsi, ...logosDsi];

    const stackCatsDef = [
      { label: 'Frontend', count: '05', list: ['React', 'Next.js', 'Remix', 'Svelte', 'Astro'] },
      { label: 'Backend', count: '05', list: ['Node', 'Go', 'Elixir', 'Rust', 'Python'] },
      { label: 'Data', count: '04', list: ['Postgres', 'Redis', 'Kafka', 'ClickHouse'] },
      { label: 'Craft', count: '05', list: ['Figma', 'GSAP', 'Three.js', 'WebGL', 'Motion'] },
    ];

    const d = new Date();
    const localTime = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;

    const timelineDef = [
      { year: '2026', role: '데이터베이스', desc: '데이터를 저장하고 꺼내는 법을 배우는 중이고요.', roleEn: 'Databases', descEn: 'Learning how to store data and get it back out.' },
      { year: '2025', role: 'HTML · Python', desc: '진짜 코드를 만지기 시작한 해고요.', roleEn: 'HTML · Python', descEn: 'The year I started touching real code.' },
      { year: '2024', role: '구글 사이트', desc: '드래그로 뭐든 만들 수 있다는 걸 알게 됐고요.', roleEn: 'Google Sites', descEn: 'Found out you can build anything by dragging.' },
      { year: '2023', role: '스크래치', desc: '블록 코딩으로 논리의 맛을 봤고요.', roleEn: 'Scratch', descEn: 'Got my first taste of logic with block coding.' },
      { year: '2022', role: '엔트리 시작', desc: '여기가 진짜 처음이고요.', roleEn: 'Started with Entry', descEn: 'This is where it all began.' },
    ];

    // 편집 가능한 목록 (저장된 게 있으면 그걸 사용)
    const lists = (this.state.content && this.state.content.lists) || {};
    const timelineSrc = Array.isArray(lists.timeline) ? lists.timeline : timelineDef;
    const stackSrc = Array.isArray(lists.stackCats) ? lists.stackCats : stackCatsDef.map(c => ({ label: c.label, list: c.list }));
    const timeline = timelineSrc.map((e, i) => ({ ...e, i, role: (lang === 'en' && e.roleEn) || e.role, desc: (lang === 'en' && e.descEn) || e.desc }));
    const stackCats = stackSrc.map((c, i) => ({ ...c, i, list: c.list || [], count: String((c.list || []).length).padStart(2, '0') }));

    // 편집기에서 쓰는 원본 값
    this._raw = {
      text: (key) => {
        const [kind, k] = [key.slice(0, key.indexOf('.')), key.slice(key.indexOf('.') + 1)];
        if (kind === 't') return ovOf('t.' + k, T0[k] || '');
        return ovOf('cx.' + k, CX_DEF[k] || '');
      },
      works: workTitles,
      lists: { timeline: timelineSrc, stackCats: stackSrc },
    };

    // ---- Doodle (coverflow) — 올린 두들만 ----
    const ddItems = this._ddItems();
    const ddI = this._ddIndex(ddItems);
    const ddCur = ddItems[ddI];
    const ddShow = ddItems.length > 0 || editing;

    return {
      t: T,
      heroWord1: heroWord,
      trackRef: this.trackRef,
      cx,
      ui,
      editing,
      showEditBar: !!(this.state.authed && !this.state.isAdmin),
      ddShow,
      editToggleLabel: editing ? '편집 중 — 끄기' : '편집 켜기',
      editHint: editing ? '노란 점선을 누르면 수정돼요' : '지금은 방문자 화면이에요',
      toggleEdit: () => {
        const on = !this.state.editOn;
        try { localStorage.setItem('digEditOff', on ? '0' : '1'); } catch (e) { /* ignore */ }
        this.setState({ editOn: on });
      },
      editLogout: () => { if (this._auth) this._auth.signOut(); },
      addWork2: () => this._openWork('new'),
      addDoodle: () => this._openDoodle('new'),
      addTimeline: () => this._openListItem('timeline', -1),
      addStackCat: () => this._openListItem('stackCats', -1),
      addNotice: () => this._openNotice('new'),

      doodleStageRef: this.doodleStageRef,
      doodleFlowRef: this.doodleFlowRef,
      navDoodle: scrollToId('doodle'),
      ddTitleStyle: T.doodleTitle ? '' : 'display:none;',
      ddHintStyle: T.doodleHint ? '' : 'display:none;',
      ddFlowStyle: ddItems.length ? '' : 'display:none;',
      ddEmptyStyle: ddItems.length ? 'display:none;' : '',
      ddNavStyle: ddItems.length > 1 ? '' : 'display:none;',
      ddEditId: ddCur ? ddCur.id : '',
      ddName: ddCur ? ddCur.name : '',
      ddDesc: ddCur ? ddCur.desc : '',
      ddCount: ddItems.length > 1 ? String(ddI + 1).padStart(2, '0') + ' / ' + String(ddItems.length).padStart(2, '0') : '',
      ddLink: ddCur && ddCur.link ? ddCur.link : '#',
      ddLinkLabel: T.doodleLink + ' ↗',
      ddLinkStyle: ddCur && ddCur.link ? '' : 'display:none;',
      ddPrev: () => this._ddGo(-1),
      ddNext: () => this._ddGo(1),
      ddCards: ddItems.map((d, i) => {
        const rel = i - ddI, a = Math.abs(rel), r = Math.max(-2, Math.min(2, rel));
        return {
          img: d.image || 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
          pick: () => { if (rel !== 0) this.setState({ ddSel: i }); },
          style: `transform:translate(-50%,-50%) translateX(${rel * 58}%) rotateY(${r * -30}deg) scale(${Math.max(0.55, 1 - a * 0.16)}); z-index:${20 - a}; opacity:${a > 2 ? 0 : 1 - a * 0.3}; pointer-events:${a > 2 || a === 0 ? 'none' : 'auto'};`,
        };
      }),
      ddDots: ddItems.map((d, i) => ({
        go: () => this.setState({ ddSel: i }),
        style: i === ddI
          ? 'width:26px; height:6px; border-radius:9px; background:#000; border:none; padding:0; cursor:pointer; transition:width .4s;'
          : 'width:6px; height:6px; border-radius:9px; background:#bbb; border:none; padding:0; cursor:pointer; transition:width .4s;',
      })),
      langLabel: lang === 'ko' ? 'EN' : 'KO',
      toggleLang: () => this.setLang(lang === 'ko' ? 'en' : 'ko'),
      setKo: () => this.setLang('ko'),
      setEn: () => this.setLang('en'),
      koBtnStyle,
      enBtnStyle,
      navWork: scrollToId('work'),
      navArchive: scrollToId('archive'),
      navAbout: scrollToId('about'),
      navStack: scrollToId('stack'),
      navTimeline: scrollToId('timeline'),
      navContact: scrollToId('contact'),
      tickerLoop,
      tickerLoop2,
      iconRow1,
      iconRow2,
      iconRow3,
      hideIcon: (e) => { const tile = e.target.closest('div'); if (tile) tile.style.display = 'none'; },
      works,
      logoLoop,
      stackCats,
      archive: archiveShown.map((w, i) => ({
        ...w,
        num: String(i + 1).padStart(2, '0'),
        desc: descOf(w),
        meta: metaOf(w),
        clickLabel: workOff[w.clickKey] ? ui.off : clicksText(clicksOf(w)),
        hit: (e) => {
          const k = w.clickKey;
          if (workOff[k]) {
            if (e && e.preventDefault) e.preventDefault();
            showToast(w.title + ' — ' + ui.off);
            return;
          }
          this._bump(k);
        },
      })),
      archiveCount: String(workTitles.length).padStart(2, '0'),
      archiveShownCount: String(archiveShown.length).padStart(2, '0'),
      moreLabel: this.state.archiveAll ? ui.less : ui.more + ' (' + (workTitles.length - archiveShown.length) + ')',
      moreStyle: workTitles.length > 3
        ? 'margin:32px auto 0; display:block; padding:18px 36px; border-radius:100px; background:#fff; border:2px solid #000; color:#000; font-family:inherit; font-weight:700; font-size:16px; cursor:pointer; transition:all .3s;'
        : 'display:none;',
      toggleArchive: () => {
        this.setState({ archiveAll: !this.state.archiveAll });
        requestAnimationFrame(() => this._observeReveal());
        setTimeout(() => this._observeReveal(), 80);
        setTimeout(() => this._observeReveal(), 320);
      },
      timeline,
      localTime,
      heroRef: this.heroRef,
      stackRef: this.stackRef,
      cursorRef: this.cursorRef,
      loaderStyle: this.state.loaded
        ? 'clip-path:circle(0% at 50% 50%); visibility:hidden; pointer-events:none;'
        : '',
      loadFail: this.state.loadFail,
      retryLoad: () => location.reload(),
      loaderRef: this.loaderRef = this.loaderRef || React.createRef(),
      loaderLogoRef: this.loaderLogoRef = this.loaderLogoRef || React.createRef(),
      loaderMetaRef: this.loaderMetaRef = this.loaderMetaRef || React.createRef(),
      loaderBarRef: this.loaderBarRef = this.loaderBarRef || React.createRef(),
      loaderPctRef: this.loaderPctRef = this.loaderPctRef || React.createRef(),

      // notices (public banner) — hide dismissed (편집 중엔 전부 보임)
      notices: this.state.notices
        .filter(n => editing || !this.state.dismissed[n.id])
        .map(n => ({
          ...n,
          dismiss: () => {
            const dismissed = { ...this.state.dismissed, [n.id]: true };
            try { localStorage.setItem('digNoticeOff', JSON.stringify(dismissed)); } catch (e) { /* ignore */ }
            this.setState({ dismissed });
          },
        })),
      hasNotices: this.state.notices.filter(n => editing || !this.state.dismissed[n.id]).length > 0,

      // toast
      hasToast: !!this.state.toast,
      toastMsg: this.state.toast,

      // admin
      isAdmin: this.state.isAdmin,
      authed: this.state.authed,
      notAuthed: !this.state.authed,
      hasError: !!this.state.error,
      errorMsg: this.state.error,
      emailVal: this.state.email,
      pwVal: this.state.pw,
      onEmail: (e) => this.setState({ email: e.target.value }),
      onPw: (e) => this.setState({ pw: e.target.value }),
      onPwKey: (e) => { if (e.key === 'Enter') this._login(); },
      doLogin: () => this._login(),
      doLogout: () => { if (this._auth) this._auth.signOut(); },
      closeAdmin: (e) => { if (e && e.preventDefault) e.preventDefault(); this._goSite(); },
      progressRef: this.progressRef,
      expandStack: () => { this._fanAt = performance.now(); this.setState({ expanded: true, hoverCard: -1 }); },
      hoverStack: (e) => {
        if (touch) return;
        const box = e.currentTarget.getBoundingClientRect();
        this._fanX = e.clientX - (box.left + box.width / 2);
        const pickCard = () => {
          this._fanTimer = 0;
          if (!this.state.expanded) return;
          const at = Math.floor((this._fanX + fanSpan / 2 + 120) / fanStep);
          const next = this._fanX > fanSpan / 2 + 150 || at < 0 ? -1 : Math.min(n - 1, at);
          if (next !== this.state.hoverCard) this.setState({ hoverCard: next });
        };
        // 다 펼쳐진 다음부터 카드를 고름
        const wait = 500 - (performance.now() - (this._fanAt || 0));
        if (wait <= 0) pickCard();
        else if (!this._fanTimer) this._fanTimer = setTimeout(pickCard, wait);
      },
      collapseStack: () => { clearTimeout(this._fanTimer); this._fanTimer = 0; this.setState({ expanded: false, hoverCard: -1 }); },
    };
  }
}

  return Component;
};

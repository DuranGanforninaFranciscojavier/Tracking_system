(() => {
  'use strict';

  const STORAGE_PREFIX = 'p016_day_';
  const CFG_KEY = 'p016_sync_cfg';
  const CATALOG_KEY = 'p016_custom_catalog';
  const QUEUE_KEY = 'p016_sync_queue';

  const DEFAULT_LAB_TAGS = {
    'Ejecución técnica': [
      'imprevisto-tecnico', 'fallo-medida', 'falta-material', 'fallo-herramienta',
      'error-propio', 'remate-pesado', 'ejecucion-limpia', 'problema-resuelto', 'aprendizaje'
    ],
    'Coordinación y personas': [
      'mala-coordinacion', 'espera-terceros', 'cambio-planes', 'cliente-dificil',
      'tension-entorno', 'presion-plazos', 'buen-ambiente', 'cliente-satisfecho', 'autonomia-alta'
    ],
    'Cuerpo y entorno': [
      'desgaste-fisico', 'clima-adverso', 'jornada-larga', 'desplazamiento-largo',
      'molestia-fisica', 'ritmo-fluido', 'jornada-ligera'
    ],
    'Operación mental': [
      'bloqueo', 'dispersion', 'tedio', 'sobrecarga', 'foco-alto', 'flujo'
    ]
  };

  const DEFAULT_EMOTIONS = {
    pos_alta: { label: 'Pos + Alta energía', items: ['entusiasmo', 'alegria', 'interes-foco'] },
    pos_baja: { label: 'Pos + Baja energía', items: ['calma', 'alivio', 'satisfaccion'] },
    neg_alta: { label: 'Neg + Alta energía', items: ['ansiedad', 'frustracion', 'enfado'] },
    neg_baja: { label: 'Neg + Baja energía', items: ['apatia', 'agotamiento', 'tristeza'] }
  };

  const MODE_LABELS = {
    sofa: 'Sofá',
    escritorio: 'Escritorio ★',
    social: 'Social',
    recados: 'Recados / Ayuda'
  };

  // Eje de tramos de tarde: 14:00 (840) a 04:00 día siguiente (1680)
  const TRAMO_MIN = 14 * 60;
  const TRAMO_MAX = 28 * 60;

  // Eje lógico de sueño: 05:00 (300) a 05:00 día siguiente (1740)
  const SUENO_FULL_MIN = 5 * 60;
  const SUENO_FULL_MAX = 29 * 60;
  const SUENO_ZOOM_LAB = { min: 21 * 60 + 30, max: 25 * 60, label: 'Zoom laborable (21:30–01:00)' };
  const SUENO_ZOOM_FINDE = { min: 22 * 60, max: 28 * 60 + 30, label: 'Zoom finde (22:00–04:30)' };

  let currentDiaLogico = computeDiaLogico(new Date());
  let state = null;
  let customCatalog = loadCustomCatalog();
  let syncCfg = loadSyncCfg();
  let suenoFull24h = false;
  let activeTechTab = 'json';
  let exprDraft = { id: null, texto: '', bloque: inferBloque(new Date()), valencia: null, emociones: [] };
  let liveTimer = null;

  // ---------- Utilities ----------
  function pad2(n) { return String(n).padStart(2, '0'); }

  function computeDiaLogico(date) {
    const d = new Date(date.getTime());
    if (d.getHours() < 5) d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function shiftDiaLogico(diaStr, deltaDays) {
    const [y, m, d] = diaStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays, 12, 0, 0);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function isWeekendDia(diaStr) {
    const [y, m, d] = diaStr.split('-').map(Number);
    const dow = new Date(y, m - 1, d, 12, 0, 0).getDay();
    return dow === 0 || dow === 6;
  }

  function inferBloque(date) {
    const mins = date.getHours() * 60 + date.getMinutes();
    if (mins >= 300 && mins < 480) return 'manana';       // 05:00 - 08:00
    if (mins >= 480 && mins < 960) return 'trabajo';      // 08:00 - 16:00
    if (mins >= 960 && mins < 1065) return 'sobremesa';   // 16:00 - 17:45
    if (mins >= 1065 && mins < 1290) return 'tarde';      // 17:45 - 21:30
    return 'noche';                                       // 21:30 - 05:00
  }

  function minsToHHMM(totalMins) {
    const m = ((Math.round(totalMins) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  }

  function nowLogicalMins() {
    const d = new Date();
    let m = d.getHours() * 60 + d.getMinutes();
    if (m < 300) m += 1440;
    return m;
  }

  function normalizeSlug(str) {
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  // ---------- Storage ----------
  function createEmptyDay(diaStr) {
    return {
      dia_logico: diaStr,
      tipo_dia: isWeekendDia(diaStr) ? 'finde_festivo' : 'laborable',
      dia_atipico: false,
      updated_at: new Date().toISOString(),
      checkins: {
        llegada: null,
        comer: null,
        ducha: null,
        active_mode: null // { mode, start_min, start_iso }
      },
      laboral: {
        balance: null,
        desgaste: null,
        factores: [],
        positivo: ''
      },
      sobremesa_tarde: {
        recepcion_hogar: null,
        ducha: null, // antes_comer | tarde_noche | sin_ducha
        tramos: [],  // { id, mode, inicio_min, fin_min }
        trabajo_movil: null,
        hora_acostarse_min: null
      },
      expresiones: [] // { id, timestamp_iso, bloque, texto, valencia, emociones }
    };
  }

  function loadDay(diaStr) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + diaStr);
      if (!raw) return createEmptyDay(diaStr);
      const parsed = JSON.parse(raw);
      return Object.assign(createEmptyDay(diaStr), parsed);
    } catch {
      return createEmptyDay(diaStr);
    }
  }

  function saveDayLocal(markQueue = true) {
    state.updated_at = new Date().toISOString();
    localStorage.setItem(STORAGE_PREFIX + state.dia_logico, JSON.stringify(state));
    if (markQueue && syncCfg.url && syncCfg.token) {
      addToSyncQueue(state.dia_logico);
    }
    updateMetaIndicators();
    renderTechPanel();
  }

  function loadCustomCatalog() {
    try {
      const raw = localStorage.getItem(CATALOG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { labTags: {}, emotions: { pos_alta: [], pos_baja: [], neg_alta: [], neg_baja: [] } };
  }

  function saveCustomCatalog() {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(customCatalog));
  }

  function loadSyncCfg() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { url: '', token: '' };
  }

  function getSyncQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; }
  }

  function addToSyncQueue(diaStr) {
    const q = new Set(getSyncQueue());
    q.add(diaStr);
    localStorage.setItem(QUEUE_KEY, JSON.stringify([...q]));
  }

  function removeFromSyncQueue(diaStr) {
    const q = getSyncQueue().filter((d) => d !== diaStr);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  }

  // ---------- Float Slider Component (null vs 0.00) ----------
  function mountFloatSlider(containerId, opts) {
    const container = document.getElementById(containerId);
    container.innerHTML = `
      <div class="field-head">
        <span class="field-label">${opts.label}${opts.badge ? ` <span class="pill">${opts.badge}</span>` : ''}</span>
        <div class="slider-controls">
          <span class="val-badge is-null" data-val>—</span>
          <button type="button" class="btn-sm btn-ghost" data-zero>0.00</button>
          <button type="button" class="btn-sm btn-ghost" data-null title="Dejar vacío (null)">×</button>
        </div>
      </div>
      <div class="slider-wrap">
        <div class="slider-track">
          ${opts.bipolar ? '<div class="slider-center-mark"></div>' : ''}
          <div class="slider-fill" data-fill style="opacity:0;"></div>
        </div>
        <input class="float-range is-null" type="range" min="${opts.min}" max="${opts.max}" step="0.01" value="0" data-range />
      </div>
      <div class="slider-anchors">
        <span>${opts.leftLabel}</span>
        <span>${opts.midLabel || ''}</span>
        <span>${opts.rightLabel}</span>
      </div>
    `;

    const range = container.querySelector('[data-range]');
    const valEl = container.querySelector('[data-val]');
    const fillEl = container.querySelector('[data-fill]');

    function paint(val) {
      if (val === null || val === undefined || Number.isNaN(val)) {
        valEl.textContent = '—';
        valEl.classList.add('is-null');
        range.classList.add('is-null');
        range.value = opts.bipolar ? 0 : opts.min;
        fillEl.style.opacity = '0';
      } else {
        const num = Number(val);
        valEl.textContent = (opts.bipolar && num > 0 ? '+' : '') + num.toFixed(2);
        valEl.classList.remove('is-null');
        range.classList.remove('is-null');
        range.value = num;
        fillEl.style.opacity = '1';
        if (opts.bipolar) {
          const pct = ((num - opts.min) / (opts.max - opts.min)) * 100;
          if (num >= 0) {
            fillEl.style.left = '50%';
            fillEl.style.width = `${pct - 50}%`;
            fillEl.style.background = 'var(--accent)';
          } else {
            fillEl.style.left = `${pct}%`;
            fillEl.style.width = `${50 - pct}%`;
            fillEl.style.background = 'var(--red)';
          }
        } else {
          const pct = ((num - opts.min) / (opts.max - opts.min)) * 100;
          fillEl.style.left = '0%';
          fillEl.style.width = `${pct}%`;
          fillEl.style.background = opts.color || 'var(--accent)';
        }
      }
    }

    range.addEventListener('input', () => {
      const v = Number(parseFloat(range.value).toFixed(2));
      paint(v);
      opts.onChange(v);
    });

    container.querySelector('[data-zero]').addEventListener('click', () => {
      paint(0);
      opts.onChange(0);
    });

    container.querySelector('[data-null]').addEventListener('click', () => {
      paint(null);
      opts.onChange(null);
    });

    return { set: paint };
  }

  const sliders = {};

  function initSliders() {
    sliders.labBalance = mountFloatSlider('slider-lab-balance', {
      label: 'Balance emocional de jornada',
      min: -10, max: 10, bipolar: true,
      leftLabel: '-10 · Muy negativo', midLabel: '0 · Neutro', rightLabel: '+10 · Muy positivo',
      onChange: (v) => { state.laboral.balance = v; saveDayLocal(); }
    });

    sliders.labDesgaste = mountFloatSlider('slider-lab-desgaste', {
      label: 'Desgaste físico / mental',
      min: 0, max: 10, bipolar: false, color: 'var(--amber)',
      leftLabel: '0 · Ligero', rightLabel: '10 · Agotador',
      onChange: (v) => { state.laboral.desgaste = v; saveDayLocal(); }
    });

    sliders.hogar = mountFloatSlider('slider-hogar', {
      label: 'Recepción del hogar (Sobremesa)',
      min: -10, max: 10, bipolar: true,
      leftLabel: '-10 · Sobrecargada', midLabel: '0 · Neutra/ausente', rightLabel: '+10 · Cálida',
      onChange: (v) => { state.sobremesa_tarde.recepcion_hogar = v; saveDayLocal(); }
    });

    sliders.trabajoMovil = mountFloatSlider('slider-trabajo-movil', {
      label: 'Trabajo móvil (agentes IA)',
      badge: 'Fase 2: auto',
      min: 0, max: 10, bipolar: false, color: 'var(--purple)',
      leftLabel: '0 · Nada', midLabel: 'Sensación percibida', rightLabel: '10 · Muy presente',
      onChange: (v) => { state.sobremesa_tarde.trabajo_movil = v; saveDayLocal(); }
    });

    sliders.exprValencia = mountFloatSlider('slider-expr-valencia', {
      label: 'Valencia (opcional)',
      min: -10, max: 10, bipolar: true,
      leftLabel: '-10', midLabel: '0', rightLabel: '+10',
      onChange: (v) => { exprDraft.valencia = v; }
    });
  }

  // ---------- Check-ins ----------
  function handleCheckinEvent(evName) {
    const now = new Date();
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    state.checkins[evName] = hhmm;

    if (evName === 'ducha') {
      state.sobremesa_tarde.ducha = state.checkins.comer ? 'tarde_noche' : 'antes_comer';
      showToast(`Ducha marcada (${hhmm})`);
    } else {
      showToast(`Check-in "${evName}" a las ${hhmm}`);
    }
    saveDayLocal();
    renderAll();
  }

  function stopActiveMode(createTramo = true) {
    const active = state.checkins.active_mode;
    if (!active) return;
    if (createTramo) {
      const endMin = Math.min(TRAMO_MAX, Math.max(TRAMO_MIN + 5, Math.round(nowLogicalMins() / 5) * 5));
      const startMin = Math.min(endMin - 5, Math.max(TRAMO_MIN, Math.round(active.start_min / 5) * 5));
      state.sobremesa_tarde.tramos.push({
        id: uid(),
        mode: active.mode,
        inicio_min: startMin,
        fin_min: Math.max(startMin + 5, endMin)
      });
    }
    state.checkins.active_mode = null;
  }

  function handleCheckinMode(mode) {
    const active = state.checkins.active_mode;
    if (active && active.mode === mode) {
      stopActiveMode(true);
      showToast(`Tramo de ${MODE_LABELS[mode]} cerrado`);
    } else {
      if (active) stopActiveMode(true);
      state.checkins.active_mode = {
        mode,
        start_min: nowLogicalMins(),
        start_iso: new Date().toISOString()
      };
      showToast(`Iniciado: ${MODE_LABELS[mode]}`);
    }
    saveDayLocal();
    renderAll();
  }

  function renderCheckins() {
    document.getElementById('ckLlegadaTime').textContent = state.checkins.llegada || '--:--';
    document.getElementById('ckComerTime').textContent = state.checkins.comer || '--:--';
    document.getElementById('ckDuchaTime').textContent = state.checkins.ducha || '--:--';

    const active = state.checkins.active_mode;
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      const m = btn.dataset.mode;
      const isRun = active && active.mode === m;
      btn.classList.toggle('running', Boolean(isRun));
      const st = btn.querySelector('[data-mode-status]');
      st.textContent = isRun ? `Desde ${minsToHHMM(active.start_min)}` : 'Iniciar';
    });

    const bar = document.getElementById('activeSessionBar');
    if (active) {
      bar.classList.remove('hidden');
      const elapsed = Math.max(0, Math.round((Date.now() - new Date(active.start_iso).getTime()) / 60000));
      document.getElementById('activeSessionText').textContent =
        `En curso: ${MODE_LABELS[active.mode]} · desde ${minsToHHMM(active.start_min)} (${elapsed} min)`;
    } else {
      bar.classList.add('hidden');
    }
  }

  // ---------- Selectbox Laboral ----------
  function getMergedLabCatalog() {
    const merged = {};
    for (const fam of Object.keys(DEFAULT_LAB_TAGS)) {
      const extra = customCatalog.labTags[fam] || [];
      merged[fam] = [...new Set([...DEFAULT_LAB_TAGS[fam], ...extra])];
    }
    return merged;
  }

  function renderLabTags() {
    const selectedWrap = document.getElementById('labSelectedTags');
    const countEl = document.getElementById('labTagCount');
    countEl.textContent = `${state.laboral.factores.length} / 4`;
    selectedWrap.innerHTML = '';

    state.laboral.factores.forEach((tag) => {
      const chip = document.createElement('span');
      chip.className = 'chip selected';
      chip.innerHTML = `${tag} <span class="x-btn">×</span>`;
      chip.addEventListener('click', () => {
        state.laboral.factores = state.laboral.factores.filter((t) => t !== tag);
        saveDayLocal();
        renderLabTags();
      });
      selectedWrap.appendChild(chip);
    });
  }

  function renderLabDropdown(queryText) {
    const dd = document.getElementById('labTagDropdown');
    const qNorm = normalizeSlug(queryText || '');
    const catalog = getMergedLabCatalog();
    dd.innerHTML = '';
    let exactMatch = false;
    let totalMatches = 0;

    for (const [fam, tags] of Object.entries(catalog)) {
      const matches = tags.filter((t) => !qNorm || t.includes(qNorm));
      if (tags.includes(qNorm)) exactMatch = true;
      if (!matches.length) continue;
      totalMatches += matches.length;

      const title = document.createElement('div');
      title.className = 'tag-family-title';
      title.textContent = fam;
      dd.appendChild(title);

      const list = document.createElement('div');
      list.className = 'chip-list';
      matches.forEach((t) => {
        const isSel = state.laboral.factores.includes(t);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.textContent = t;
        chip.addEventListener('click', () => {
          if (isSel) {
            state.laboral.factores = state.laboral.factores.filter((x) => x !== t);
          } else {
            if (state.laboral.factores.length >= 4) {
              showToast('Máximo 4 factores objetivos');
              return;
            }
            state.laboral.factores.push(t);
          }
          saveDayLocal();
          renderLabTags();
          renderLabDropdown(document.getElementById('labTagSearch').value);
        });
        list.appendChild(chip);
      });
      dd.appendChild(list);
    }

    if (qNorm && !exactMatch) {
      const words = qNorm.split('-').filter(Boolean);
      const box = document.createElement('div');
      box.className = 'create-tag-box';
      if (words.length > 3) {
        box.innerHTML = `<span class="subtext">Regla atómica: usa de 1 a 3 palabras (ahora: ${words.length}).</span>`;
      } else {
        const sel = document.createElement('select');
        sel.style.cssText = 'width:auto;padding:6px;font-size:0.78rem;';
        Object.keys(DEFAULT_LAB_TAGS).forEach((f) => {
          const opt = document.createElement('option');
          opt.value = f;
          opt.textContent = f;
          sel.appendChild(opt);
        });
        const btn = document.createElement('button');
        btn.className = 'btn-sm btn-primary';
        btn.textContent = `+ Crear "${qNorm}"`;
        btn.addEventListener('click', () => {
          const fam = sel.value;
          customCatalog.labTags[fam] = customCatalog.labTags[fam] || [];
          if (!customCatalog.labTags[fam].includes(qNorm)) {
            customCatalog.labTags[fam].push(qNorm);
            saveCustomCatalog();
          }
          if (state.laboral.factores.length < 4 && !state.laboral.factores.includes(qNorm)) {
            state.laboral.factores.push(qNorm);
            saveDayLocal();
          }
          document.getElementById('labTagSearch').value = '';
          renderLabTags();
          renderLabDropdown('');
          showToast(`Etiqueta "${qNorm}" añadida`);
        });
        box.appendChild(sel);
        box.appendChild(btn);
      }
      dd.appendChild(box);
    } else if (!totalMatches) {
      dd.innerHTML = '<span class="subtext">Sin coincidencias.</span>';
    }
  }

  // ---------- Tramos de tarde (slider de doble punto) ----------
  function addTramoManual(mode) {
    const defaultStart = Math.max(TRAMO_MIN, Math.min(TRAMO_MAX - 60, Math.round(nowLogicalMins() / 15) * 15 - 60));
    state.sobremesa_tarde.tramos.push({
      id: uid(),
      mode,
      inicio_min: defaultStart,
      fin_min: Math.min(TRAMO_MAX, defaultStart + 60)
    });
    saveDayLocal();
    renderTramos();
  }

  function renderTramos() {
    const wrap = document.getElementById('tramosList');
    wrap.innerHTML = '';
    if (!state.sobremesa_tarde.tramos.length) {
      wrap.innerHTML = '<p class="subtext" style="margin-bottom:6px;">Sin tramos aún. Pulsa un check-in o añade uno abajo.</p>';
      return;
    }

    state.sobremesa_tarde.tramos.forEach((tr) => {
      const card = document.createElement('div');
      card.className = 'tramo-card';
      const dur = Math.max(0, tr.fin_min - tr.inicio_min);

      card.innerHTML = `
        <div class="tramo-head">
          <strong>${MODE_LABELS[tr.mode] || tr.mode}</strong>
          <div class="day-nav-group">
            <span class="tramo-time" data-tr-time>${minsToHHMM(tr.inicio_min)} – ${minsToHHMM(tr.fin_min)} (${dur} min)</span>
            <button type="button" class="btn-sm btn-ghost" data-del>✕</button>
          </div>
        </div>
        <div class="dual-range-wrap">
          <div class="dual-track"></div>
          <div class="dual-fill" data-fill></div>
          <input type="range" min="${TRAMO_MIN}" max="${TRAMO_MAX}" step="5" value="${tr.inicio_min}" data-start />
          <input type="range" min="${TRAMO_MIN}" max="${TRAMO_MAX}" step="5" value="${tr.fin_min}" data-end />
        </div>
        <div class="slider-anchors"><span>14:00</span><span>21:00</span><span>04:00</span></div>
      `;

      const inStart = card.querySelector('[data-start]');
      const inEnd = card.querySelector('[data-end]');
      const fill = card.querySelector('[data-fill]');
      const timeLbl = card.querySelector('[data-tr-time]');

      function paintDual() {
        const sPct = ((tr.inicio_min - TRAMO_MIN) / (TRAMO_MAX - TRAMO_MIN)) * 100;
        const ePct = ((tr.fin_min - TRAMO_MIN) / (TRAMO_MAX - TRAMO_MIN)) * 100;
        fill.style.left = `${sPct}%`;
        fill.style.width = `${Math.max(1, ePct - sPct)}%`;
        timeLbl.textContent = `${minsToHHMM(tr.inicio_min)} – ${minsToHHMM(tr.fin_min)} (${tr.fin_min - tr.inicio_min} min)`;
      }
      paintDual();

      inStart.addEventListener('input', () => {
        let v = Number(inStart.value);
        if (v > tr.fin_min - 5) { v = tr.fin_min - 5; inStart.value = v; }
        tr.inicio_min = v;
        paintDual();
        saveDayLocal();
      });

      inEnd.addEventListener('input', () => {
        let v = Number(inEnd.value);
        if (v < tr.inicio_min + 5) { v = tr.inicio_min + 5; inEnd.value = v; }
        tr.fin_min = v;
        paintDual();
        saveDayLocal();
      });

      card.querySelector('[data-del]').addEventListener('click', () => {
        state.sobremesa_tarde.tramos = state.sobremesa_tarde.tramos.filter((x) => x.id !== tr.id);
        saveDayLocal();
        renderTramos();
      });

      wrap.appendChild(card);
    });
  }

  // ---------- Selector de Sueño (24h con zoom contextual) ----------
  function renderSueno() {
    const range = document.getElementById('suenoRange');
    const valEl = document.getElementById('suenoVal');
    const fill = document.getElementById('suenoFill');
    const minLbl = document.getElementById('suenoMinLbl');
    const maxLbl = document.getElementById('suenoMaxLbl');
    const modeLbl = document.getElementById('suenoModeLbl');
    const btnZoom = document.getElementById('btnSuenoZoom');

    const zoomCfg = state.tipo_dia === 'finde_festivo' ? SUENO_ZOOM_FINDE : SUENO_ZOOM_LAB;
    const val = state.sobremesa_tarde.hora_acostarse_min;
    const outOfZoom = val !== null && (val < zoomCfg.min || val > zoomCfg.max);
    const useFull = suenoFull24h || outOfZoom;

    const min = useFull ? SUENO_FULL_MIN : zoomCfg.min;
    const max = useFull ? SUENO_FULL_MAX : zoomCfg.max;

    range.min = min;
    range.max = max;
    minLbl.textContent = minsToHHMM(min);
    maxLbl.textContent = minsToHHMM(max);
    modeLbl.textContent = useFull ? 'Rango 24h completo' : zoomCfg.label;
    btnZoom.textContent = useFull ? 'Zoom' : 'Ver 24h';

    if (val === null || val === undefined) {
      valEl.textContent = '—';
      valEl.classList.add('is-null');
      range.classList.add('is-null');
      range.value = Math.round((min + max) / 2);
      fill.style.opacity = '0';
    } else {
      valEl.textContent = minsToHHMM(val);
      valEl.classList.remove('is-null');
      range.classList.remove('is-null');
      range.value = val;
      const pct = ((val - min) / (max - min)) * 100;
      fill.style.opacity = '1';
      fill.style.left = '0%';
      fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      fill.style.background = 'var(--blue)';
    }
  }

  // ---------- Expresión Libre + Russell/GEW ----------
  function renderEmotionGrid() {
    const grid = document.getElementById('emoGrid');
    document.getElementById('emoCount').textContent = `${exprDraft.emociones.length} / 3`;
    grid.innerHTML = '';

    for (const [quadKey, qData] of Object.entries(DEFAULT_EMOTIONS)) {
      const items = [...new Set([...qData.items, ...(customCatalog.emotions[quadKey] || [])])];
      const box = document.createElement('div');
      box.className = 'emo-quad';
      box.innerHTML = `<div class="emo-quad-title">${qData.label}</div>`;
      const list = document.createElement('div');
      list.className = 'chip-list';

      items.forEach((em) => {
        const isSel = exprDraft.emociones.includes(em);
        const chip = document.createElement('span');
        chip.className = 'chip' + (isSel ? ' selected' : '');
        chip.textContent = em;
        chip.addEventListener('click', () => {
          if (isSel) {
            exprDraft.emociones = exprDraft.emociones.filter((x) => x !== em);
          } else {
            if (exprDraft.emociones.length >= 3) {
              showToast('Máximo 3 emociones por entrada');
              return;
            }
            exprDraft.emociones.push(em);
          }
          renderEmotionGrid();
        });
        list.appendChild(chip);
      });

      box.appendChild(list);
      grid.appendChild(box);
    }
  }

  function renderExpresiones() {
    const wrap = document.getElementById('exprList');
    wrap.innerHTML = '';
    state.expresiones.forEach((ex) => {
      const div = document.createElement('div');
      div.className = 'expr-item';
      const hhmm = new Date(ex.timestamp_iso).toTimeString().slice(0, 5);
      const valStr = ex.valencia !== null ? ` · val: ${(ex.valencia > 0 ? '+' : '') + Number(ex.valencia).toFixed(2)}` : '';
      const emoStr = ex.emociones.length ? ` · [${ex.emociones.join(', ')}]` : '';

      div.innerHTML = `
        <div class="expr-meta">
          <span>${hhmm} · ${ex.bloque}${valStr}${emoStr}</span>
          <div class="day-nav-group">
            <button type="button" class="btn-sm btn-ghost" data-edit>Editar</button>
            <button type="button" class="btn-sm btn-ghost" data-del>✕</button>
          </div>
        </div>
        <div style="font-size:0.86rem;white-space:pre-wrap;"></div>
      `;
      div.querySelector('div:last-child').textContent = ex.texto;

      div.querySelector('[data-edit]').addEventListener('click', () => {
        exprDraft = {
          id: ex.id,
          texto: ex.texto,
          bloque: ex.bloque,
          valencia: ex.valencia,
          emociones: [...ex.emociones]
        };
        document.getElementById('exprTexto').value = ex.texto;
        document.getElementById('exprBloque').value = ex.bloque;
        sliders.exprValencia.set(ex.valencia);
        document.getElementById('btnSaveExpr').textContent = 'Guardar cambios';
        document.getElementById('btnCancelExprEdit').classList.remove('hidden');
        renderEmotionGrid();
      });

      div.querySelector('[data-del]').addEventListener('click', () => {
        state.expresiones = state.expresiones.filter((x) => x.id !== ex.id);
        saveDayLocal();
        renderExpresiones();
      });

      wrap.appendChild(div);
    });
  }

  function resetExprDraft() {
    exprDraft = { id: null, texto: '', bloque: inferBloque(new Date()), valencia: null, emociones: [] };
    document.getElementById('exprTexto').value = '';
    document.getElementById('exprBloque').value = exprDraft.bloque;
    sliders.exprValencia.set(null);
    document.getElementById('btnSaveExpr').textContent = 'Añadir entrada';
    document.getElementById('btnCancelExprEdit').classList.add('hidden');
    renderEmotionGrid();
  }

  // ---------- Atomic Events & Daily Projection ----------
  function buildAtomicEvents(day) {
    const events = [];
    const ts = day.updated_at || new Date().toISOString();
    const push = (bloque, variable, valor, notas = '') => {
      if (valor === null || valor === undefined || valor === '') return;
      events.push({
        id_evento: `${day.dia_logico}_${variable}_${events.length + 1}`,
        timestamp_real: ts,
        dia_logico: day.dia_logico,
        bloque,
        origen: 'captura_directa_pwa',
        variable,
        valor,
        notas
      });
    };

    push('dia', 'tipo_dia', day.tipo_dia);
    if (day.dia_atipico) push('dia', 'dia_atipico', true);

    if (day.checkins.llegada) push('sobremesa', 'checkin_llegada', day.checkins.llegada);
    if (day.checkins.comer) push('sobremesa', 'checkin_comer', day.checkins.comer);
    if (day.checkins.ducha) push('sobremesa', 'checkin_ducha', day.checkins.ducha);

    if (day.tipo_dia === 'laborable' || day.laboral.balance !== null || day.laboral.desgaste !== null || day.laboral.factores.length) {
      push('trabajo', 'laboral_balance', day.laboral.balance);
      push('trabajo', 'laboral_desgaste', day.laboral.desgaste);
      if (day.laboral.factores.length) push('trabajo', 'laboral_factores', day.laboral.factores.join('|'));
      if (day.laboral.positivo.trim()) push('trabajo', 'laboral_positivo', day.laboral.positivo.trim());
    }

    push('sobremesa', 'recepcion_hogar', day.sobremesa_tarde.recepcion_hogar);
    push('sobremesa', 'ducha', day.sobremesa_tarde.ducha);

    day.sobremesa_tarde.tramos.forEach((tr) => {
      push('tarde', `tramo_${tr.mode}`, tr.fin_min - tr.inicio_min, `${minsToHHMM(tr.inicio_min)}-${minsToHHMM(tr.fin_min)}`);
    });

    push('tarde', 'trabajo_movil_intensidad', day.sobremesa_tarde.trabajo_movil);
    if (day.sobremesa_tarde.hora_acostarse_min !== null) {
      push('noche', 'hora_acostarse', minsToHHMM(day.sobremesa_tarde.hora_acostarse_min));
    }

    day.expresiones.forEach((ex, i) => {
      events.push({
        id_evento: ex.id || `${day.dia_logico}_expr_${i + 1}`,
        timestamp_real: ex.timestamp_iso,
        dia_logico: day.dia_logico,
        bloque: ex.bloque,
        origen: 'captura_directa_pwa',
        variable: 'expresion_libre',
        valor: ex.valencia !== null ? ex.valencia : '',
        notas: `${ex.emociones.length ? '[' + ex.emociones.join('|') + '] ' : ''}${ex.texto}`
      });
    });

    return events;
  }

  function sumModeMins(day, mode) {
    return day.sobremesa_tarde.tramos
      .filter((t) => t.mode === mode)
      .reduce((acc, t) => acc + Math.max(0, t.fin_min - t.inicio_min), 0);
  }

  function buildDailyRowObject(day) {
    const escMin = sumModeMins(day, 'escritorio');
    const mvDucha = day.sobremesa_tarde.ducha === 'antes_comer' ? 1 : 0;
    const mvEsc = escMin > 0 ? 1 : 0;
    return {
      dia_logico: day.dia_logico,
      tipo_dia: day.tipo_dia,
      dia_atipico: day.dia_atipico ? 1 : 0,
      lab_balance: day.laboral.balance ?? '',
      lab_desgaste: day.laboral.desgaste ?? '',
      lab_factores: day.laboral.factores.join('|'),
      lab_positivo: day.laboral.positivo.trim(),
      recepcion_hogar: day.sobremesa_tarde.recepcion_hogar ?? '',
      ducha: day.sobremesa_tarde.ducha ?? '',
      sofa_min: sumModeMins(day, 'sofa'),
      escritorio_min: escMin,
      social_min: sumModeMins(day, 'social'),
      recados_min: sumModeMins(day, 'recados'),
      trabajo_movil_intensidad: day.sobremesa_tarde.trabajo_movil ?? '',
      hora_acostarse: day.sobremesa_tarde.hora_acostarse_min !== null ? minsToHHMM(day.sobremesa_tarde.hora_acostarse_min) : '',
      micro_victorias: mvDucha + mvEsc,
      expresiones_n: day.expresiones.length,
      updated_at: day.updated_at
    };
  }

  function csvEscape(v) {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function buildCsvOutput(day) {
    const row = buildDailyRowObject(day);
    const headers = Object.keys(row);
    const values = headers.map((k) => csvEscape(row[k]));
    return headers.join(',') + '\n' + values.join(',');
  }

  function renderTechPanel() {
    const box = document.getElementById('techOutput');
    if (activeTechTab === 'json') {
      box.textContent = JSON.stringify(buildAtomicEvents(state), null, 2);
    } else {
      box.textContent = buildCsvOutput(state);
    }
  }

  // ---------- Sync with Apps Script (Vía A) ----------
  function updateMetaIndicators() {
    const pill = document.getElementById('syncPill');
    const saveEl = document.getElementById('saveStatus');
    const q = getSyncQueue();

    if (!syncCfg.url || !syncCfg.token) {
      pill.textContent = 'Solo local';
      pill.className = 'pill';
      saveEl.textContent = `Local · ${state.updated_at.slice(11, 16)}`;
    } else if (q.includes(state.dia_logico)) {
      pill.textContent = `Pendiente (${q.length})`;
      pill.className = 'pill warn';
      saveEl.textContent = 'Cambios locales pendientes de sync';
    } else {
      pill.textContent = 'Drive OK';
      pill.className = 'pill ok';
      saveEl.textContent = `Sincronizado · ${state.updated_at.slice(11, 16)}`;
    }

    const mv = (state.sobremesa_tarde.ducha === 'antes_comer' ? 1 : 0) + (sumModeMins(state, 'escritorio') > 0 ? 1 : 0);
    const vb = document.getElementById('victoriasBadge');
    vb.textContent = `${mv} micro-victoria${mv === 1 ? '' : 's'}`;
    vb.className = mv > 0 ? 'pill ok' : 'pill';
  }

  async function pushDayToDrive(diaStr) {
    if (!syncCfg.url || !syncCfg.token) {
      showToast('Guardado local (configura Drive para sincronizar)');
      return false;
    }
    const dayObj = loadDay(diaStr);
    const payload = {
      token: syncCfg.token,
      action: 'upsertDay',
      dia_logico: dayObj.dia_logico,
      daily_row: buildDailyRowObject(dayObj),
      atomic_events: buildAtomicEvents(dayObj),
      raw_state: dayObj
    };

    try {
      const res = await fetch(syncCfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error en conector');
      removeFromSyncQueue(diaStr);
      updateMetaIndicators();
      return true;
    } catch (err) {
      addToSyncQueue(diaStr);
      updateMetaIndicators();
      const pill = document.getElementById('syncPill');
      pill.textContent = 'Offline / Error';
      pill.className = 'pill err';
      showToast('Sin conexión: guardado en cola offline');
      return false;
    }
  }

  async function flushSyncQueue() {
    if (!syncCfg.url || !syncCfg.token) {
      saveDayLocal(false);
      showToast('Guardado en navegador (Drive no configurado)');
      return;
    }
    addToSyncQueue(state.dia_logico);
    const queue = getSyncQueue();
    let okCount = 0;
    for (const d of queue) {
      const ok = await pushDayToDrive(d);
      if (ok) okCount++;
    }
    if (okCount === queue.length) {
      showToast(`Sincronizado con Drive (${okCount} día${okCount === 1 ? '' : 's'})`);
    }
  }

  async function pullDayFromDrive(diaStr, silent = false) {
    if (!syncCfg.url || !syncCfg.token) {
      if (!silent) showToast('Configura URL y token primero');
      return;
    }
    try {
      const url = `${syncCfg.url}?action=getDay&dia_logico=${encodeURIComponent(diaStr)}&token=${encodeURIComponent(syncCfg.token)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error al leer Drive');
      if (data.raw_state) {
        const remote = Object.assign(createEmptyDay(diaStr), data.raw_state);
        const local = loadDay(diaStr);
        const remoteTs = new Date(remote.updated_at || 0).getTime();
        const localTs = new Date(local.updated_at || 0).getTime();
        if (!silent || remoteTs > localTs) {
          state = remote;
          localStorage.setItem(STORAGE_PREFIX + diaStr, JSON.stringify(state));
          renderAll();
          if (!silent) showToast('Ficha recuperada desde Drive');
        }
      } else if (!silent) {
        showToast('No hay ficha en Drive para este día');
      }
    } catch {
      if (!silent) showToast('No se pudo conectar con Drive');
    }
  }

  // ---------- Render All ----------
  function renderAll() {
    document.getElementById('diaLogicoLabel').textContent = state.dia_logico;
    document.getElementById('bloqueBadge').textContent = `bloque: ${inferBloque(new Date())}`;

    const btnTipo = document.getElementById('btnTipoDia');
    btnTipo.textContent = state.tipo_dia === 'laborable' ? 'Laborable' : 'Finde / Festivo';
    btnTipo.classList.toggle('active', state.tipo_dia === 'finde_festivo');

    const btnAtip = document.getElementById('btnAtipico');
    btnAtip.classList.toggle('active', state.dia_atipico);

    document.getElementById('laboralCard').style.opacity = state.tipo_dia === 'laborable' ? '1' : '0.68';
    document.getElementById('laboralHint').textContent =
      state.tipo_dia === 'laborable' ? '08:00–16:00 · corte emocional' : 'Opcional en finde/festivo';

    renderCheckins();

    sliders.labBalance.set(state.laboral.balance);
    sliders.labDesgaste.set(state.laboral.desgaste);
    document.getElementById('labPositivo').value = state.laboral.positivo || '';
    renderLabTags();

    sliders.hogar.set(state.sobremesa_tarde.recepcion_hogar);
    document.querySelectorAll('#duchaGroup button').forEach((b) => {
      b.classList.toggle('active', b.dataset.ducha === state.sobremesa_tarde.ducha);
    });
    renderTramos();
    sliders.trabajoMovil.set(state.sobremesa_tarde.trabajo_movil);
    renderSueno();

    renderEmotionGrid();
    renderExpresiones();
    updateMetaIndicators();
    renderTechPanel();
  }

  function switchDay(newDia) {
    currentDiaLogico = newDia;
    suenoFull24h = false;
    state = loadDay(currentDiaLogico);
    renderAll();
    if (syncCfg.url && syncCfg.token && navigator.onLine) {
      pullDayFromDrive(currentDiaLogico, true);
    }
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    document.getElementById('btnPrevDay').addEventListener('click', () => switchDay(shiftDiaLogico(currentDiaLogico, -1)));
    document.getElementById('btnNextDay').addEventListener('click', () => switchDay(shiftDiaLogico(currentDiaLogico, 1)));
    document.getElementById('btnToday').addEventListener('click', () => switchDay(computeDiaLogico(new Date())));

    document.getElementById('btnTipoDia').addEventListener('click', () => {
      state.tipo_dia = state.tipo_dia === 'laborable' ? 'finde_festivo' : 'laborable';
      saveDayLocal();
      renderAll();
    });

    document.getElementById('btnAtipico').addEventListener('click', () => {
      state.dia_atipico = !state.dia_atipico;
      saveDayLocal();
      renderAll();
    });

    document.getElementById('btnResetDay').addEventListener('click', () => {
      if (!confirm(`¿Reiniciar la ficha del día ${state.dia_logico}?`)) return;
      state = createEmptyDay(state.dia_logico);
      saveDayLocal();
      renderAll();
      showToast('Ficha reiniciada');
    });

    // Settings
    const settingsCard = document.getElementById('settingsCard');
    document.getElementById('btnSettings').addEventListener('click', () => {
      document.getElementById('cfgUrl').value = syncCfg.url || '';
      document.getElementById('cfgToken').value = syncCfg.token || '';
      settingsCard.classList.toggle('hidden');
    });
    document.getElementById('btnCloseSettings').addEventListener('click', () => settingsCard.classList.add('hidden'));
    document.getElementById('btnSaveCfg').addEventListener('click', () => {
      syncCfg = {
        url: document.getElementById('cfgUrl').value.trim(),
        token: document.getElementById('cfgToken').value.trim()
      };
      localStorage.setItem(CFG_KEY, JSON.stringify(syncCfg));
      updateMetaIndicators();
      showToast('Ajustes guardados en este navegador');
    });
    document.getElementById('btnTestCfg').addEventListener('click', async () => {
      const url = document.getElementById('cfgUrl').value.trim();
      const token = document.getElementById('cfgToken').value.trim();
      if (!url || !token) { showToast('Introduce URL y token'); return; }
      try {
        const res = await fetch(`${url}?action=ping&token=${encodeURIComponent(token)}`);
        const data = await res.json();
        showToast(data.ok ? 'Conexión con Drive verificada' : (data.error || 'Token inválido'));
      } catch {
        showToast('No se pudo alcanzar el Web App');
      }
    });
    document.getElementById('btnPullRemote').addEventListener('click', () => pullDayFromDrive(currentDiaLogico, false));

    // Check-ins
    document.querySelectorAll('[data-event]').forEach((btn) => {
      btn.addEventListener('click', () => handleCheckinEvent(btn.dataset.event));
    });
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => handleCheckinMode(btn.dataset.mode));
    });
    document.getElementById('btnStopMode').addEventListener('click', () => {
      stopActiveMode(true);
      saveDayLocal();
      renderAll();
      showToast('Tramo cerrado y añadido');
    });

    // Laboral search & positivo
    const searchInput = document.getElementById('labTagSearch');
    const dd = document.getElementById('labTagDropdown');
    searchInput.addEventListener('focus', () => { dd.classList.remove('hidden'); renderLabDropdown(searchInput.value); });
    searchInput.addEventListener('input', () => { dd.classList.remove('hidden'); renderLabDropdown(searchInput.value); });
    document.addEventListener('click', (e) => {
      if (!dd.contains(e.target) && e.target !== searchInput) dd.classList.add('hidden');
    });
    document.getElementById('labPositivo').addEventListener('input', (e) => {
      state.laboral.positivo = e.target.value;
      saveDayLocal();
    });

    // Ducha
    document.querySelectorAll('#duchaGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.ducha;
        state.sobremesa_tarde.ducha = state.sobremesa_tarde.ducha === val ? null : val;
        saveDayLocal();
        renderAll();
      });
    });

    // Add tramo
    document.querySelectorAll('[data-add-tramo]').forEach((btn) => {
      btn.addEventListener('click', () => addTramoManual(btn.dataset.addTramo));
    });

    // Sueño
    const suenoRange = document.getElementById('suenoRange');
    suenoRange.addEventListener('input', () => {
      state.sobremesa_tarde.hora_acostarse_min = Number(suenoRange.value);
      saveDayLocal();
      renderSueno();
    });
    document.getElementById('btnSuenoZoom').addEventListener('click', () => {
      suenoFull24h = !suenoFull24h;
      renderSueno();
    });
    document.getElementById('btnSuenoNull').addEventListener('click', () => {
      state.sobremesa_tarde.hora_acostarse_min = null;
      saveDayLocal();
      renderSueno();
    });

    // Expresión Libre
    document.getElementById('btnAddCustomEmo').addEventListener('click', () => {
      const slug = normalizeSlug(document.getElementById('customEmoInput').value);
      const quad = document.getElementById('customEmoQuad').value;
      if (!slug) return;
      customCatalog.emotions[quad] = customCatalog.emotions[quad] || [];
      if (!customCatalog.emotions[quad].includes(slug)) {
        customCatalog.emotions[quad].push(slug);
        saveCustomCatalog();
      }
      if (exprDraft.emociones.length < 3 && !exprDraft.emociones.includes(slug)) {
        exprDraft.emociones.push(slug);
      }
      document.getElementById('customEmoInput').value = '';
      renderEmotionGrid();
    });

    document.getElementById('btnSaveExpr').addEventListener('click', () => {
      const txt = document.getElementById('exprTexto').value.trim();
      if (!txt && !exprDraft.emociones.length && exprDraft.valencia === null) {
        showToast('Escribe una nota o marca una emoción/valencia');
        return;
      }
      const bloque = document.getElementById('exprBloque').value;
      if (exprDraft.id) {
        const idx = state.expresiones.findIndex((x) => x.id === exprDraft.id);
        if (idx >= 0) {
          state.expresiones[idx] = Object.assign({}, state.expresiones[idx], {
            texto: txt,
            bloque,
            valencia: exprDraft.valencia,
            emociones: [...exprDraft.emociones]
          });
        }
        showToast('Entrada actualizada');
      } else {
        state.expresiones.push({
          id: uid(),
          timestamp_iso: new Date().toISOString(),
          bloque,
          texto: txt,
          valencia: exprDraft.valencia,
          emociones: [...exprDraft.emociones]
        });
        showToast('Expresión registrada');
      }
      saveDayLocal();
      resetExprDraft();
      renderExpresiones();
    });

    document.getElementById('btnCancelExprEdit').addEventListener('click', resetExprDraft);

    // Technical panel
    document.getElementById('tabJson').addEventListener('click', () => {
      activeTechTab = 'json';
      document.getElementById('tabJson').classList.add('active');
      document.getElementById('tabCsv').classList.remove('active');
      renderTechPanel();
    });
    document.getElementById('tabCsv').addEventListener('click', () => {
      activeTechTab = 'csv';
      document.getElementById('tabCsv').classList.add('active');
      document.getElementById('tabJson').classList.remove('active');
      renderTechPanel();
    });
    document.getElementById('btnCopyOutput').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById('techOutput').textContent);
        showToast('Copiado al portapapeles');
      } catch {
        showToast('No se pudo copiar');
      }
    });
    document.getElementById('btnExportBackup').addEventListener('click', () => {
      const all = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) all[k.replace(STORAGE_PREFIX, '')] = JSON.parse(localStorage.getItem(k));
      }
      const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `pulso-backup-${currentDiaLogico}.json`;
      a.click();
    });

    document.getElementById('btnSyncNow').addEventListener('click', flushSyncQueue);
    window.addEventListener('online', () => {
      if (getSyncQueue().length) flushSyncQueue();
    });
  }

  // ---------- Boot ----------
  initSliders();
  bindEvents();
  resetExprDraft();
  switchDay(currentDiaLogico);

  liveTimer = setInterval(() => {
    document.getElementById('bloqueBadge').textContent = `bloque: ${inferBloque(new Date())}`;
    if (state && state.checkins.active_mode) renderCheckins();
  }, 30000);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();

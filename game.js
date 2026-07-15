(() => {
  const $ = id => document.getElementById(id);
  const el = {
    menu: $('menu'), game: $('game'), student: $('student'), pickThemes: $('pickThemes'), themeSummary: $('themeSummary'), themeModal: $('themeModal'), themePicker: $('themePicker'), themeSelectionStatus: $('themeSelectionStatus'), saveThemes: $('saveThemes'), clearThemes: $('clearThemes'), cancelThemes: $('cancelThemes'), castleA: $('castleA'), castleB: $('castleB'), mapMode: $('mapMode'), layoutMode: $('layoutMode'), pace: $('pace'), start: $('start'),
    canvas: $('canvas'), grade: $('grade'), hStudent: $('hStudent'), wave: $('wave'), total: $('total'), small: $('small'), large: $('large'), leaks: $('leaks'), qs: $('qs'), castleInfo: $('castleInfo'), towerKind: $('towerKind'),
    pause: $('pause'), finish: $('finish'), fullscreen: $('fullscreen'), tip: $('tip'), log: $('log'),
    qModal: $('qModal'), qTheme: $('qTheme'), qTitle: $('qTitle'), qDif: $('qDif'), qText: $('qText'), qOptions: $('qOptions'), qFeed: $('qFeed'), qActions: $('qActions'), qContinue: $('qContinue'),
    rModal: $('rModal'), report: $('report'), download: $('download'), again: $('again')
  };

  const ctx = el.canvas.getContext('2d');
  const THEMES = window.DIF_THEMES || [];
  const QUESTIONS = window.DIF_QUESTIONS || {};
  const TOTAL_SMALL = 80, TOTAL_LARGE = 120, TOTAL_MONSTERS = 200, MAX_GRADE = 5;
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const themeById = id => THEMES.find(t => t.id === id) || THEMES[0];
  const pace = { slow: { speed: .82, hp: .9, spawn: .75 }, normal: { speed: 1, hp: 1, spawn: .52 }, hard: { speed: 1.12, hp: 1.22, spawn: .42 } };
  const CASTLE_LAYOUTS = ['right', 'opposite', 'diagonal', 'vertical'];
  const TOWER_TYPES = {
    arrow: { label: 'Torre veloz', short: 'VEL', icon: '➤', color: '#77d9ff', dark: '#256c91', desc: 'base ligera; al fortificar pasa a cañón y luego a misil guiado' },
    cannon: { label: 'Torre pesada', short: 'PES', icon: '●', color: '#ffd56d', dark: '#7a4b10', desc: 'base artillera; al fortificar pasa a cañón pesado y luego a misil guiado' },
    ice: { label: 'Torre de hielo', short: 'HIE', icon: '❄', color: '#a7f3ff', dark: '#1e6b7e', desc: 'controla orcos; al fortificar avanza de flechas a cañón helado y misil guiado' },
    ray: { label: 'Torre rayo', short: 'RAY', icon: 'ϟ', color: '#c4b5fd', dark: '#5b3aa0', desc: 'largo alcance; al fortificar avanza de flechas a cañón y misil guiado' },
    special: { label: 'Torre especial', short: 'ESP', icon: '★', color: '#ffcf6b', dark: '#8b3f16', desc: 'defensa central élite' }
  };
  const WEAPON_STAGE = {
    1: { short: 'N1', label: 'Nivel I · 1 objetivo' },
    2: { short: 'N2', label: 'Nivel II · 2 objetivos' },
    3: { short: 'N3', label: 'Nivel III · 3 objetivos' }
  };

  // Físicas orgánicas inspiradas en la propuesta de Gemini, corregidas para
  // evitar NaN, mantener a la horda sobre los caminos y escalar a 200 enemigos.
  const SWARM = {
    cell: 58,
    separationRadius: 42,
    separationWeight: 1.45,
    pathWeight: 3.2,
    response: 7.5,
    maxAcceleration: 260,
    maxPathDrift: 31
  };
  const swarmGrid = new Map();

  // Sprites de orcos extraídos de las hojas de referencia del proyecto.
  // Cada hoja contiene cuadros de 256 x 320 px sobre fondo transparente.
  const ORC_FRAME = { width: 256, height: 320 };
  const ORC_ANIMS = {
    walk: { src: 'orc_walk_atlas.png', frames: 8, fps: 8.5 },
    attack: { src: 'orc_attack_atlas.png', frames: 8, fps: 10.5 },
    death: { src: 'orc_death_atlas.png', frames: 6, fps: 8 }
  };
  const ORC_PALETTE_ROW = {
    small: 0,
    ghost: 1,
    crusher: 2,
    ogre: 3,
    golem: 4,
    behemoth: 5,
    saboteur: 6
  };
  const orcSheets = {};
  Object.entries(ORC_ANIMS).forEach(([name, spec]) => {
    const image = new Image();
    image.decoding = 'async';
    image.src = spec.src;
    orcSheets[name] = image;
  });

  const TOWER_LEVEL_FRAME = { width: 320, height: 320 };
  const TOWER_ATTACK_FRAME = { width: 320, height: 320, frames: 6, fps: 12 };
  const TOWER_DAMAGE_FRAME = { width: 320, height: 320, frames: 4 };
  const TOWER_SPRITES = {
    arrow:  { levels: 'tower_arrow_levels.png', attack: 'tower_arrow_attack.png', burn: 'tower_arrow_burn.png' },
    cannon: { levels: 'tower_cannon_levels.png', attack: 'tower_cannon_attack.png', burn: 'tower_cannon_burn.png' },
    ice:    { levels: 'tower_ice_levels.png', attack: 'tower_ice_attack.png', burn: 'tower_ice_burn.png' },
    ray:    { levels: 'tower_ray_levels.png', attack: 'tower_ray_attack.png', burn: 'tower_ray_burn.png' }
  };
  const towerSheets = {};
  Object.entries(TOWER_SPRITES).forEach(([kind, spec]) => {
    towerSheets[kind] = {};
    ['levels', 'attack', 'burn'].forEach(key => {
      const image = new Image();
      image.decoding = 'async';
      image.src = spec[key];
      towerSheets[kind][key] = image;
    });
  });

  const CASTLE_FRAME = { width: 320, height: 320 };
  const CASTLE_HEALTH_FRAMES = 5;
  const CASTLE_COLLAPSE_FRAMES = 8;
  const CASTLE_COLLAPSE_DURATION = 4.8;
  const CASTLE_SPRITES = {
    A: { health: 'castle_a_health.png', collapse: 'castle_a_collapse.png' },
    B: { health: 'castle_b_health.png', collapse: 'castle_b_collapse.png' }
  };
  const castleSheets = {};
  Object.entries(CASTLE_SPRITES).forEach(([id, spec]) => {
    castleSheets[id] = {};
    ['health', 'collapse'].forEach(key => {
      const image = new Image();
      image.decoding = 'async';
      image.src = spec[key];
      castleSheets[id][key] = image;
    });
  });

  const SIEGE_SPRITES = {
    catapultMove: 'siege_catapult_move.png',
    catapultFire: 'siege_catapult_fire.png',
    ramMove1: 'siege_ram_move1.png',
    ramMove2: 'siege_ram_move2.png'
  };
  const siegeSheets = {};
  Object.entries(SIEGE_SPRITES).forEach(([name, src]) => {
    const image = new Image();
    image.decoding = 'async';
    image.src = src;
    siegeSheets[name] = image;
  });

  function isSiegeKind(kind) { return kind === 'catapult' || kind === 'ram'; }
  function isSiegeEnemy(e) { return e && isSiegeKind(e.kind); }

  const REPORT_GUIDE = {
    wronskiano2: {
      name: 'Independencia lineal y Wronskiano',
      formula: String.raw`W(y_1,y_2)=y_1y_2'-y_1'y_2`,
      principle: 'Dos soluciones forman un conjunto fundamental cuando son linealmente independientes; en un intervalo regular basta verificar que el Wronskiano no sea idénticamente cero.',
      method: 'Derivar ambas soluciones, construir el determinante de Wronski y simplificar antes de concluir independencia.',
      error: 'Declarar independencia solo porque las funciones se ven distintas o perder el orden de los términos en el determinante.'
    },
    constantes2: {
      name: 'Coeficientes constantes y ecuación característica',
      formula: String.raw`ay''+by'+cy=0\quad\Longrightarrow\quad ar^2+br+c=0`,
      principle: 'La naturaleza de las raíces determina la base real: dos exponenciales, una exponencial multiplicada por x, o una combinación seno-coseno amortiguada.',
      method: 'Formar el polinomio característico conservando signos, calcular sus raíces y elegir la forma de solución correspondiente.',
      error: 'Intercambiar la parte real y la parte imaginaria o ignorar la multiplicidad de una raíz.'
    },
    cauchy2: {
      name: 'Ecuaciones de Cauchy–Euler',
      formula: String.raw`x^2y''+axy'+by=0,\qquad y=x^m`,
      principle: 'La sustitución y=x^m transforma la ecuación diferencial en una ecuación indicial algebraica.',
      method: "Sustituir x^2y''=m(m-1)x^m y xy'=mx^m, resolver la indicial y tratar correctamente raíces repetidas o complejas.",
      error: 'Usar exponenciales e^{rx} como si los coeficientes fueran constantes, o olvidar el factor ln x en raíz repetida.'
    },
    coef2: {
      name: 'Coeficientes indeterminados',
      formula: String.raw`L[y]=g(x),\qquad y=y_h+y_p`,
      principle: 'El ensayo particular reproduce la familia funcional del término no homogéneo y se multiplica por una potencia de x cuando existe resonancia.',
      method: 'Resolver primero la homogénea, proponer el ensayo mínimo, corregir resonancia y determinar coeficientes por sustitución.',
      error: 'Proponer un ensayo contenido en la solución homogénea o omitir términos necesarios de la familia polinómica/trigonométrica.'
    },
    reduccion2: {
      name: 'Reducción de orden',
      formula: String.raw`y_2=y_1\int \frac{e^{-\int P(x)\,dx}}{y_1^2}\,dx`,
      principle: 'Conocida una solución no nula de la ecuación homogénea estándar, la segunda solución puede obtenerse reduciendo el orden.',
      method: "Normalizar el coeficiente de y'', identificar P(x), sustituir en la fórmula y simplificar la integral con cuidado.",
      error: 'Aplicar la fórmula sin llevar la ecuación a forma estándar o perder el cuadrado y_1^2 del denominador.'
    },
    parametros2: {
      name: 'Variación de parámetros',
      formula: String.raw`u_1'=-\frac{y_2g}{W},\qquad u_2'=\frac{y_1g}{W},\qquad y_p=u_1y_1+u_2y_2`,
      principle: 'Una base fundamental de la homogénea permite construir una solución particular de una ecuación lineal no homogénea.',
      method: "Normalizar, hallar y_1,y_2 y W, calcular u_1',u_2', integrar y ensamblar y_p.",
      error: "Cambiar los signos de u_1' y u_2' o usar el término forzante antes de dividir por el coeficiente principal."
    },
    masa2: {
      name: 'Modelos masa–resorte',
      formula: String.raw`mx''+cx'+kx=F(t),\qquad \omega_0=\sqrt{k/m}`,
      principle: 'El discriminante c^2-4mk clasifica el movimiento libre como subamortiguado, críticamente amortiguado o sobreamortiguado.',
      method: 'Identificar m,c,k, escribir la característica, clasificar raíces y aplicar condiciones iniciales o fuerza externa.',
      error: 'Confundir frecuencia natural con frecuencia amortiguada o clasificar sin comparar c^2 con 4mk.'
    }
  };

  const REPORT_CSS = String.raw`
    :root{--rp-ink:#162033;--rp-muted:#667085;--rp-line:#d8e1ec;--rp-blue:#155eef;--rp-navy:#102a56;--rp-gold:#d89b18;--rp-green:#078a55;--rp-red:#c92a3b;--rp-soft:#f4f7fb}
    *{box-sizing:border-box}
    body{margin:0;background:#eaf0f7;color:var(--rp-ink);font-family:Inter,Segoe UI,Arial,sans-serif;line-height:1.5}
    .latex-report{width:min(1180px,100%);margin:0 auto;color:var(--rp-ink);font-size:15px}
    .report-section{background:#fff;border:1px solid var(--rp-line);border-radius:22px;padding:24px;margin:0 0 18px;box-shadow:0 16px 42px rgba(16,42,86,.08)}
    .report-cover{overflow:hidden;position:relative;background:linear-gradient(135deg,#f8fbff 0%,#fff 58%,#fff7df 100%);border-top:8px solid var(--rp-navy)}
    .report-cover:after{content:"";position:absolute;right:-90px;top:-90px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(21,94,239,.16),rgba(21,94,239,0) 70%);pointer-events:none}
    .report-topline{font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--rp-blue);font-size:12px}
    .report-cover h1{font-size:clamp(34px,5vw,62px);line-height:1.02;margin:12px 0 8px;color:var(--rp-navy);letter-spacing:-.04em}
    .report-cover h1 span{color:var(--rp-gold);font-size:.55em;letter-spacing:0}
    .report-lead{max-width:850px;color:#43506a;font-size:17px}
    .report-status{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;background:#eaf2ff;color:#124fbf;font-weight:900;border:1px solid #bed2ff}
    .report-status.excellent{background:#e8fff3;color:#067647;border-color:#a8e8c8}.report-status.warning{background:#fff7df;color:#8a5900;border-color:#f0d58d}.report-status.danger{background:#fff0f2;color:#a8172b;border-color:#f1b5bf}
    .report-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:22px 0}
    .report-kpis>div{min-height:112px;padding:16px;border-radius:18px;background:linear-gradient(180deg,#102a56,#173b75);color:#fff;display:flex;flex-direction:column;justify-content:center;gap:5px;overflow-wrap:anywhere}
    .report-kpis>div:nth-child(2){background:linear-gradient(180deg,#155eef,#0c47bc)}.report-kpis>div:nth-child(3){background:linear-gradient(180deg,#d89b18,#aa7310)}.report-kpis>div:nth-child(4){background:linear-gradient(180deg,#078a55,#05673f)}
    .report-kpis b{font-size:clamp(23px,3vw,38px);line-height:1}.report-kpis span{font-size:12px;text-transform:uppercase;letter-spacing:.06em;font-weight:800;opacity:.9}
    .report-formula{padding:14px 18px;border:1px solid #cfdbeb;border-radius:16px;background:#f7faff;overflow:auto;text-align:center}.report-formula.big{font-size:17px}
    .report-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 20px;margin-top:16px;color:#4d5b73}.report-meta b{color:#1d2c46}
    .report-section h2{margin:0 0 16px;font-size:25px;color:var(--rp-navy);border-bottom:2px solid #e8eef6;padding-bottom:10px}.report-section h3{margin:20px 0 10px;color:#29466f}.report-section h4{margin:0 0 8px;color:#15345f}
    .report-summary-grid,.report-guide-grid,.report-plan-grid,.report-strategy-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    .report-summary-card,.report-guide-card,.report-plan-card,.report-strategy-card{border:1px solid var(--rp-line);border-radius:18px;padding:17px;background:linear-gradient(180deg,#fff,#f9fbfd);min-width:0}
    .report-summary-head{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center}.report-emblem{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:#102a56;color:#fff;font-size:22px;font-weight:900}.report-summary-head small{display:block;color:var(--rp-muted);margin-top:3px}.report-summary-head strong{font-size:23px;color:var(--rp-blue)}
    .report-mini-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}.report-mini-grid span{padding:9px;border-radius:12px;background:#eef3f9;text-align:center;font-size:13px;color:#536079}.report-mini-grid b{display:block;color:#162b4d;font-size:16px}
    .report-bar-row{margin:12px 0}.report-bar-label{display:flex;justify-content:space-between;gap:12px;align-items:flex-end;font-size:13px}.report-bar-label span{color:var(--rp-muted);white-space:nowrap}.report-bar{height:12px;background:#e9eef5;border-radius:999px;overflow:hidden;margin-top:6px}.report-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#155eef,#18a66a);min-width:0}
    .report-clean-table{width:100%;border-collapse:separate;border-spacing:0;border:1px solid var(--rp-line);border-radius:16px;overflow:hidden}.report-clean-table th,.report-clean-table td{padding:11px 13px;text-align:left;vertical-align:top;border-bottom:1px solid #e6ebf2}.report-clean-table th{background:#eef4fb;color:#17365f;font-size:13px}.report-clean-table tr:last-child td{border-bottom:0}.report-clean-table td:last-child{font-weight:800}
    .report-grade-breakdown{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.report-grade-breakdown div{padding:13px;border-radius:14px;border:1px solid var(--rp-line);background:#f8fafc}.report-grade-breakdown b{display:block;font-size:21px;color:#143d74}.report-grade-breakdown small{color:var(--rp-muted)}
    .report-question-list{display:grid;gap:14px}.report-question-card{border:1px solid var(--rp-line);border-radius:18px;overflow:hidden;background:#fff}.report-question-card header{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:14px 16px;background:#f5f8fc;border-bottom:1px solid var(--rp-line)}.report-qnum{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#102a56;color:#fff;font-weight:900}.report-question-card header small{display:block;color:var(--rp-muted);margin-top:3px}.report-result{padding:6px 10px;border-radius:999px;font-size:12px;font-weight:900}.report-result.ok{background:#e8fff3;color:#067647;border:1px solid #a8e8c8}.report-result.bad{background:#fff0f2;color:#a8172b;border:1px solid #f1b5bf}
    .report-question-body{padding:16px}.report-prompt{padding:14px;border-radius:14px;background:#f7f9fc;border:1px solid #e2e8f0;line-height:1.65}.report-question-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.report-question-grid>div{padding:13px;border-radius:14px;border:1px solid var(--rp-line);background:#fff}.report-question-grid b{display:block;color:#183862;margin-bottom:6px}.report-feedback-box{margin-top:12px;border:1px solid #d8e1ec;border-radius:14px;padding:12px;background:#fbfcfe}.report-feedback-box summary{cursor:pointer;font-weight:900;color:#173b69}.report-feedback-box p{margin:8px 0}.report-feedback-box .solution{padding:12px;border-radius:12px;background:#edf6ff;border-left:4px solid #155eef}
    .report-guide-card p,.report-plan-card p,.report-strategy-card p{margin:8px 0;color:#43506a}.report-guide-card .report-formula{text-align:left}.report-guide-card ul,.report-plan-card ul{padding-left:20px;margin:8px 0}.report-muted{color:var(--rp-muted)}.report-callout{padding:14px 16px;border-radius:15px;background:#fff8e7;border:1px solid #efd58d;color:#674a0d}.report-callout.blue{background:#eef5ff;border-color:#c9daf7;color:#1d477f}
    @media(max-width:850px){.report-kpis,.report-grade-breakdown{grid-template-columns:repeat(2,1fr)}.report-summary-grid,.report-guide-grid,.report-plan-grid,.report-strategy-grid,.report-question-grid,.report-meta{grid-template-columns:1fr}}
    @media(max-width:520px){.report-section{padding:16px;border-radius:16px}.report-kpis,.report-grade-breakdown{grid-template-columns:1fr}.report-summary-head,.report-question-card header{grid-template-columns:auto 1fr}.report-summary-head strong,.report-question-card header .report-result{grid-column:1/-1;justify-self:start}.report-mini-grid{grid-template-columns:1fr}}
    @media print{body{background:#fff}.latex-report{width:100%}.report-section{box-shadow:none;break-inside:avoid;border-radius:0;margin:0 0 12px}.report-question-card,.report-guide-card,.report-plan-card{break-inside:avoid}}
  `;

  const S = {
    running: false, paused: false, modal: false, finished: false, mode: 'smart',
    grade: 0, student: '', themeA: null, themeB: null, mapMode: 'central', layoutMode: 'right', resolvedLayout: 'right', towerKind: 'arrow', castles: [], paths: {},
    slots: [], towers: [], enemies: [], corpses: [], wrecks: [], bullets: [], parts: [], queue: [],
    timer: 0, wave: 1, smallSpawned: 0, largeSpawned: 0, smallKilled: 0, largeKilled: 0, leaks: 0,
    questions: 0, correct: 0, wrong: 0, current: null, history: [], last: 0, speed: 'normal', reportHTML: '',
    selectedTower: null, startedAt: '', endedAt: '', startedMs: 0, endedMs: 0, questionStartedMs: 0,
    towersBuilt: 0, towersLost: 0, upgradesCompleted: 0, selectedThemes: [], themeDraft: [], castleHits: 0, castlePenaltyPoints: 0, castlesHalfPenaltyApplied: false, gradeMultiplier: 1, formationCounts: { A1: 0, A2: 0, B1: 0, B2: 0 }, laneCycle: { A: 0, B: 0 }
  };

  function initSelects() {
    S.selectedThemes = THEMES.slice(0, 2).map(t => t.id);
    S.themeDraft = [...S.selectedThemes];
    updateThemeSummary();
  }

  function openThemeModal() {
    if (!el.themeModal) return;
    S.themeDraft = [...(S.selectedThemes || [])];
    renderThemePicker();
    el.themeModal.classList.remove('hidden');
  }

  function closeThemeModal() {
    if (el.themeModal) el.themeModal.classList.add('hidden');
  }

  function renderThemePicker() {
    if (!el.themePicker) return;
    const draft = Array.isArray(S.themeDraft) ? S.themeDraft : [];
    el.themePicker.innerHTML = THEMES.map(theme => {
      const order = draft.indexOf(theme.id);
      const on = order >= 0;
      return `<button type="button" class="themeCard${on ? ' selected' : ''}" data-theme-id="${theme.id}" aria-pressed="${on ? 'true' : 'false'}">
        <span class="themeCheck">✓</span>
        ${on ? `<span class="themeOrder">${order === 0 ? 'A' : 'B'}</span>` : ''}
        <span class="themeName">${safe(theme.castleName)}</span>
        <span class="themeDesc">${safe(theme.label)}</span>
      </button>`;
    }).join('');
    [...el.themePicker.querySelectorAll('.themeCard')].forEach(btn => {
      btn.onclick = () => toggleThemeSelection(btn.dataset.themeId);
    });
    updateThemeSelectionStatus();
  }

  function updateThemeSelectionStatus() {
    const draft = Array.isArray(S.themeDraft) ? S.themeDraft : [];
    if (el.saveThemes) el.saveThemes.disabled = draft.length !== 2;
    if (!el.themeSelectionStatus) return;
    const names = draft.map(themeById).filter(Boolean);
    el.themeSelectionStatus.classList.toggle('ready', draft.length === 2);
    if (!draft.length) {
      el.themeSelectionStatus.textContent = '0 de 2 temas seleccionados. Elige un tema para el Castillo A y otro para el Castillo B.';
    } else if (draft.length === 1) {
      el.themeSelectionStatus.innerHTML = `<b>Castillo A:</b> ${safe(names[0]?.castleName || 'Tema 1')} · Falta elegir el tema del Castillo B.`;
    } else {
      el.themeSelectionStatus.innerHTML = `<b>Castillo A:</b> ${safe(names[0]?.castleName || 'Tema 1')} &nbsp;·&nbsp; <b>Castillo B:</b> ${safe(names[1]?.castleName || 'Tema 2')}`;
    }
  }

  function toggleThemeSelection(id) {
    const draft = Array.isArray(S.themeDraft) ? [...S.themeDraft] : [];
    const currentIndex = draft.indexOf(id);
    if (currentIndex >= 0) {
      draft.splice(currentIndex, 1);
    } else if (draft.length < 2) {
      draft.push(id);
    } else {
      // Cambio directo: el tercer tema reemplaza al más antiguo (Castillo A).
      draft.shift();
      draft.push(id);
    }
    S.themeDraft = draft;
    renderThemePicker();
  }

  function clearThemeSelection() {
    S.themeDraft = [];
    renderThemePicker();
  }

  function saveThemeSelection() {
    if ((S.themeDraft || []).length !== 2) {
      alert('Selecciona exactamente 2 temas para los castillos.');
      return;
    }
    S.selectedThemes = [...S.themeDraft];
    updateThemeSummary();
    closeThemeModal();
  }

  function updateThemeSummary() {
    if (!el.themeSummary) return;
    const picked = selectedThemeObjects();
    if (picked.length !== 2) {
      el.themeSummary.textContent = 'Aún no has confirmado los 2 temas de los castillos.';
      return;
    }
    el.themeSummary.innerHTML = `<b>Castillo A:</b> ${safe(picked[0].castleName)}<br><b>Castillo B:</b> ${safe(picked[1].castleName)}`;
  }

  function selectedThemeObjects() {
    return (S.selectedThemes || []).map(themeById).filter(Boolean);
  }

  function safe(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]));
  }

  function log(msg) {}

  function calculatedGrade() {
    const killed = S.smallKilled + S.largeKilled;
    if (killed >= TOTAL_MONSTERS) return MAX_GRADE;
    const raw = 0.05 * S.smallKilled + 0.10 * S.largeKilled - 0.10 * S.leaks - (S.castlePenaltyPoints || 0);
    return clamp(Number((raw * (S.gradeMultiplier || 1)).toFixed(3)), 0, MAX_GRADE);
  }

  function addGrade() {
    S.grade = calculatedGrade();
  }

  async function enterFullscreen() {
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      try { await root.requestFullscreen(); } catch (_) {}
    }
  }

  function resize() {
    const r = el.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(760, r.width);
    const h = Math.max(420, r.height);
    el.canvas.width = Math.round(w * dpr);
    el.canvas.height = Math.round(h * dpr);
    el.canvas.style.width = `${w}px`;
    el.canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildMap(w, h);
  }

  function buildMap(w, h) {
    const layout = S.resolvedLayout || S.layoutMode || 'right';
    const mode = S.mapMode || 'central';
    const roundabouts = roundaboutLayout(layout, w, h);
    S.roundabouts = roundabouts;

    const castles = castleLayout(layout, w, h);
    if (S.castles.length) {
      Object.assign(S.castles[0], castles.A);
      Object.assign(S.castles[1], castles.B);
    }

    const entries = routeEntries(layout, w, h);
    const wiggle = mode === 'laberinto' ? 58 : (mode === 'bosque' ? 42 : 32);

    S.paths = {
      A1: makeDualRoundaboutRoute(entries.A1, castles.A, roundabouts, -1, 'A', wiggle),
      A2: makeDualRoundaboutRoute(entries.A2, castles.A, roundabouts,  1, 'A', wiggle),
      B1: makeDualRoundaboutRoute(entries.B1, castles.B, roundabouts, -1, 'B', wiggle),
      B2: makeDualRoundaboutRoute(entries.B2, castles.B, roundabouts,  1, 'B', wiggle)
    };

    const old = new Map(S.slots.map(s => [s.id, s.occupied]));
    const slots = [];
    const zoneKinds = ['arrow', 'cannon', 'ice', 'ray'];
    Object.entries(S.paths).forEach(([lane, path], idx) => {
      const castleId = lane[0];
      const laneSign = lane.endsWith('1') ? -1 : 1;
      const ratios = mode === 'laberinto'
        ? [.08, .16, .24, .33, .43, .53, .63, .73, .83, .91]
        : [.10, .20, .30, .40, .50, .60, .70, .80, .90];
      const plans = [];
      ratios.forEach((ratio, j) => {
        const primary = ((j % 2) ? -laneSign : laneSign);
        plans.push({ ratio, side: primary, off: 42 + (j % 3) * 7 });
        plans.push({ ratio: clamp(ratio + (j % 2 ? -.03 : .03), .06, .94), side: -primary, off: 58 + (j % 4) * 6 });
      });
      plans.forEach((plan, j) => {
        const pnt = pointAtRatio(path, plan.ratio);
        const sx = clamp(pnt.x + Math.cos(pnt.ang + Math.PI / 2) * plan.off * plan.side, 64, w - 64);
        const sy = clamp(pnt.y + Math.sin(pnt.ang + Math.PI / 2) * plan.off * plan.side, 68, h - 68);
        if (roundabouts.some(R => Math.hypot(sx - R.x, sy - R.y) < R.r + 112)) return;
        if (S.castles.some(c => Math.hypot(sx - c.x, sy - c.y) < 104)) return;
        if (slots.some(q => Math.hypot(q.x - sx, q.y - sy) < 42)) return;
        slots.push({ id: `${layout}_${mode}_${lane}_${j}`, path: castleId, x: sx, y: sy, special: false, zone: zoneKinds[(idx + j) % zoneKinds.length] });
      });
    });

    roundabouts.forEach((R, idx) => {
      [Math.PI * .15, Math.PI * .85, Math.PI * 1.15, Math.PI * 1.85].forEach((ang, j) => {
        const rr = R.r + 106;
        const sx = clamp(R.x + Math.cos(ang) * rr, 64, w - 64);
        const sy = clamp(R.y + Math.sin(ang) * rr, 68, h - 68);
        if (!slots.some(q => Math.hypot(q.x - sx, q.y - sy) < 42) && !S.castles.some(c => Math.hypot(sx - c.x, sy - c.y) < 104)) {
          slots.push({
            id: `${layout}_${mode}_ROTONDA_${idx + 1}_SMALL_${j}`,
            path: idx % 2 === 0 ? 'A' : 'B',
            x: sx,
            y: sy,
            special: false,
            zone: zoneKinds[(idx + j) % zoneKinds.length],
            rotunda: idx + 1
          });
        }
      });
      slots.push({
        id: `${layout}_${mode}_ROTONDA_${idx + 1}_SPECIAL`,
        path: 'C',
        x: R.x,
        y: R.y,
        special: true,
        zone: 'special',
        rotunda: idx + 1
      });
    });

    S.slots = slots.map(sl => ({ ...sl, occupied: old.get(sl.id) || null }));
    S.towers.forEach(t => {
      const sl = S.slots.find(slot => slot.id === t.slot);
      if (sl) { t.x = sl.x; t.y = sl.y; sl.occupied = t.id; }
    });
  }

  function roundaboutLayout(layout, w, h) {
    const r = Math.max(42, Math.min(w * .055, h * .098));
    const defs = {
      right: [
        { id: 'R1', label: 'Rotonda I', x: w * .32, y: h * .55, r },
        { id: 'R2', label: 'Rotonda II', x: w * .68, y: h * .50, r: r * 1.08 }
      ],
      opposite: [
        { id: 'R1', label: 'Rotonda I', x: w * .34, y: h * .61, r },
        { id: 'R2', label: 'Rotonda II', x: w * .66, y: h * .39, r: r * 1.06 }
      ],
      diagonal: [
        { id: 'R1', label: 'Rotonda I', x: w * .34, y: h * .39, r },
        { id: 'R2', label: 'Rotonda II', x: w * .66, y: h * .61, r: r * 1.06 }
      ],
      vertical: [
        { id: 'R1', label: 'Rotonda I', x: w * .32, y: h * .50, r },
        { id: 'R2', label: 'Rotonda II', x: w * .68, y: h * .50, r: r * 1.08 }
      ]
    };
    return (defs[layout] || defs.right).map(R => ({ ...R }));
  }

  function castleLayout(layout, w, h) {
    const defs = {
      right:    { A: { x: w * .925, y: h * .22 }, B: { x: w * .925, y: h * .78 }, name: 'oriente' },
      opposite: { A: { x: w * .88,  y: h * .18 }, B: { x: w * .14,  y: h * .82 }, name: 'esquinas opuestas' },
      diagonal: { A: { x: w * .15,  y: h * .20 }, B: { x: w * .88,  y: h * .80 }, name: 'diagonal' },
      vertical: { A: { x: w * .52,  y: h * .15 }, B: { x: w * .52,  y: h * .87 }, name: 'norte-sur' }
    };
    return defs[layout] || defs.right;
  }

  function routeEntries(layout, w, h) {
    const defs = {
      right: {
        A1: { x: -48, y: h * .14 }, A2: { x: -48, y: h * .36 },
        B1: { x: -48, y: h * .66 }, B2: { x: -48, y: h * .90 }
      },
      opposite: {
        A1: { x: -48, y: h * .16 }, A2: { x: w * .42, y: -48 },
        B1: { x: w + 48, y: h * .72 }, B2: { x: w * .58, y: h + 48 }
      },
      diagonal: {
        A1: { x: w + 48, y: h * .16 }, A2: { x: w * .60, y: -48 },
        B1: { x: -48, y: h * .72 }, B2: { x: w * .38, y: h + 48 }
      },
      vertical: {
        A1: { x: -48, y: h * .30 }, A2: { x: w + 48, y: h * .30 },
        B1: { x: -48, y: h * .70 }, B2: { x: w + 48, y: h * .70 }
      }
    };
    return defs[layout] || defs.right;
  }

  function makeDualRoundaboutRoute(entry, castle, roundabouts, laneSign, castleId, wiggle) {
    const [first, second] = orderedRoundabouts(entry, castle, roundabouts);
    const path = [];
    const roadGap = Math.max(50, Math.min(first.r, second.r) * .68);
    const r1 = first.r + roadGap;
    const r2 = second.r + roadGap;

    const aEntryFirst = Math.atan2(entry.y - first.y, entry.x - first.x);
    const aFirstSecond = Math.atan2(second.y - first.y, second.x - first.x);
    const pIn1 = pointOnCircle(first, r1, aEntryFirst);
    const pOut1 = pointOnCircle(first, r1, aFirstSecond);

    const aSecondFirst = Math.atan2(first.y - second.y, first.x - second.x);
    const aSecondCastle = Math.atan2(castle.y - second.y, castle.x - second.x);
    const pIn2 = pointOnCircle(second, r2, aSecondFirst);
    const pOut2 = pointOnCircle(second, r2, aSecondCastle);

    pushWiggledSegment(path, entry, pIn1, laneSign, wiggle, true);
    const arcDir1 = (castleId === 'A' ? 1 : -1) * laneSign;
    path.push(...arcAround(first, r1, aEntryFirst, aFirstSecond, arcDir1, 9, Math.PI * 1.10));

    pushWiggledSegment(path, pOut1, pIn2, -laneSign, wiggle * .72, false);
    const arcDir2 = (castleId === 'A' ? -1 : 1) * laneSign;
    path.push(...arcAround(second, r2, aSecondFirst, aSecondCastle, arcDir2, 10, Math.PI * 1.18));

    const dx = castle.x - second.x, dy = castle.y - second.y;
    const len = Math.hypot(dx, dy) || 1;
    const near = { x: castle.x - dx / len * 78, y: castle.y - dy / len * 64 };
    pushWiggledSegment(path, pOut2, near, laneSign, wiggle * .86, false);
    return compressPath(path);
  }

  function orderedRoundabouts(entry, castle, roundabouts) {
    const a = roundabouts[0], b = roundabouts[1];
    const scoreAB = dist(entry, a) + dist(a, b) + dist(b, castle);
    const scoreBA = dist(entry, b) + dist(b, a) + dist(a, castle);
    return scoreAB <= scoreBA ? [a, b] : [b, a];
  }

  function pushWiggledSegment(out, from, to, laneSign, wiggle, includeStart) {
    const dir = unit(to.x - from.x, to.y - from.y);
    if (includeStart || !out.length) out.push(from);
    out.push(offsetPoint(lerpPoint(from, to, .24), dir, laneSign * wiggle * .72));
    out.push(offsetPoint(lerpPoint(from, to, .50), dir, -laneSign * wiggle * .50));
    out.push(offsetPoint(lerpPoint(from, to, .76), dir, laneSign * wiggle * .42));
    out.push(to);
  }

  function compressPath(path) {
    const out = [];
    path.forEach(p => {
      const last = out[out.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 4) out.push(p);
    });
    return out;
  }

  function pointOnCircle(c, r, a) { return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; }
  function lerpPoint(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }
  function unit(dx, dy) { const l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
  function offsetPoint(p, dir, amount) { return { x: p.x + -dir.y * amount, y: p.y + dir.x * amount }; }
  function arcAround(C, r, a0, a1, dir, n, minAbs = Math.PI) {
    let d = a1 - a0;
    if (dir >= 0) { while (d < 0) d += Math.PI * 2; }
    else { while (d > 0) d -= Math.PI * 2; }
    if (Math.abs(d) < minAbs) d += Math.sign(dir || 1) * Math.PI * 2;
    const pts = [];
    for (let i = 1; i <= n; i++) pts.push(pointOnCircle(C, r, a0 + d * i / n));
    return pts;
  }

  function pointAtRatio(path, ratio) {
    const lengths = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      lengths.push(len); total += len;
    }
    let target = total * ratio, acc = 0;
    for (let i = 1; i < path.length; i++) {
      const len = lengths[i - 1];
      if (acc + len >= target) {
        const a = path[i - 1], b = path[i];
        const t = (target - acc) / len;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: Math.atan2(b.y - a.y, b.x - a.x) };
      }
      acc += len;
    }
    const a = path[path.length - 2], b = path[path.length - 1];
    return { x: b.x, y: b.y, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  function makeQueue() {
    const q = [];
    for (let wave = 1; wave <= 10; wave++) {
      // 20 enemigos por oleada: 8 orcos pequeños, 6 orcos grandes, 4 catapultas y 2 arietes.
      for (let i = 0; i < 8; i++) {
        const kind = (i % 5 === 0) ? 'crusher' : (i % 3 === 0 ? 'ghost' : 'small');
        q.push({ size: 'small', kind, path: (i + wave) % 2 ? 'A' : 'B', wave });
      }

      for (let j = 0; j < 6; j++) {
        const kind = ((j + wave) % 3 === 0) ? 'behemoth' : (((j + wave) % 2) ? 'golem' : 'ogre');
        q.push({ size: 'large', kind, path: (j + wave) % 2 ? 'A' : 'B', wave });
      }

      for (let k = 0; k < 4; k++) {
        q.push({ size: 'large', kind: 'catapult', path: (k + wave) % 2 ? 'A' : 'B', wave });
      }

      for (let r = 0; r < 2; r++) {
        q.push({ size: 'large', kind: 'ram', path: (r + wave) % 2 ? 'B' : 'A', wave });
      }

      q.push({ pause: 0.6, wave });
    }
    return q;
  }

  async function start() {
    const pickedThemes = selectedThemeObjects();
    if (pickedThemes.length !== 2) {
      alert('Selecciona exactamente 2 temas para los castillos.');
      return;
    }

    S.student = el.student.value.trim() || 'Jugador';
    [S.themeA, S.themeB] = pickedThemes;
    // Configuración fija para que la portada sea breve y el tablero aparezca sin desplazamiento.
    S.speed = 'normal';
    S.mapMode = 'central';
    S.layoutMode = 'right';
    S.resolvedLayout = 'right';
    S.towerKind = el.towerKind?.value || 'arrow';

    Object.assign(S, {
      running: true, paused: false, modal: false, finished: false, mode: 'smart', grade: 0,
      towers: [], enemies: [], corpses: [], wrecks: [], bullets: [], parts: [], queue: makeQueue(), timer: 1, wave: 1,
      smallSpawned: 0, largeSpawned: 0, smallKilled: 0, largeKilled: 0, leaks: 0,
      questions: 0, correct: 0, wrong: 0, history: [], reportHTML: '', selectedTower: null,
      startedAt: new Date().toLocaleString('es-CO'), endedAt: '', startedMs: Date.now(), endedMs: 0, questionStartedMs: 0,
      towersBuilt: 0, towersLost: 0, upgradesCompleted: 0, castleHits: 0, castlePenaltyPoints: 0, castlesHalfPenaltyApplied: false, gradeMultiplier: 1, formationCounts: { A1: 0, A2: 0, B1: 0, B2: 0 }, laneCycle: { A: 0, B: 0 }
    });
    S.castles = [
      { id: 'A', theme: S.themeA, x: 0, y: 0, life: 100, collapseTime: 0, collapsed: false, atk: 0, rate: 0.88, range: 220, dmg: 18, arrowCount: 2 },
      { id: 'B', theme: S.themeB, x: 0, y: 0, life: 100, collapseTime: 0, collapsed: false, atk: .35, rate: 0.88, range: 220, dmg: 18, arrowCount: 2 }
    ];

    await enterFullscreen();
    document.body.classList.add('game-active');
    el.menu.classList.add('hidden');
    el.game.classList.remove('hidden');
    resize();
    seedRoundaboutTowers();
    setMode('smart');
    hud();
    window.SCORMBridge?.initialize?.();
    S.last = performance.now();
    requestAnimationFrame(loop);
  }

  function hud() {
    el.grade.textContent = S.grade.toFixed(2);
    el.hStudent.textContent = S.student || 'Jugador';
    el.wave.textContent = `${S.wave}/10`;
    if (el.total) el.total.textContent = `${S.smallKilled + S.largeKilled}/${TOTAL_MONSTERS}`;
    el.small.textContent = `${S.smallKilled}/${TOTAL_SMALL}`;
    el.large.textContent = `${S.largeKilled}/${TOTAL_LARGE}`;
    el.leaks.textContent = S.leaks;
    el.qs.textContent = `${S.questions} (${S.correct}C · ${S.wrong}I)`;
    if (el.castleInfo) el.castleInfo.innerHTML = '';
    window.SCORMBridge?.saveScore?.(S.grade, S.questions);
  }

  function setMode(m) {
    S.mode = m;
    if (el.tip) {
      el.tip.textContent = '';
      el.tip.style.display = 'none';
    }
  }

  function themeForPath(p) {
    return p === 'A' ? S.themeA : S.themeB;
  }

  function weaponStage(lvl) { return lvl >= 3 ? 'missile' : (lvl >= 2 ? 'cannon' : 'arrow'); }
  function weaponStageInfo(lvl) { return WEAPON_STAGE[Math.min(3, Math.max(1, lvl))] || WEAPON_STAGE[1]; }
  function nextWeaponStageInfo(t) { return weaponStageInfo(Math.min(3, (t?.lvl || 1) + 1)); }
  function towerTargetCount(lvl) { return Math.min(3, Math.max(1, lvl || 1)); }
  function towerSpriteKind(t) { return ['arrow','cannon','ice','ray'].includes(t?.kind) ? t.kind : 'arrow'; }



  function randomCastleTheme() {
    return Math.random() < .5 ? { theme: S.themeA, path: 'A' } : { theme: S.themeB, path: 'B' };
  }

  function pickQuestion(theme, dif) {
    const a = (QUESTIONS[theme.id] && QUESTIONS[theme.id][dif]) || [];
    const item = a[Math.floor(Math.random() * a.length)];
    if (typeof item === 'function') return item();
    if (item && typeof item === 'object') return { ...item, options: (item.options || []).slice() };
    return item;
  }

  function closeQuestionModal() {
    if (el.qModal) el.qModal.classList.add('hidden');
    if (el.qFeed) { el.qFeed.className = 'feed hidden'; el.qFeed.innerHTML = ''; }
    if (el.qActions) el.qActions.classList.add('hidden');
    S.modal = false;
    S.current = null;
  }

  function ask(data) {
    const q = pickQuestion(data.theme, data.dif);
    if (!q) { alert('Faltan preguntas para este tema.'); return; }
    S.modal = true;
    S.questionStartedMs = Date.now();
    S.current = { ...data, q };
    el.qTheme.textContent = data.theme.castleName;
    const towerLabel = data.special ? TOWER_TYPES.special.label : (TOWER_TYPES[data.towerKind || S.towerKind]?.label || 'torre');
    const nextStage = data.type === 'upgrade' ? nextWeaponStageInfo(S.towers.find(x => x.id === data.tower)) : null;
    el.qTitle.textContent = data.type === 'build'
      ? (data.special ? 'Pregunta para construir torre especial' : `Pregunta para construir ${towerLabel}`)
      : `Pregunta de ecuaciones diferenciales para fortificar ${towerLabel} a ${nextStage?.label || 'nuevo nivel'}`;
    el.qDif.textContent = data.special ? 'Élite' : `${data.dif === 'hard' ? 'Difícil' : 'Básica'} · ${data.type === 'upgrade' ? (nextStage?.label || towerLabel) : towerLabel}`;
    el.qText.innerHTML = q.prompt + (q.hint ? `<details class="hintBox"><summary>Pista detallada</summary><div>${q.hint}</div></details>` : '');
    el.qFeed.className = 'feed hidden';
    el.qFeed.innerHTML = '';
    if (el.qActions) el.qActions.classList.add('hidden');
    if (el.qContinue) {
      el.qContinue.onclick = closeQuestionModal;
      el.qContinue.blur();
    }
    el.qOptions.innerHTML = '';
    q.options.forEach((op, i) => {
      const b = document.createElement('button');
      b.innerHTML = `<b>${String.fromCharCode(65 + i)}.</b> ${op}`;
      b.onclick = () => answer(i);
      el.qOptions.appendChild(b);
    });
    el.qModal.classList.remove('hidden');
    window.MathJax?.typesetPromise?.([el.qModal]).catch(() => {});
  }

  function answer(i) {
    if (!S.current || S.current.answered) return;
    const c = S.current, q = c.q, ok = i === q.answer;
    S.current.answered = true;
    S.questions++;
    ok ? S.correct++ : S.wrong++;
    const towerBefore = c.tower ? S.towers.find(t => t.id === c.tower) : null;
    const duration = Math.max(0, Math.round((Date.now() - (S.questionStartedMs || Date.now())) / 1000));
    const targetStage = c.type === 'upgrade' ? (nextWeaponStageInfo(towerBefore)?.label || 'nuevo nivel') : 'Nivel I · 1 objetivo';
    S.history.push({
      time: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
      duration,
      themeId: c.theme.id,
      theme: c.theme.castleName,
      themeLabel: c.theme.label,
      topics: (c.theme.topics || []).slice(),
      dif: c.dif,
      type: c.type,
      action: c.type === 'upgrade' ? 'Fortificación' : (c.special ? 'Construcción especial' : 'Construcción'),
      towerKind: c.special ? 'special' : (c.towerKind || towerBefore?.kind || S.towerKind || 'arrow'),
      targetStage,
      prompt: q.prompt,
      sel: q.options[i],
      ans: q.options[q.answer],
      ok,
      hint: q.hint || '',
      feedback: q.feedback || '',
      solution: q.solution || ''
    });
    [...el.qOptions.children].forEach((b, k) => {
      b.disabled = true;
      if (k === q.answer) b.classList.add('right');
      if (k === i && !ok) b.classList.add('wrong');
    });
    el.qFeed.className = 'feed ' + (ok ? 'ok' : 'bad');
    const detailed = `${q.feedback || ''}${q.solution ? `<hr><b>Solución guiada:</b><br>${q.solution}` : ''}`;
    el.qFeed.innerHTML = ok ? `<b>Correcto.</b> ${detailed}` : `<b>Incorrecto.</b> Correcta: ${q.options[q.answer]}.<br>${detailed}`;
    if (ok) correctAction(c); else spawnSaboteur(c.path || towerPath(c.tower) || 'A');
    hud();
    if (el.qActions) el.qActions.classList.remove('hidden');
    if (el.qContinue) setTimeout(() => el.qContinue.focus(), 40);
    window.MathJax?.typesetPromise?.([el.qModal]).catch(() => {});
  }

  function towerStats(kind, lvl, special) {
    const baseKind = ['arrow','cannon','ice','ray'].includes(kind) ? kind : 'arrow';
    const tier = Math.min(3, Math.max(1, lvl || 1));
    const levelIndex = tier - 1;
    const table = {
      arrow: [
        { hp: 3, max: 3, range: 132, dmg: 11, rate: .42, bulletSpeed: 620, bulletRadius: 4, bulletColor: '#ffdf8a', splash: 0, slowTime: 0, guided: false, weapon: 'arrow', targets: 1 },
        { hp: 5, max: 5, range: 156, dmg: 14, rate: .39, bulletSpeed: 660, bulletRadius: 4, bulletColor: '#ffd58a', splash: 0, slowTime: 0, guided: false, weapon: 'arrow', targets: 2 },
        { hp: 7, max: 7, range: 184, dmg: 17, rate: .36, bulletSpeed: 705, bulletRadius: 5, bulletColor: '#fff2c2', splash: 0, slowTime: 0, guided: false, weapon: 'arrow', targets: 3 }
      ],
      cannon: [
        { hp: 5, max: 5, range: 140, dmg: 28, rate: .82, bulletSpeed: 500, bulletRadius: 6, bulletColor: '#ffb25d', splash: 30, slowTime: 0, guided: false, weapon: 'cannon', targets: 1 },
        { hp: 7, max: 7, range: 165, dmg: 34, rate: .74, bulletSpeed: 535, bulletRadius: 6, bulletColor: '#ff9858', splash: 40, slowTime: 0, guided: false, weapon: 'cannon', targets: 2 },
        { hp: 9, max: 9, range: 192, dmg: 42, rate: .66, bulletSpeed: 560, bulletRadius: 7, bulletColor: '#ff7f57', splash: 52, slowTime: 0, guided: false, weapon: 'cannon', targets: 3 }
      ],
      ice: [
        { hp: 4, max: 4, range: 136, dmg: 10, rate: .62, bulletSpeed: 560, bulletRadius: 5, bulletColor: '#a7f3ff', splash: 14, slowTime: 1.35, guided: false, weapon: 'ice', targets: 1 },
        { hp: 6, max: 6, range: 162, dmg: 13, rate: .58, bulletSpeed: 590, bulletRadius: 5, bulletColor: '#8ee9ff', splash: 18, slowTime: 1.85, guided: false, weapon: 'ice', targets: 2 },
        { hp: 8, max: 8, range: 190, dmg: 16, rate: .54, bulletSpeed: 620, bulletRadius: 6, bulletColor: '#d4fbff', splash: 24, slowTime: 2.25, guided: false, weapon: 'ice', targets: 3 }
      ],
      ray: [
        { hp: 4, max: 4, range: 162, dmg: 15, rate: .52, bulletSpeed: 980, bulletRadius: 4, bulletColor: '#b6b8ff', splash: 0, slowTime: 0, guided: false, weapon: 'ray', targets: 1 },
        { hp: 6, max: 6, range: 192, dmg: 19, rate: .46, bulletSpeed: 1120, bulletRadius: 4, bulletColor: '#9ca9ff', splash: 0, slowTime: 0, guided: false, weapon: 'ray', targets: 2 },
        { hp: 8, max: 8, range: 224, dmg: 24, rate: .40, bulletSpeed: 1260, bulletRadius: 5, bulletColor: '#dfe4ff', splash: 0, slowTime: 0, guided: false, weapon: 'ray', targets: 3 }
      ]
    };
    const stats = { ...(table[baseKind] || table.arrow)[levelIndex] };
    if (special) {
      stats.hp += 2; stats.max += 2;
      stats.range += 18;
      stats.dmg = Math.round(stats.dmg * 1.18);
      stats.rate = Number((stats.rate * .92).toFixed(2));
      stats.splash = Math.round(stats.splash * 1.12);
    }
    return stats;
  }

  function applyTowerStats(t, heal = true) {
    const st = towerStats(t.kind || (t.special ? 'special' : 'arrow'), t.lvl, t.special);
    const hpRatio = t.max ? clamp(t.hp / t.max, 0, 1) : 1;
    Object.assign(t, st);
    if (!heal) t.hp = Math.max(1, Math.round(t.max * hpRatio));
    t.cool = Math.min(t.cool || 0, t.rate);
  }

  function seedRoundaboutTowers() {
    const specials = S.slots.filter(s => s.special && s.rotunda).sort((a, b) => (a.rotunda || 0) - (b.rotunda || 0));
    specials.forEach((s, idx) => {
      let t = s.occupied ? S.towers.find(x => x.id === s.occupied) : null;
      if (!t) {
        t = {
          id: uid(), slot: s.id, path: 'C', theme: (idx % 2 ? S.themeB : S.themeA).id,
          kind: idx % 2 ? 'ray' : 'cannon', x: s.x, y: s.y, special: true, guardian: true,
          lvl: 1, prog: 0, hp: 1, max: 1, range: 100, dmg: 1, rate: 1, cool: .60 + idx * .22
        };
        applyTowerStats(t, true);
        S.towers.push(t);
        s.occupied = t.id;
      } else {
        t.x = s.x; t.y = s.y; t.path = 'C'; t.special = true; t.guardian = true;
        applyTowerStats(t, false);
        s.occupied = t.id;
      }
    });
  }

  function correctAction(c) {
    if (c.type === 'build') {
      const s = S.slots.find(x => x.id === c.slot);
      if (!s || s.occupied) return;
      const special = !!c.special || !!s.special;
      const kind = special ? (c.towerKind && c.towerKind !== 'special' ? c.towerKind : ((S.towersBuilt + S.upgradesCompleted) % 2 ? 'ray' : 'cannon')) : (c.towerKind || S.towerKind || 'arrow');
      const t = { id: uid(), slot: s.id, path: special ? 'C' : s.path, theme: c.theme.id, kind, x: s.x, y: s.y, special, lvl: 1, prog: 0, hp: 1, max: 1, range: 100, dmg: 1, rate: 1, cool: 0 };
      applyTowerStats(t, true);
      S.towers.push(t);
      S.towersBuilt++;
      s.occupied = t.id;
      S.selectedTower = t.id;
      burst(s.x, s.y, special ? '#ffcf6b' : (TOWER_TYPES[kind]?.color || '#77d9ff'), 22);
    }
    if (c.type === 'upgrade') {
      const t = S.towers.find(x => x.id === c.tower);
      if (!t || t.lvl >= 3) return;
      t.lvl = Math.min(3, t.lvl + 1);
      S.upgradesCompleted++;
      t.prog = 0;
      applyTowerStats(t, true);
      S.selectedTower = t.id;
      burst(t.x, t.y, (TOWER_TYPES[t.kind]?.color || '#ffd56d'), 20);
    }
  }

  function towerPath(id) { return S.towers.find(t => t.id === id)?.path; }
  function spawnSaboteur(path) { spawn({ kind: 'saboteur', size: 'special', path: path === 'C' ? (Math.random() < .5 ? 'A' : 'B') : path, wave: S.wave }); }

  function pointer(e) {
    const r = el.canvas.getBoundingClientRect();
    const p = e.touches?.[0] || e;
    return { x: p.clientX - r.left, y: p.clientY - r.top };
  }

  function canvasClick(e) {
    e.preventDefault();
    if (!S.running || S.paused || S.modal || S.finished) return;
    const p = pointer(e);

    const t = nearestTower(p);
    if (t) {
      S.selectedTower = t.id;
      if (t.lvl >= 3) return;
      ask({ type: 'upgrade', dif: 'hard', theme: themeById(t.theme), tower: t.id, path: t.path, special: !!t.special, towerKind: t.kind });
      return;
    }

    const s = nearestSlot(p);
    if (!s) return;
    if (s.special) {
      const pick = randomCastleTheme();
      ask({ type: 'build', dif: 'hard', theme: pick.theme, slot: s.id, path: pick.path, special: true, towerKind: 'special' });
    } else {
      S.towerKind = el.towerKind?.value || S.towerKind || 'arrow';
      ask({ type: 'build', dif: 'easy', theme: themeForPath(s.path), slot: s.id, path: s.path, special: false, towerKind: S.towerKind });
    }
  }

  function nearestSlot(p) {
    let best = null, bd = 40;
    S.slots.forEach(s => {
      if (s.occupied) return;
      const limit = s.special ? 52 : 40;
      const d = dist(p, s);
      if (d < Math.min(bd, limit) || (s.special && d < limit && (!best || !best.special))) { bd = d; best = s; }
    });
    return best;
  }

  function nearestTower(p) {
    let best = null, bd = 48;
    S.towers.forEach(t => {
      const d = dist(p, t);
      if (d < bd) { bd = d; best = t; }
    });
    if (!best) {
      const slot = S.slots.find(s => s.occupied && dist(p, s) < 44);
      if (slot) best = S.towers.find(t => t.id === slot.occupied) || null;
    }
    return best;
  }

  function estats(d) {
    const k = pace[S.speed] || pace.normal;
    const base = {
      small: { name: 'Orco explorador', hp: 54, spd: 64, r: 15, role: 'castle', color: '#77e49d' },
      ghost: { name: 'Orco espectral', hp: 48, spd: 90, r: 15, role: 'castle', color: '#d8e8ff' },
      crusher: { name: 'Orco rompedor de torres', hp: 92, spd: 54, r: 16, role: 'tower', color: '#ffac6d' },
      ogre: { name: 'Orco de raíz característica', hp: 275, spd: 38, r: 22, role: 'castle', color: '#ffd56d' },
      golem: { name: 'Orco acorazado de orden superior', hp: 340, spd: 31, r: 24, role: 'castle', color: '#bca0ff' },
      behemoth: { name: 'Orco berserker demoledor', hp: 320, spd: 33, r: 24, role: 'tower', color: '#ff8f67' },
      saboteur: { name: 'Orco saboteador espectral', hp: 130, spd: 68, r: 17, role: 'tower', color: '#ff6476' },
      catapult: { name: 'Catapulta orca', hp: 1, spd: 20, r: 26, role: 'siege', color: '#d6b37a' },
      ram: { name: 'Ariete orco pesado', hp: 2, spd: 17, r: 30, role: 'siege', color: '#c99156' }
    }[d.kind];
    const w = 1 + d.wave * .045;
    return { ...base, hp: Math.round(base.hp * w * k.hp), max: Math.round(base.hp * w * k.hp), spd: base.spd * k.speed };
  }

  function spawn(d) {
    const castle = d.path || 'A';
    const lane = nextLaneForCastle(castle);
    const path = S.paths[lane];
    const st = estats(d);
    if (!path) return;
    const first = path[1] || path[0];
    const ang = Math.atan2(first.y - path[0].y, first.x - path[0].x);
    const formation = formationForSpawn(d.kind, lane);
    const perp = { x: Math.cos(ang + Math.PI / 2), y: Math.sin(ang + Math.PI / 2) };
    const startX = path[0].x - Math.cos(ang) * formation.lag + perp.x * formation.lateral;
    const startY = path[0].y - Math.sin(ang) * formation.lag + perp.y * formation.lateral;
    const baseSpeed = st.spd * (d.kind === 'catapult' || d.kind === 'ram' ? 0.98 : 1);
    S.enemies.push({
      id: uid(), castle, lane,
      x: startX,
      y: startY,
      vx: Math.cos(ang) * baseSpeed * .86,
      vy: Math.sin(ang) * baseSpeed * .86,
      heading: ang, stride: Math.random() * Math.PI * 2,
      speedFactor: d.kind === 'catapult' ? .84 : (d.kind === 'ram' ? .82 : (.96 + (formation.file - 2) * .012)),
      seg: 1, atk: 0, target: null,
      formationLateral: formation.lateral, formationLag: formation.lag, formationRank: formation.rank, formationFile: formation.file,
      towerDamageFactor: d.kind === 'ram' ? 0.50 : (d.kind === 'catapult' ? 0.72 : (d.size === 'large' ? 0.62 : 1)),
      attackRange: d.kind === 'catapult' ? 220 : 0,
      size: d.size, kind: d.kind, wave: d.wave, ...st
    });
    if (d.size === 'small') S.smallSpawned++;
    if (d.size === 'large') S.largeSpawned++;
  }

  function loop(now) {
    if (!S.running) return;
    const dt = Math.min(.05, (now - S.last) / 1000 || 0);
    S.last = now;
    if (!S.paused && !S.modal && !S.finished) update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function update(dt) {
    spawns(dt);
    enemies(dt);
    towers(dt);
    castleDefense(dt);
    bullets(dt);
    parts(dt);
    updateCorpses(dt);
    updateWrecks(dt);
    updateCastleStates(dt);
    clean();
    if (S.castles.every(c => c.life <= 0 && c.collapsed)) {
      if (!S.castlesHalfPenaltyApplied) {
        S.castlesHalfPenaltyApplied = true;
        S.gradeMultiplier = 0.5;
        addGrade();
        hud();
      }
      finish('Derrota: ambos castillos llegaron a 0 de vida y quedaron completamente derrumbados.');
      return;
    }
    if (!S.queue.length && !S.enemies.length) finish('Ola completa: los castillos fueron defendidos.');
  }

  function updateCastleStates(dt) {
    S.castles.forEach(c => {
      if (c.life <= 0) {
        c.collapseTime = Math.min(CASTLE_COLLAPSE_DURATION, (c.collapseTime || 0) + dt);
        c.collapsed = c.collapseTime >= CASTLE_COLLAPSE_DURATION;
      } else {
        c.collapseTime = 0;
        c.collapsed = false;
      }
    });
  }

  function spawns(dt) {
    S.timer -= dt;
    if (S.timer > 0 || !S.queue.length) return;
    const n = S.queue[0];
    if (n.pause) {
      const aliveInWave = S.enemies.some(e => e.hp > 0 && e.wave === n.wave);
      if (aliveInWave) {
        S.timer = 0.35;
        return;
      }
      S.queue.shift();
      S.wave = Math.min(10, n.wave + 1);
      S.timer = n.pause;
      S.formationCounts = { A1: 0, A2: 0, B1: 0, B2: 0 };
      hud();
      return;
    }
    S.queue.shift();
    spawn(n);
    S.timer = (pace[S.speed] || pace.normal).spawn;
  }

  function enemies(dt) {
    buildSwarmGrid();
    S.enemies.forEach(e => {
      if (e.hp <= 0) return;
      e.slow = Math.max(0, (e.slow || 0) - dt);
      e.stride = (e.stride || 0) + dt * (5.2 + enemySpeed(e) * .025);
      e.animClock = (e.animClock || 0) + dt;
      e.attacking = false;
      if (e.kind === 'catapult') moveCatapult(e, dt);
      else if (e.kind === 'ram') moveRam(e, dt);
      else moveAssault(e, dt);
      const nextAnim = e.attacking ? 'attack' : 'walk';
      if (e.animState !== nextAnim) {
        e.animState = nextAnim;
        e.animClock = 0;
      }
    });
  }

  function enemySpeed(e) {
    return e.spd * (e.speedFactor || 1) * ((e.slow || 0) > 0 ? .52 : 1);
  }

  function nextLaneForCastle(castle) {
    const variants = castle === 'A' ? ['A1', 'A2'] : ['B1', 'B2'];
    const idx = S.laneCycle?.[castle] || 0;
    if (S.laneCycle) S.laneCycle[castle] = idx + 1;
    return variants[idx % variants.length];
  }

  function formationForSpawn(kind, lane) {
    if (!S.formationCounts) S.formationCounts = { A1: 0, A2: 0, B1: 0, B2: 0 };
    const idx = S.formationCounts[lane] || 0;
    S.formationCounts[lane] = idx + 1;
    const cols = 5;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const baseOffsets = [-2, -1, 0, 1, 2];
    let lateral = baseOffsets[col] * 15;
    let lag = row * 34 + Math.floor(col / 2) * 2;
    if (kind === 'catapult') { lateral = [-18, 18, 0, -9, 9][col]; lag += 16; }
    if (kind === 'ram') { lateral = [-12, 12, 0, -24, 24][col]; lag += 10; }
    return { lateral, lag, rank: row, file: col };
  }

  function pointOnPathWithFormation(e, path, seg) {
    const raw = path?.[seg];
    if (!raw) return null;
    const prev = path[Math.max(0, seg - 1)] || raw;
    const dir = safeUnit(raw.x - prev.x, raw.y - prev.y);
    const perp = { x: -dir.y, y: dir.x };
    const lag = e.formationLag || 0;
    const lateral = e.formationLateral || 0;
    return { x: raw.x - dir.x * lag + perp.x * lateral, y: raw.y - dir.y * lag + perp.y * lateral, prev };
  }

  function nearestTowerForEnemy(e) {
    let best = null, bd = Infinity;
    S.towers.forEach(t => {
      const d = dist(e, t);
      if (d < bd) { bd = d; best = t; }
    });
    return best;
  }

  function applyCastlePenalty(e) {
    S.castleHits = (S.castleHits || 0) + 1;
    const penalty = 0.05;
    S.castlePenaltyPoints = (S.castlePenaltyPoints || 0) + penalty;
    addGrade();
    hud();
  }

  function onCastleDestroyedByEnemy(castle, e) {
    castle.collapseTime = 0;
    castle.collapsed = false;
    burst(castle.x, castle.y - 18, castle.id === 'A' ? '#7dd3fc' : '#c084fc', 40);
    burst(castle.x + 16, castle.y - 8, '#ff7a59', 24);
    const fallback = S.castles.find(c => c.id !== castle.id && c.life > 0 && !c.collapsed);
    if (fallback) rerouteEnemyToCastlePath(e, fallback.id);
    else e.target = null;
  }

  function damageCastleByEnemy(castle, e, damage) {
    const before = castle.life;
    castle.life = Math.max(0, castle.life - damage);
    applyCastlePenalty(e);
    burst(castle.x + (Math.random() * 26 - 13), castle.y - 14 + (Math.random() * 18 - 9), '#ff6476', 10);
    if (before > 0 && castle.life === 0) onCastleDestroyedByEnemy(castle, e);
  }

  function nearestCatapultTarget(e) {
    let bestTower = null, towerDist = Infinity;
    S.towers.forEach(t => {
      const d = dist(e, t);
      if (d <= (e.attackRange || 220) && d < towerDist) { towerDist = d; bestTower = t; }
    });
    if (bestTower) return { type: 'tower', target: bestTower, distance: towerDist };
    let bestCastle = null, castleDist = Infinity;
    S.castles.forEach(c => {
      if (c.collapsed || c.life <= 0) return;
      const d = dist(e, c);
      if (d <= (e.attackRange || 220) * 1.12 && d < castleDist) { castleDist = d; bestCastle = c; }
    });
    return bestCastle ? { type: 'castle', target: bestCastle, distance: castleDist } : null;
  }

  function moveCatapult(e, dt) {
    const targetInfo = nearestCatapultTarget(e);
    if (targetInfo) {
      e.attacking = true;
      e.vx *= Math.max(0, 1 - dt * 10);
      e.vy *= Math.max(0, 1 - dt * 10);
      e.recoil = Math.max(0, (e.recoil || 0) - dt * 2.2);
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = 2.35;
        e.recoil = 1;
        launchCatapultBoulder(e, targetInfo);
      }
      return;
    }

    const path = S.paths[e.lane];
    const tar = path?.[e.seg];
    if (!tar) {
      const castle = S.castles.find(c => c.id === e.castle && c.life > 0 && !c.collapsed) || nearestCastleForEnemy(e);
      if (!castle) return;
      const targetPoint = { x: castle.x - 115, y: castle.y - 15 };
      if (dist(e, targetPoint) > 18) steerEnemy(e, targetPoint, dt);
      return;
    }
    const formed = pointOnPathWithFormation(e, path, e.seg) || { x: tar.x, y: tar.y, prev: path[Math.max(0, e.seg - 1)] || tar };
    const prev = formed.prev;
    const progress = steerEnemy(e, formed, dt, { segmentStart: prev, segmentEnd: tar, progress: 0 });
    if (dist(e, formed) < Math.max(8, enemySpeed(e) * dt * 1.5) || progress > .985) e.seg++;
  }

  function moveRam(e, dt) {
    if (e.target) {
      const targetedTower = S.towers.find(x => x.id === e.target);
      if (targetedTower) {
        moveToTowerRam(e, dt);
        return;
      }
      e.target = null;
    }
    const nearbyTower = nearestNearbyTowerForEnemy(e);
    if (nearbyTower) {
      e.target = nearbyTower.id;
      moveToTowerRam(e, dt);
      return;
    }
    movePathRam(e, dt);
  }

  function movePathRam(e, dt) {
    const path = S.paths[e.lane];
    const tar = path?.[e.seg];
    if (!tar) {
      const castle = S.castles.find(c => c.id === e.castle && c.life > 0 && !c.collapsed) || nearestCastleForEnemy(e);
      if (castle) moveToCastleRam(e, castle, dt);
      return;
    }
    const formed = pointOnPathWithFormation(e, path, e.seg) || { x: tar.x, y: tar.y, prev: path[Math.max(0, e.seg - 1)] || tar };
    const prev = formed.prev;
    const progress = steerEnemy(e, formed, dt, { segmentStart: prev, segmentEnd: tar, progress: 0 });
    if (dist(e, formed) < Math.max(8, enemySpeed(e) * dt * 1.5) || progress > .985) e.seg++;
  }

  function moveToTowerRam(e, dt) {
    let t = S.towers.find(x => x.id === e.target);
    if (!t) { t = nearestTowerForEnemy(e); e.target = t?.id || null; }
    if (!t) { e.target = null; movePathRam(e, dt); return; }
    if (dist(e, t) > e.r + 18) {
      steerEnemy(e, t, dt);
    } else {
      e.attacking = true;
      e.vx *= Math.max(0, 1 - dt * 9);
      e.vy *= Math.max(0, 1 - dt * 9);
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = 1.05;
        e.ramPunch = 1;
        t.ramHits = (t.ramHits || 0) + 1;
        burst(t.x, t.y, '#ff7a59', 14);
        if ((t.ramHits || 0) >= 3) destroyTower(t);
      }
    }
  }

  function moveToCastleRam(e, castle, dt) {
    if (!castle || castle.collapsed || castle.life <= 0) {
      const fallback = nearestCastleForEnemy(e);
      if (fallback) rerouteEnemyToCastlePath(e, fallback.id);
      return;
    }
    const targetPoint = { x: castle.x, y: castle.y - 10 };
    if (dist(e, targetPoint) > e.r + 28) {
      steerEnemy(e, targetPoint, dt);
    } else {
      e.attacking = true;
      e.vx *= Math.max(0, 1 - dt * 9);
      e.vy *= Math.max(0, 1 - dt * 9);
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = 1.08;
        e.ramPunch = 1;
        damageCastleByEnemy(castle, e, 20);
      }
    }
  }

  function gridKey(x, y) {
    return `${Math.floor(x / SWARM.cell)},${Math.floor(y / SWARM.cell)}`;
  }

  function buildSwarmGrid() {
    swarmGrid.clear();
    S.enemies.forEach(e => {
      if (e.hp <= 0) return;
      const key = gridKey(e.x, e.y);
      if (!swarmGrid.has(key)) swarmGrid.set(key, []);
      swarmGrid.get(key).push(e);
    });
  }

  function nearbyEnemies(e) {
    const cx = Math.floor(e.x / SWARM.cell), cy = Math.floor(e.y / SWARM.cell);
    const out = [];
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const bucket = swarmGrid.get(`${gx},${gy}`);
        if (bucket) out.push(...bucket);
      }
    }
    return out;
  }

  function safeUnit(dx, dy) {
    const length = Math.hypot(dx, dy);
    return length > 1e-6 ? { x: dx / length, y: dy / length, length } : { x: 0, y: 0, length: 0 };
  }

  function closestPointOnSegment(p, a, b) {
    const abx = b.x - a.x, aby = b.y - a.y;
    const denom = abx * abx + aby * aby;
    if (denom < 1e-6) return { x: a.x, y: a.y, t: 0 };
    const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / denom, 0, 1);
    return { x: a.x + abx * t, y: a.y + aby * t, t };
  }

  function separationForce(e) {
    let x = 0, y = 0, count = 0;
    const desiredGap = Math.max(SWARM.separationRadius, e.r * 2.25);
    nearbyEnemies(e).forEach(other => {
      if (other === e || other.hp <= 0) return;
      const dx = e.x - other.x, dy = e.y - other.y;
      const u = safeUnit(dx, dy);
      if (!u.length || u.length >= desiredGap) return;
      const strength = (desiredGap - u.length) / desiredGap;
      x += u.x * strength * strength;
      y += u.y * strength * strength;
      count++;
    });
    return count ? { x: x / count, y: y / count } : { x: 0, y: 0 };
  }

  function steerEnemy(e, target, dt, options = {}) {
    const speed = enemySpeed(e);
    const desired = safeUnit(target.x - e.x, target.y - e.y);
    const separation = separationForce(e);
    let center = { x: 0, y: 0 };

    if (options.segmentStart && options.segmentEnd) {
      const cp = closestPointOnSegment(e, options.segmentStart, options.segmentEnd);
      const back = safeUnit(cp.x - e.x, cp.y - e.y);
      const drift = back.length;
      const centerScale = drift > SWARM.maxPathDrift ? 1.75 : drift / Math.max(1, SWARM.maxPathDrift);
      center = { x: back.x * centerScale, y: back.y * centerScale };
      options.progress = cp.t;
    }

    const desiredVx = desired.x * speed;
    const desiredVy = desired.y * speed;
    let ax = (desiredVx - (e.vx || 0)) * SWARM.response;
    let ay = (desiredVy - (e.vy || 0)) * SWARM.response;
    ax += separation.x * SWARM.separationWeight * speed;
    ay += separation.y * SWARM.separationWeight * speed;
    ax += center.x * SWARM.pathWeight * speed;
    ay += center.y * SWARM.pathWeight * speed;

    const accel = safeUnit(ax, ay);
    if (accel.length > SWARM.maxAcceleration) {
      ax = accel.x * SWARM.maxAcceleration;
      ay = accel.y * SWARM.maxAcceleration;
    }

    e.vx = (e.vx || 0) + ax * dt;
    e.vy = (e.vy || 0) + ay * dt;
    const velocity = safeUnit(e.vx, e.vy);
    if (velocity.length > speed) {
      e.vx = velocity.x * speed;
      e.vy = velocity.y * speed;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (Math.hypot(e.vx, e.vy) > 1) e.heading = Math.atan2(e.vy, e.vx);
    return options.progress ?? 0;
  }

  function movePath(e, dt) {
    const path = S.paths[e.lane];
    const tar = path?.[e.seg];
    if (!tar) {
      const castle = S.castles.find(c => c.id === e.castle && c.life > 0 && !c.collapsed);
      if (castle) {
        moveToCastle(e, castle, dt);
        return;
      }
      const fallback = nearestCastleForEnemy(e);
      if (fallback) {
        rerouteEnemyToCastlePath(e, fallback.id);
        const newPath = S.paths[e.lane];
        const nextTar = newPath?.[e.seg];
        if (nextTar) {
          const formed2 = pointOnPathWithFormation(e, newPath, e.seg) || { x: nextTar.x, y: nextTar.y, prev: newPath[Math.max(0, e.seg - 1)] || nextTar };
          const prev2 = formed2.prev;
          const progress2 = steerEnemy(e, formed2, dt, { segmentStart: prev2, segmentEnd: nextTar, progress: 0 });
          if (dist(e, formed2) < Math.max(8, enemySpeed(e) * dt * 1.5) || progress2 > .985) e.seg++;
        }
      }
      return;
    }
    const formed = pointOnPathWithFormation(e, path, e.seg) || { x: tar.x, y: tar.y, prev: path[Math.max(0, e.seg - 1)] || tar };
    const prev = formed.prev;
    const progress = steerEnemy(e, formed, dt, { segmentStart: prev, segmentEnd: tar, progress: 0 });
    if (dist(e, formed) < Math.max(8, enemySpeed(e) * dt * 1.5) || progress > .985) e.seg++;
  }

  function moveAssault(e, dt) {
    if (e.target) {
      const targetedTower = S.towers.find(x => x.id === e.target);
      if (targetedTower) {
        moveToTower(e, dt);
        return;
      }
      e.target = null;
    }

    const nearbyTower = nearestNearbyTowerForEnemy(e);
    if (nearbyTower) {
      e.target = nearbyTower.id;
      moveToTower(e, dt);
      return;
    }

    movePath(e, dt);
  }

  function nearestNearbyTowerForEnemy(e) {
    let best = null, bd = Infinity;
    const detection = e.kind === 'ram' ? 165 : (e.size === 'large' ? 150 : (e.size === 'special' ? 135 : 110));
    S.towers.forEach(t => {
      const d = dist(e, t);
      if (d <= detection && d < bd) { bd = d; best = t; }
    });
    return best;
  }

  function nearestCastleForEnemy(e) {
    let best = null, bd = Infinity;
    S.castles.forEach(c => {
      if (c.collapsed || c.life <= 0) return;
      const d = dist(e, c);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }

  function pathVariantsForCastle(castleId) {
    return castleId === 'A' ? ['A1', 'A2'] : ['B1', 'B2'];
  }

  function rerouteEnemyToCastlePath(e, castleId) {
    const lanes = pathVariantsForCastle(castleId);
    let best = null;
    lanes.forEach(lane => {
      const path = S.paths[lane];
      if (!path || path.length < 2) return;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const cp = closestPointOnSegment(e, a, b);
        const d = Math.hypot(e.x - cp.x, e.y - cp.y);
        if (!best || d < best.d) {
          best = { lane, seg: i, x: cp.x, y: cp.y, ang: Math.atan2(b.y - a.y, b.x - a.x), d };
        }
      }
    });
    if (!best) return false;
    e.castle = castleId;
    e.lane = best.lane;
    e.seg = best.seg;
    e.x = best.x;
    e.y = best.y;
    const speed = Math.max(8, enemySpeed(e) * .35);
    e.vx = Math.cos(best.ang) * speed;
    e.vy = Math.sin(best.ang) * speed;
    e.heading = best.ang;
    e.target = null;
    return true;
  }

  function moveToTower(e, dt) {
    let t = S.towers.find(x => x.id === e.target);
    if (!t) { t = nearestTowerForEnemy(e); e.target = t?.id || null; }
    if (!t) { e.target = null; movePath(e, dt); return; }
    if (dist(e, t) > e.r + 16) {
      steerEnemy(e, t, dt);
    } else {
      e.attacking = true;
      e.vx *= Math.max(0, 1 - dt * 8);
      e.vy *= Math.max(0, 1 - dt * 8);
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = .82;
        t.hp--;
        burst(t.x, t.y, '#ff6476', 9);
        if (t.hp <= 0) destroyTower(t);
      }
    }
  }

  function moveToCastle(e, castle, dt) {
    if (!castle || castle.collapsed || castle.life <= 0) {
      const fallback = nearestCastleForEnemy(e);
      if (fallback) rerouteEnemyToCastlePath(e, fallback.id);
      return;
    }
    const targetPoint = { x: castle.x, y: castle.y - 10 };
    if (dist(e, targetPoint) > e.r + 28) {
      steerEnemy(e, targetPoint, dt);
    } else {
      e.attacking = true;
      e.vx *= Math.max(0, 1 - dt * 8);
      e.vy *= Math.max(0, 1 - dt * 8);
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = e.size === 'large' ? .92 : .82;
        const damage = e.size === 'large' ? 4 : 2;
        damageCastleByEnemy(castle, e, damage);
      }
    }
  }

  function destroyTower(t) {
    const s = S.slots.find(x => x.id === t.slot);
    if (s) s.occupied = null;
    S.towers = S.towers.filter(x => x.id !== t.id);
    S.towersLost++;
    if (S.selectedTower === t.id) S.selectedTower = null;
    burst(t.x, t.y, '#ff6476', 26);
  }

  function leak(e) {
    const c = S.castles.find(x => x.id === e.castle);
    if (c) {
      const before = c.life;
      c.life = Math.max(0, c.life - (e.size === 'large' ? 4 : 2));
      if (before > 0 && c.life === 0) {
        c.collapseTime = 0;
        c.collapsed = false;
        burst(c.x, c.y - 18, c.id === 'A' ? '#7dd3fc' : '#c084fc', 40);
        burst(c.x + 16, c.y - 8, '#ff7a59', 24);
      }
    }
    e.hp = -999;
    S.leaks++;
    addGrade(-.10);
    burst(e.x, e.y, '#ff6476', 16);
    hud();
  }

  function move(o, t, amount) {
    const dx = t.x - o.x, dy = t.y - o.y;
    const l = Math.hypot(dx, dy) || 1;
    o.x += dx / l * amount;
    o.y += dy / l * amount;
  }

  function pickTowerTargets(t) {
    const scored = [];
    S.enemies.forEach(e => {
      if (e.hp <= 0) return;
      const d = dist(t, e);
      if (d <= t.range) {
        const score = d + ((t.path === 'C' || e.castle === t.path) ? 0 : 35) + (e.role === 'tower' ? -40 : 0) - (e.hp <= t.dmg ? 12 : 0);
        scored.push({ e, score });
      }
    });
    scored.sort((a, b) => a.score - b.score);
    const picked = [];
    const seen = new Set();
    scored.forEach(item => {
      if (picked.length >= (t.targets || 1) || seen.has(item.e.id)) return;
      picked.push(item.e);
      seen.add(item.e.id);
    });
    return picked;
  }

  function towers(dt) {
    S.towers.forEach(t => {
      t.cool -= dt;
      t.animTimer = Math.max(0, (t.animTimer || 0) - dt);
      if (t.cool > 0) return;
      const targets = pickTowerTargets(t);
      if (targets.length) {
        t.cool = t.rate;
        t.animTimer = .48;
        t.animDuration = .48;
        targets.forEach((target, idx) => launchProjectile(t, target, idx, targets.length));
      }
    });
  }

  function launchProjectile(t, target, shotIndex = 0, shotCount = 1) {
    const stage = t.weapon || weaponStage(t.lvl);
    const spread = shotCount > 1 ? (shotIndex - (shotCount - 1) / 2) : 0;
    const startX = t.x + spread * 6, startY = t.y - 12 - Math.abs(spread) * 1.2;
    const distance = Math.max(1, Math.hypot(target.x - startX, target.y - startY));
    const duration = stage === 'ray' ? clamp(distance / (t.bulletSpeed || 1100), .05, .17)
      : stage === 'ice' ? clamp(distance / (t.bulletSpeed || 560), .12, .28)
      : clamp(distance / (t.bulletSpeed || 440), stage === 'arrow' ? .10 : .16, stage === 'cannon' ? .72 : .48);
    const prediction = stage === 'cannon' ? duration * .78 : (stage === 'ray' ? duration * .16 : duration * .35);
    const aimX = target.x + (target.vx || 0) * prediction;
    const aimY = target.y + (target.vy || 0) * prediction + spread * 6;
    const arcHeight = stage === 'cannon' ? clamp(22 + distance * .16, 28, 58)
      : stage === 'ice' ? clamp(12 + distance * .05, 12, 22)
      : stage === 'ray' ? clamp(3 + distance * .01, 4, 10)
      : stage === 'missile' ? clamp(17 + distance * .08, 20, 42)
      : clamp(8 + distance * .035, 9, 19);

    S.bullets.push({
      x: startX, y: startY, groundX: startX, groundY: startY, previousX: startX, previousY: startY,
      startX, startY, aimX, aimY, target: target.id,
      elapsed: 0, duration, progress: 0, z: 0, arcHeight,
      spd: t.bulletSpeed || 440, dmg: t.dmg, r: t.bulletRadius || 4,
      color: t.bulletColor || '#77d9ff', splash: t.splash || 0,
      slowTime: t.slowTime || 0, kind: t.kind || 'arrow', stage,
      guided: !!t.guided || stage === 'missile', softTrack: stage === 'arrow'
    });
  }


  function castleDefense(dt) {
    S.castles.forEach(c => {
      if (c.life <= 0 || c.collapsed) return;
      c.atk = (c.atk || 0) - dt;
      if (c.atk > 0) return;
      const targets = S.enemies
        .filter(e => e.hp > 0 && e.castle === c.id && dist(e, c) <= (c.range || 220))
        .sort((a, b) => dist(a, c) - dist(b, c))
        .slice(0, c.arrowCount || 1);
      if (!targets.length) return;
      targets.forEach((target, idx) => launchCastleProjectile(c, target, idx, targets.length));
      c.atk = c.rate || 0.9;
    });
  }

  function launchCastleProjectile(c, target, shotIndex = 0, shotCount = 1) {
    const spreadBase = shotCount > 1 ? shotIndex - (shotCount - 1) / 2 : 0;
    const spread = spreadBase * 10;
    const startX = c.x + spread * 0.55;
    const startY = c.y - 66 - Math.abs(spread) * 0.2;
    const distance = Math.max(1, Math.hypot(target.x - startX, target.y - startY));
    const duration = clamp(distance / 520, 0.14, 0.34);
    const prediction = duration * 0.28;
    const aimX = target.x + (target.vx || 0) * prediction;
    const aimY = target.y + (target.vy || 0) * prediction + spread * 0.15;
    const accent = c.id === 'A' ? '#86dcff' : '#d6a8ff';
    S.bullets.push({
      x: startX, y: startY, groundX: startX, groundY: startY, previousX: startX, previousY: startY,
      startX, startY, aimX, aimY, target: target.id,
      elapsed: 0, duration, progress: 0, z: 0, arcHeight: clamp(14 + distance * .05, 12, 26),
      spd: 520, dmg: c.dmg || 18, r: 3,
      color: accent, splash: 0, slowTime: 0, kind: 'castle', stage: 'arrow',
      guided: false, softTrack: true
    });
  }

  function launchCatapultBoulder(e, targetInfo) {
    const startX = e.x + Math.cos(e.heading || 0) * 18;
    const startY = e.y - e.r * 1.4;
    const aimX = targetInfo.target.x;
    const aimY = targetInfo.type === 'tower' ? targetInfo.target.y - 12 : targetInfo.target.y - 18;
    const distance = Math.max(1, Math.hypot(aimX - startX, aimY - startY));
    const duration = clamp(distance / 300, 0.48, 0.84);
    S.bullets.push({
      x: startX, y: startY, groundX: startX, groundY: startY, previousX: startX, previousY: startY,
      startX, startY, aimX, aimY, target: targetInfo.target.id,
      elapsed: 0, duration, progress: 0, z: 0, arcHeight: clamp(44 + distance * .09, 42, 96),
      spd: 300, dmg: targetInfo.type === 'tower' ? 2 : 7, r: 8,
      color: '#d6b37a', splash: targetInfo.type === 'tower' ? 24 : 30, slowTime: 0,
      kind: 'siege', stage: 'boulder', sourceKind: 'catapult', targetType: targetInfo.type,
      guided: false, softTrack: false
    });
  }

  function projectileImpact(b) {
    if (b.sourceKind === 'catapult') {
      if (b.targetType === 'tower') {
        const tower = S.towers.find(t => t.id === b.target) || nearestTower({ x: b.groundX, y: b.groundY });
        if (tower) {
          tower.hp = Math.max(0, tower.hp - (b.dmg || 2));
          burst(tower.x, tower.y, '#ffb25d', 16);
          if (tower.hp <= 0) destroyTower(tower);
        }
      } else {
        const castle = S.castles.find(c => c.id === b.target && c.life > 0 && !c.collapsed) || nearestCastleForEnemy({ x: b.groundX, y: b.groundY });
        if (castle) damageCastleByEnemy(castle, { size: 'large', castlePenalty: 0.05, target: castle.id }, b.dmg || 7);
      }
      burst(b.groundX, b.groundY, '#d6b37a', 18);
      return;
    }

    const direct = S.enemies.find(x => x.id === b.target && x.hp > 0);
    const center = { x: b.groundX, y: b.groundY };
    let primary = direct;
    if (!primary || dist(primary, center) > primary.r + b.r + Math.max(8, b.splash * .25)) {
      primary = S.enemies.filter(x => x.hp > 0).sort((a, c) => dist(a, center) - dist(c, center))[0] || null;
    }

    if (primary && dist(primary, center) <= primary.r + b.r + Math.max(12, b.splash * .30)) {
      if (primary.kind === 'catapult' || primary.kind === 'ram') {
        primary.hp -= 1;
      } else {
        const factor = b.kind === 'castle' ? 1 : (primary.towerDamageFactor || 1);
        primary.hp -= Math.max(1, Math.round(b.dmg * factor));
      }
      if (b.slowTime) primary.slow = Math.max(primary.slow || 0, b.slowTime);
    }

    if (b.splash) {
      S.enemies.forEach(other => {
        if (other.hp <= 0 || (primary && other.id === primary.id)) return;
        const d = dist(other, center);
        if (d <= b.splash) {
          if (other.kind === 'catapult' || other.kind === 'ram') {
            other.hp -= 1;
          } else {
            const falloff = clamp(1 - d / Math.max(1, b.splash), .25, 1);
            const factor = b.kind === 'castle' ? 1 : (other.towerDamageFactor || 1);
            other.hp -= Math.max(4, Math.round(b.dmg * .45 * falloff * factor));
          }
          if (b.slowTime) other.slow = Math.max(other.slow || 0, b.slowTime * .70);
        }
      });
    }
    burst(center.x, center.y, b.color, b.splash ? 12 : 6);
  }

  function bullets(dt) {
    S.bullets.forEach(b => {
      const target = S.enemies.find(x => x.id === b.target && x.hp > 0);
      if (target && (b.guided || (b.softTrack && b.progress < .72))) {
        const tracking = b.guided ? clamp(dt * 8.5, 0, 1) : clamp(dt * 3.6, 0, 1);
        b.aimX += (target.x - b.aimX) * tracking;
        b.aimY += (target.y - b.aimY) * tracking;
      }

      b.elapsed += dt;
      b.progress = clamp(b.elapsed / Math.max(.001, b.duration), 0, 1);
      const eased = b.stage === 'missile' ? (1 - Math.pow(1 - b.progress, 1.35)) : b.progress;
      b.previousX = b.groundX;
      b.previousY = b.groundY;
      b.groundX = b.startX + (b.aimX - b.startX) * eased;
      b.groundY = b.startY + (b.aimY - b.startY) * eased;
      b.z = 4 * b.arcHeight * b.progress * (1 - b.progress);
      b.x = b.groundX;
      b.y = b.groundY - b.z;

      if (b.progress >= 1) {
        projectileImpact(b);
        b.dead = true;
      }
    });
    S.bullets = S.bullets.filter(b => !b.dead);
  }

  function clean() {
    const alive = [];
    S.enemies.forEach(e => {
      if (e.hp <= 0) {
        if (e.hp > -900) {
          if (e.size === 'small') { S.smallKilled++; addGrade(.05); }
          if (e.size === 'large') { S.largeKilled++; addGrade(.10); }
          if (!isSiegeEnemy(e)) {
            S.corpses.push({
              x: e.x, y: e.y, r: e.r, size: e.size, kind: e.kind,
              heading: e.heading || 0, age: 0, duration: .82
            });
          } else {
            addSiegeWreck(e);
          }
          burst(e.x, e.y, e.color, isSiegeEnemy(e) ? 24 : 12);
          hud();
        }
      } else {
        alive.push(e);
      }
    });
    S.enemies = alive;
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 100;
      S.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 3, life: .35 + Math.random() * .45, color });
    }
  }

  function parts(dt) {
    S.parts.forEach(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.r *= .98;
    });
    S.parts = S.parts.filter(p => p.life > 0 && p.r > .4);
  }

  function updateCorpses(dt) {
    S.corpses.forEach(c => { c.age += dt; });
    S.corpses = S.corpses.filter(c => c.age < c.duration);
  }

  function addSiegeWreck(e) {
    S.wrecks.push({ x: e.x, y: e.y, r: e.r, kind: e.kind, age: 0, duration: 18, heading: e.heading || 0 });
  }

  function updateWrecks(dt) {
    S.wrecks.forEach(w => { w.age += dt; });
    S.wrecks = S.wrecks.filter(w => w.age < w.duration);
  }

  function drawWrecks() {
    S.wrecks.forEach(w => {
      const fade = clamp(1 - Math.max(0, w.age - 10) / 8, 0, 0.92);
      const img = w.kind === 'catapult' ? siegeSheets.catapultMove : siegeSheets.ramMove1;
      if (!img || !img.complete || !img.naturalWidth) return;
      const drawH = (w.kind === 'catapult' ? w.r * 2.25 : w.r * 2.35);
      const drawW = drawH * (img.naturalWidth / img.naturalHeight);
      ctx.save();
      ctx.translate(w.x, w.y + 6);
      ctx.rotate((w.kind === 'catapult' ? -0.22 : 0.18) + (w.heading || 0) * 0.05);
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.beginPath();
      ctx.ellipse(0, w.r + 8, drawW * .18, Math.max(6, w.r * .22), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, -drawW / 2, w.r + 8 - drawH, drawW, drawH);
      ctx.fillStyle = 'rgba(20,20,20,.45)';
      ctx.fillRect(-drawW * .18, -drawH * .15, drawW * .36, drawH * .18);
      ctx.strokeStyle = 'rgba(255,120,80,.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-drawW * .08, -drawH * .18); ctx.lineTo(0, -drawH * .31); ctx.lineTo(drawW * .08, -drawH * .16);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawCorpses() {
    const sheet = orcSheets.death;
    const spec = ORC_ANIMS.death;
    if (!sheet || !sheet.complete || !sheet.naturalWidth) return;
    S.corpses.forEach(c => {
      const progress = clamp(c.age / Math.max(.001, c.duration), 0, .999);
      const frame = Math.min(spec.frames - 1, Math.floor(progress * spec.frames));
      const scaleClass = c.size === 'large' ? 1.17 : (c.size === 'special' ? 1.08 : 1);
      const drawH = c.r * 4.72 * scaleClass;
      const drawW = drawH * (ORC_FRAME.width / ORC_FRAME.height);
      const baseY = c.r + 10;
      const mirror = Math.cos(c.heading || 0) > .10 ? -1 : 1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.globalAlpha = clamp(1 - Math.max(0, progress - .72) / .28, 0, 1) * (c.kind === 'ghost' ? .72 : 1);
      ctx.scale(mirror, 1);
      const sourceY = (ORC_PALETTE_ROW[c.kind] ?? 0) * ORC_FRAME.height;
      ctx.drawImage(sheet, frame * ORC_FRAME.width, sourceY, ORC_FRAME.width, ORC_FRAME.height,
        -drawW / 2, baseY - drawH, drawW, drawH);
      ctx.restore();
    });
  }

  function draw() {
    const r = el.canvas.getBoundingClientRect();
    const w = r.width, h = r.height;
    ctx.clearRect(0, 0, w, h);
    drawGround(w, h);
    drawRiver(w, h);
    drawDecor(w, h);
    drawPaths();
    drawSlots();
    drawCastles();
    drawTowers();
    drawWrecks();
    drawCorpses();
    drawEnemies();
    drawBullets();
    drawParts();
    drawOverlay(w, h);
  }

  function drawGround(w, h) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f3420');
    sky.addColorStop(.52, '#0a2416');
    sky.addColorStop(1, '#041008');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Luces ambientales como el tablero de Snakes/Sladers.
    const glowA = ctx.createRadialGradient(w * .12, h * .10, 10, w * .12, h * .10, Math.max(w, h) * .55);
    glowA.addColorStop(0, 'rgba(247,201,72,.18)');
    glowA.addColorStop(1, 'rgba(247,201,72,0)');
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, w, h);
    const glowB = ctx.createRadialGradient(w * .84, h * .16, 10, w * .84, h * .16, Math.max(w, h) * .50);
    glowB.addColorStop(0, 'rgba(125,211,252,.13)');
    glowB.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, w, h);

    drawBoardFrame(w, h);
    drawTileFloor(w, h);
    drawBoardTitle(w, h);
  }

  function boardInner(w, h) {
    const pad = Math.max(30, Math.min(w, h) * .045);
    const rim = Math.max(28, Math.min(w, h) * .055);
    return { x: pad + rim, y: pad + rim, w: w - 2 * (pad + rim), h: h - 2 * (pad + rim), pad, rim };
  }

  function drawBoardFrame(w, h) {
    const pad = Math.max(18, Math.min(w, h) * .03);
    const depth = Math.max(12, Math.min(w, h) * .022);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.48)';
    roundFill(pad + 12, pad + depth + 16, w - pad * 2, h - pad * 2, 32);

    const wood = ctx.createLinearGradient(pad, pad, w - pad, h - pad);
    wood.addColorStop(0, '#8b551f');
    wood.addColorStop(.34, '#6b3f20');
    wood.addColorStop(1, '#321a08');
    ctx.fillStyle = wood;
    roundFill(pad, pad, w - pad * 2, h - pad * 2, 30);

    ctx.strokeStyle = 'rgba(255,232,151,.25)';
    ctx.lineWidth = 3;
    roundStroke(pad + 7, pad + 7, w - 2 * (pad + 7), h - 2 * (pad + 7), 24);

    const inner = boardInner(w, h);
    ctx.fillStyle = '#432409';
    roundFill(inner.x - 15, inner.y - 14, inner.w + 30, inner.h + 30, 20);
    ctx.restore();
  }

  function drawTileFloor(w, h) {
    const b = boardInner(w, h);
    const cols = 14, rows = 8;
    const cw = b.w / cols, ch = b.h / rows;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 16);
    ctx.clip();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = b.x + c * cw, y = b.y + r * ch;
        const warm = (r + c) % 2 === 0;
        const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
        g.addColorStop(0, warm ? '#f0c776' : '#74be62');
        g.addColorStop(1, warm ? '#d18c39' : '#d4ba61');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeStyle = 'rgba(69,36,7,.34)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cw, ch);
        if ((r * cols + c) % 5 === 0) {
          ctx.fillStyle = 'rgba(47,26,7,.17)';
          ctx.font = `${Math.max(10, Math.min(14, ch * .24))}px Inter, system-ui`;
          ctx.textAlign = 'left';
          ctx.fillText(String(r * cols + c + 1), x + 5, y + 14);
        }
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.055)';
    for (let i = 0; i < 24; i++) {
      const x = b.x + ((i * 137) % Math.max(1, b.w));
      const y = b.y + ((i * 91) % Math.max(1, b.h));
      ellipse(x, y, 24 + (i % 4) * 6, 8 + (i % 3) * 4);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBoardTitle(w, h) {
    ctx.save();
    const text = 'REINO DIFERENCIAL';
    ctx.font = '900 15px Inter, system-ui';
    const tw = ctx.measureText(text).width + 34;
    ctx.fillStyle = 'rgba(12,42,23,.82)';
    roundFill(w / 2 - tw / 2, 13, tw, 28, 14);
    ctx.strokeStyle = 'rgba(255,255,255,.20)';
    ctx.lineWidth = 1;
    roundStroke(w / 2 - tw / 2, 13, tw, 28, 14);
    ctx.fillStyle = '#ffe9a6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, 27);
    ctx.restore();
  }

  function drawRiver(w, h) {
    const pts = [
      { x: w * .515, y: -18 }, { x: w * .57, y: h * .12 }, { x: w * .60, y: h * .26 },
      { x: w * .565, y: h * .41 }, { x: w * .61, y: h * .57 }, { x: w * .59, y: h * .78 }, { x: w * .635, y: h + 18 }
    ];
    strokePolyline(pts, 64, 'rgba(16,62,93,.45)');
    strokePolyline(pts, 54, '#35789c');
    strokePolyline(pts, 42, '#72d7ff');
    ctx.save();
    ctx.globalAlpha = .42;
    ctx.setLineDash([18, 20]);
    strokePolyline(pts, 5, '#e9fdff');
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.restore();
    drawBridge(w * .585, h * .34, 126, 24);
    drawBridge(w * .605, h * .66, 104, 22);
  }

  function drawDecor(w, h) {
    const b = boardInner(w, h);
    // Decoración concentrada en bordes para que el camino se lea como tablero.
    for (let i = 0; i < 18; i++) {
      const side = i % 4;
      const x = side === 0 ? b.x - 22 : side === 1 ? b.x + b.w + 24 : b.x + ((i * 149) % Math.max(1, b.w));
      const y = side === 2 ? b.y - 18 : side === 3 ? b.y + b.h + 20 : b.y + ((i * 101) % Math.max(1, b.h));
      drawTree(x, y, 12 + (i % 5));
    }
    for (let i = 0; i < 20; i++) drawBush(b.x + ((i * 173) % Math.max(1, b.w)), b.y + ((i * 67) % Math.max(1, b.h)), 10 + i % 7);
    for (let i = 0; i < 18; i++) drawStone(b.x + ((i * 113 + 27) % Math.max(1, b.w)), b.y + ((i * 151) % Math.max(1, b.h)), 5 + (i % 4));
  }

  function drawPaths() {
    Object.entries(S.paths).forEach(([key, path]) => {
      const isUpper = key.startsWith('A');
      const palette = isUpper
        ? { shadow: 'rgba(0,0,0,.27)', edge: '#6e4217', tileA: '#f2cf78', tileB: '#d18d3c', dash: 'rgba(69,36,7,.48)' }
        : { shadow: 'rgba(0,0,0,.25)', edge: '#324b29', tileA: '#78c66a', tileB: '#d2bb63', dash: 'rgba(19,72,39,.52)' };
      strokePolyline(path, 70, palette.shadow);
      strokePolyline(path, 58, palette.edge);
      drawPathTiles(path, palette.tileA, palette.tileB, palette.dash);
      ctx.setLineDash([9, 14]);
      strokePolyline(path, 3.5, palette.dash);
      ctx.setLineDash([]);
      drawPathArrows(path, isUpper ? '#5b310a' : '#0f3d21');
    });
    drawRoundabouts();
  }

  function drawPathTiles(path, a, b, dash) {
    const pts = samplePolyline(path, 30);
    pts.forEach((p, i) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      roundFill(-18, -10 + 5, 36, 20, 6);
      const g = ctx.createLinearGradient(-18, -10, 18, 10);
      g.addColorStop(0, i % 2 ? a : b);
      g.addColorStop(1, i % 2 ? b : a);
      ctx.fillStyle = g;
      roundFill(-18, -10, 36, 20, 6);
      ctx.strokeStyle = 'rgba(69,36,7,.45)';
      ctx.lineWidth = 1.2;
      roundStroke(-18, -10, 36, 20, 6);
      if (i % 4 === 0) {
        ctx.fillStyle = dash;
        ctx.font = '900 10px Inter, system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Σ', 0, 1);
      }
      ctx.restore();
    });
  }

  function drawPathArrows(path, color) {
    const pts = samplePolyline(path, 96);
    pts.forEach((p, i) => {
      if (i % 2) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.fillStyle = color;
      ctx.globalAlpha = .30;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  function samplePolyline(pts, step) {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const n = Math.max(1, Math.floor(len / step));
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n;
        out.push({ x: a.x + dx * t, y: a.y + dy * t, ang: Math.atan2(dy, dx) });
      }
    }
    return out;
  }

  function drawRoundabouts() {
    (S.roundabouts || []).forEach((r, idx) => {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.beginPath();
      ctx.ellipse(r.x, r.y + 18, r.r + 72, r.r * .64, 0, 0, Math.PI * 2);
      ctx.fill();

      const moat = ctx.createRadialGradient(r.x - 18, r.y - 20, 10, r.x, r.y, r.r + 72);
      moat.addColorStop(0, 'rgba(255,255,255,.18)');
      moat.addColorStop(.36, 'rgba(117,90,35,.24)');
      moat.addColorStop(1, 'rgba(30,18,7,.62)');
      ctx.fillStyle = moat;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + 65, 0, Math.PI * 2);
      ctx.fill();

      // Borde exterior ancho: indica que el camino de orcos debe rodear la rotonda.
      ctx.strokeStyle = 'rgba(255,232,151,.28)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + 55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([18, 14]);
      ctx.strokeStyle = 'rgba(69,36,7,.52)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + 43, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const outer = ctx.createRadialGradient(r.x - 16, r.y - 22, 8, r.x, r.y, r.r + 23);
      outer.addColorStop(0, '#fff4bd');
      outer.addColorStop(.26, '#f1c35a');
      outer.addColorStop(.68, '#9b6323');
      outer.addColorStop(1, '#4d2608');
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(69,36,7,.70)';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#2d6e39';
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r - 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.24)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Jardines alrededor de la torre fuerte.
      for (let k = 0; k < 18; k++) {
        const a = k * Math.PI * 2 / 18;
        const rr = r.r - 17 + (k % 2) * 5;
        drawBush(r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * .92, 7 + (k % 3));
      }

      // Pedestal central donde se ubica la torre guardiana.
      const ped = ctx.createRadialGradient(r.x - 12, r.y - 14, 4, r.x, r.y, r.r * .62);
      ped.addColorStop(0, '#fef3c7');
      ped.addColorStop(.45, '#d39a38');
      ped.addColorStop(1, '#67370e');
      ctx.fillStyle = ped;
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(32, r.r * .45), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.30)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#fff8dc';
      ctx.font = `900 ${Math.max(11, r.r * .15)}px Inter, system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(idx === 0 ? 'ROTONDA I' : 'ROTONDA II', r.x, r.y + r.r + 34);
      ctx.restore();
    });
  }

  function drawSlots() {
    S.slots.forEach(s => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = s.occupied ? .78 : 1;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath();
      ctx.ellipse(0, s.special ? 17 : 12, s.special ? 42 : 31, s.special ? 15 : 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const R = s.special ? 34 : 25;
      const sides = s.special ? 8 : 6;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / sides;
        const x = Math.cos(a) * R, y = Math.sin(a) * R * .82;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(-8, -8, 3, 0, 0, R);
      g.addColorStop(0, s.occupied ? '#fffbe8' : (s.special ? '#fff0a8' : '#ecfeff'));
      g.addColorStop(.45, s.occupied ? '#b08d3f' : (s.special ? '#f7c948' : '#7dd3fc'));
      g.addColorStop(1, s.occupied ? '#735628' : (s.special ? '#a15c12' : '#226b8e'));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = s.occupied ? 'rgba(255,255,255,.24)' : (s.special ? '#ffe08a' : '#baf3ff');
      ctx.lineWidth = s.special ? 4 : 3;
      ctx.stroke();

      if (!s.occupied) {
        const current = TOWER_TYPES[S.towerKind] || TOWER_TYPES.arrow;
        const zone = TOWER_TYPES[s.zone] || current;
        ctx.fillStyle = '#fff8dc';
        ctx.font = s.special ? '900 24px Inter, system-ui' : '900 17px Inter, system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.special ? '★' : current.icon, 0, 0);
        if (!s.special) {
          ctx.fillStyle = 'rgba(255,248,220,.78)';
          ctx.font = '900 8px Inter, system-ui';
          ctx.fillText(zone.short, 0, 16);
        }
      }
      ctx.restore();
    });
  }


  function towerDamageFrame(t) {
    const p = (t.hp || 0) / Math.max(1, t.max || 1);
    if (p >= .92) return -1;
    if (p > .72) return 0;
    if (p > .50) return 1;
    if (p > .25) return 2;
    return 3;
  }

  function castleHealthFrame(c) {
    if (c.life <= 0) return 4;
    const p = c.life / 100;
    if (p > .75) return 0;
    if (p > .50) return 1;
    if (p > .25) return 2;
    return 3;
  }

  function drawCastleSprite(c) {
    const sheets = castleSheets[c.id];
    if (!sheets) return false;
    const drawW = 126;
    const drawH = 126;
    const baseY = 26;
    if (c.life <= 0 && sheets.collapse?.complete && sheets.collapse.naturalWidth) {
      const progress = Math.min(0.999, (c.collapseTime || 0) / CASTLE_COLLAPSE_DURATION);
      const frame = Math.min(CASTLE_COLLAPSE_FRAMES - 1, Math.floor(progress * CASTLE_COLLAPSE_FRAMES));
      ctx.drawImage(sheets.collapse,
        frame * CASTLE_FRAME.width, 0, CASTLE_FRAME.width, CASTLE_FRAME.height,
        -drawW / 2, baseY - drawH, drawW, drawH);
      return true;
    }
    if (sheets.health?.complete && sheets.health.naturalWidth) {
      const frame = castleHealthFrame(c);
      ctx.drawImage(sheets.health,
        frame * CASTLE_FRAME.width, 0, CASTLE_FRAME.width, CASTLE_FRAME.height,
        -drawW / 2, baseY - drawH, drawW, drawH);
      return true;
    }
    return false;
  }

  function drawCastles() {
    S.castles.forEach(c => {
      ctx.save();
      ctx.translate(c.x, c.y);
      const accent = c.id === 'A' ? '#7dd3fc' : '#c084fc';
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.beginPath();
      ctx.ellipse(0, 42, 78, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!drawCastleSprite(c)) {
        const main = c.id === 'A' ? '#95c9ff' : '#d6aef8';
        const dark = c.id === 'A' ? '#4f7eaf' : '#8b5ab7';
        const roof = c.id === 'A' ? '#245d8f' : '#6d3795';
        const base = ctx.createLinearGradient(-74, 18, 74, 48);
        base.addColorStop(0, '#9a672e'); base.addColorStop(1, '#4a260b');
        ctx.fillStyle = base;
        roundFill(-70, 18, 140, 30, 12);
        ctx.strokeStyle = 'rgba(255,232,151,.25)';
        ctx.lineWidth = 2;
        roundStroke(-70, 18, 140, 30, 12);
        ctx.fillStyle = dark; roundFill(-56, -22, 112, 64, 8);
        ctx.fillStyle = main; roundFill(-66, -34, 132, 62, 9);
        ctx.strokeStyle = 'rgba(0,0,0,.30)'; ctx.lineWidth = 2; roundStroke(-66, -34, 132, 62, 9);
        [-52, -18, 18, 52].forEach(x => {
          ctx.fillStyle = dark; roundFill(x - 9, -56, 18, 32, 5);
          ctx.fillStyle = main; roundFill(x - 12, -64, 24, 22, 5);
          for (let k = -1; k <= 1; k++) { ctx.fillStyle = roof; ctx.fillRect(x + k * 7 - 3, -74, 6, 11); }
        });
        ctx.fillStyle = '#1c2030'; roundFill(-13, 3, 26, 31, 10);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-4, 13, 3, 3);
        ctx.fillStyle = 'rgba(255,255,255,.65)'; [-37, 37].forEach(x => roundFill(x - 7, -12, 14, 14, 5));
        drawFlag(40, -74, c.id === 'A' ? '#52c7ff' : '#ff97ef');
      }

      if (c.life > 0 && c.life <= 50) {
        ctx.globalAlpha = c.life <= 25 ? .95 : .65;
        ctx.fillStyle = 'rgba(255,120,70,.75)';
        [[-32,-18,8,14], [24,-26,7,12], [6,2,10,16]].forEach(([x,y,w,h]) => {
          ctx.beginPath();
          ctx.moveTo(x, y + h);
          ctx.quadraticCurveTo(x + w * .5, y - h * .45, x + w, y + h);
          ctx.quadraticCurveTo(x + w * .45, y + h * .25, x, y + h);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }

      barRound(-46, 57, 92, 8, c.life / 100, accent);
      ctx.fillStyle = '#fff8dc';
      ctx.font = '900 13px Inter, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(c.life > 0 ? `${String(c.life)} vida` : '0 vida · ruinas', 0, 51);
      ctx.restore();
    });
  }

  function drawTowers() {
    S.towers.forEach(t => {
      ctx.save();
      ctx.translate(t.x, t.y);
      const selected = S.selectedTower === t.id;
      if (selected) {
        ctx.strokeStyle = 'rgba(255,255,255,.88)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, t.special ? 42 : 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,224,138,.30)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, t.range, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath();
      ctx.ellipse(0, t.special ? 22 : 16, t.special ? 37 : 27, t.special ? 14 : 10, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!drawTowerSprite(t)) {
        drawTypedTower(t);
      }
      barRound(-24, t.special ? 38 : 30, 48, 6, t.hp / t.max, '#39d98a');
      ctx.restore();
    });
  }

  function drawTowerSprite(t) {
    const kind = towerSpriteKind(t);
    const sheets = towerSheets[kind];
    if (!sheets) return false;
    const showAttack = (t.animTimer || 0) > 0 && sheets.attack?.complete && sheets.attack.naturalWidth;
    const drawH = (t.special ? 96 : 78) + (t.lvl - 1) * (t.special ? 14 : 11);
    const drawW = drawH;
    const baseY = t.special ? 26 : 20;
    let painted = false;
    if (showAttack) {
      const total = t.animDuration || .48;
      const progress = clamp(1 - (t.animTimer || 0) / Math.max(.001, total), 0, .999);
      const frame = Math.min(TOWER_ATTACK_FRAME.frames - 1, Math.floor(progress * TOWER_ATTACK_FRAME.frames));
      ctx.drawImage(sheets.attack,
        frame * TOWER_ATTACK_FRAME.width, 0, TOWER_ATTACK_FRAME.width, TOWER_ATTACK_FRAME.height,
        -drawW / 2, baseY - drawH, drawW, drawH);
      painted = true;
    } else if (sheets.levels?.complete && sheets.levels.naturalWidth) {
      const frame = Math.min(2, Math.max(0, (t.lvl || 1) - 1));
      ctx.drawImage(sheets.levels,
        frame * TOWER_LEVEL_FRAME.width, 0, TOWER_LEVEL_FRAME.width, TOWER_LEVEL_FRAME.height,
        -drawW / 2, baseY - drawH, drawW, drawH);
      painted = true;
    }
    const burnFrame = towerDamageFrame(t);
    if (painted && burnFrame >= 0 && sheets.burn?.complete && sheets.burn.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = burnFrame >= 2 ? .96 : .82;
      ctx.drawImage(sheets.burn,
        burnFrame * TOWER_DAMAGE_FRAME.width, 0, TOWER_DAMAGE_FRAME.width, TOWER_DAMAGE_FRAME.height,
        -drawW / 2, baseY - drawH, drawW, drawH);
      ctx.restore();
    }
    return painted;
  }

  function drawTypedTower(t) {
    const tt = TOWER_TYPES[t.kind] || TOWER_TYPES.arrow;
    const stage = t.weapon || weaponStage(t.lvl);
    const top = t.lvl === 1 ? tt.color : (t.lvl === 2 ? lighten(tt.color, .18) : '#fff0c2');
    const side = tt.dark;
    ctx.fillStyle = side;
    roundFill(-18, -12, 36, 38, 7);
    ctx.fillStyle = top;
    roundFill(-25, -26, 50, 31, 8);
    ctx.strokeStyle = 'rgba(0,0,0,.36)';
    ctx.lineWidth = 2;
    roundStroke(-25, -26, 50, 31, 8);

    if (stage === 'arrow') {
      ctx.fillStyle = t.lvl === 1 ? '#ecfeff' : '#fff7c2';
      ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(20, -22); ctx.lineTo(-20, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e3a5f'; roundFill(-4, -44, 8, 34, 4);
      ctx.strokeStyle = '#ecfeff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-17, -34); ctx.lineTo(17, -34); ctx.stroke();
    } else if (stage === 'cannon') {
      ctx.fillStyle = '#4b2b12';
      roundFill(-24, -11, 48, 26, 8);
      ctx.fillStyle = '#1f2937';
      roundFill(-6, -42, 12, 38, 6);
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(0, -43, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd56d'; ctx.beginPath(); ctx.arc(0, -43, 4, 0, Math.PI * 2); ctx.fill();
    } else if (stage === 'ice') {
      ctx.fillStyle = '#1e3a5f';
      roundFill(-18, -12, 36, 38, 7);
      ctx.fillStyle = '#93e8ff';
      roundFill(-23, -24, 46, 20, 7);
      ctx.fillStyle = '#dffaff';
      ctx.beginPath(); ctx.moveTo(0,-56); ctx.lineTo(12,-26); ctx.lineTo(0,-8); ctx.lineTo(-12,-26); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.stroke();
    } else if (stage === 'ray') {
      ctx.fillStyle = '#1f2937';
      roundFill(-18, -12, 36, 38, 7);
      ctx.fillStyle = '#312e81';
      roundFill(-22, -28, 44, 22, 7);
      ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0,-58); ctx.lineTo(0,-18); ctx.stroke();
      ctx.fillStyle = '#e0e7ff'; ctx.beginPath(); ctx.arc(0,-60,6,0,Math.PI*2); ctx.fill();
    } else {
      ctx.fillStyle = '#2d3748';
      roundFill(-12, -44, 24, 40, 6);
      ctx.fillStyle = '#111827';
      roundFill(-18, -12, 36, 16, 6);
      const mg = ctx.createLinearGradient(-18, -44, 18, -10);
      mg.addColorStop(0, '#fff7c2'); mg.addColorStop(.55, '#ff8f67'); mg.addColorStop(1, '#d94645');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(0, -58); ctx.lineTo(11, -34); ctx.lineTo(6, -8); ctx.lineTo(-6, -8); ctx.lineTo(-11, -34); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath(); ctx.moveTo(-9,-25); ctx.lineTo(-22,-16); ctx.lineTo(-8,-12); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(9,-25); ctx.lineTo(22,-16); ctx.lineTo(8,-12); ctx.closePath(); ctx.fill();
    }

    // Escalera visible, inspirada en Snakes/Sladers.
    ctx.strokeStyle = 'rgba(60,32,10,.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(-12, 21); ctx.moveTo(12, -12); ctx.lineTo(12, 21); ctx.stroke();
    for (let y = -7; y <= 17; y += 8) { ctx.beginPath(); ctx.moveTo(-13, y); ctx.lineTo(13, y); ctx.stroke(); }
    ctx.fillStyle = '#fff8dc';
    ctx.font = '900 15px Inter, system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tt.icon, 0, 0);
    ctx.font = '900 8px Inter, system-ui';
    ctx.fillText(`N${t.lvl}`, 0, 15);
  }

  function lighten(hex, amount) {
    const raw = hex.replace('#', '');
    if (raw.length !== 6) return hex;
    const n = parseInt(raw, 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r + (255 - r) * amount); g = Math.round(g + (255 - g) * amount); b = Math.round(b + (255 - b) * amount);
    return `rgb(${r},${g},${b})`;
  }

  function drawEnemies() {
    S.enemies.forEach(e => {
      ctx.save();
      const bob = Math.sin(e.stride || 0) * Math.min(2.1, e.r * .09);
      ctx.translate(e.x, e.y);
      ctx.translate(0, -bob);

      const painted = isSiegeEnemy(e) ? drawSiegeSprite(e) : drawOrcSprite(e);
      if (!painted) {
        // Respaldo defensivo: el juego sigue funcionando si el recurso no carga.
        ctx.fillStyle = 'rgba(0,0,0,.30)';
        ctx.beginPath();
        ctx.ellipse(0, e.r + 13, e.r + 8, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        if (e.kind === 'ghost') ctx.globalAlpha = .80;
        drawMonsterToken(e);
      }

      ctx.filter = 'none';
      ctx.globalAlpha = 1;
      if ((e.slow || 0) > 0) {
        ctx.strokeStyle = 'rgba(167,243,255,.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, e.r + 7, e.r * 1.55, Math.max(7, e.r * .48), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      barRound(-e.r - 7, e.r + 13, (e.r + 7) * 2, 5, e.hp / e.max, e.size === 'large' ? '#f7c948' : '#39d98a');
      ctx.restore();
    });
  }

  function drawOrcDangerBadge(e) {
    const cx = e.r * .84;
    const cy = -e.r * 1.52;
    const rr = Math.max(10, e.r * .44);
    ctx.save();
    ctx.fillStyle = '#ef3340';
    ctx.strokeStyle = '#fff5f5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.8, rr * .34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rr * .42, cy - rr * .42);
    ctx.lineTo(cx + rr * .42, cy + rr * .42);
    ctx.moveTo(cx + rr * .42, cy - rr * .42);
    ctx.lineTo(cx - rr * .42, cy + rr * .42);
    ctx.stroke();
    ctx.restore();
  }

  function drawSiegeSprite(e) {
    const isCatapult = e.kind === 'catapult';
    let img = null;
    if (isCatapult) img = e.attacking ? siegeSheets.catapultFire : siegeSheets.catapultMove;
    else img = (((Math.floor((e.animClock || 0) * 5) % 2) === 0) ? siegeSheets.ramMove1 : siegeSheets.ramMove2);
    if (!img || !img.complete || !img.naturalWidth) return false;

    const drawH = isCatapult ? e.r * 2.45 : e.r * 2.55;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    const baseY = e.r + (isCatapult ? 12 : 10);
    const mirror = Math.cos(e.heading || 0) > .10 ? -1 : 1;
    const bob = isCatapult ? Math.sin((e.animClock || 0) * 4.2) * 1.2 : Math.sin((e.animClock || 0) * 8.5) * (e.attacking ? 1.5 : 2.2);
    const recoil = isCatapult ? -18 * Math.max(0, e.recoil || 0) : 0;
    const ramPunch = !isCatapult ? 16 * Math.max(0, e.ramPunch || 0) : 0;
    if (e.recoil) e.recoil = Math.max(0, e.recoil - 0.08);
    if (e.ramPunch) e.ramPunch = Math.max(0, e.ramPunch - 0.12);

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath();
    ctx.ellipse(0, e.r + 9, drawW * .21, Math.max(6, e.r * .24), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(mirror, 1);
    ctx.translate(ramPunch + recoil, bob);
    if (!isCatapult && e.attacking) ctx.rotate(-0.035 + Math.sin((e.animClock || 0) * 16) * 0.02);
    ctx.drawImage(img, -drawW / 2, baseY - drawH, drawW, drawH);
    if (!isCatapult) {
      const wheelSpin = (e.stride || 0) * 2.6;
      ctx.strokeStyle = 'rgba(255,235,190,.38)';
      ctx.lineWidth = 1.6;
      const wheelY = baseY - 8;
      [-drawW * .16, drawW * .14].forEach(wx => {
        ctx.save();
        ctx.translate(wx, wheelY);
        ctx.rotate(wheelSpin);
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
        ctx.restore();
      });
    }
    ctx.restore();
    return true;
  }

  function drawOrcSprite(e) {
    const animName = e.attacking ? 'attack' : 'walk';
    const spec = ORC_ANIMS[animName];
    const sheet = orcSheets[animName];
    if (!sheet || !sheet.complete || !sheet.naturalWidth) return false;

    const phase = e.attacking
      ? Math.floor((e.animClock || 0) * spec.fps)
      : Math.floor((((e.stride || 0) % (Math.PI * 2)) / (Math.PI * 2)) * spec.frames);
    const frame = ((phase % spec.frames) + spec.frames) % spec.frames;
    const sourceX = frame * ORC_FRAME.width;
    const sourceY = (ORC_PALETTE_ROW[e.kind] ?? 0) * ORC_FRAME.height;

    const scaleClass = e.size === 'large' ? 1.17 : (e.size === 'special' ? 1.08 : 1);
    const drawH = e.r * 4.72 * scaleClass;
    const drawW = drawH * (ORC_FRAME.width / ORC_FRAME.height);
    const baseY = e.r + 10;
    const mirror = Math.cos(e.heading || 0) > .10 ? -1 : 1;

    ctx.save();
    ctx.globalAlpha = e.kind === 'ghost' ? .76 : 1;
    ctx.scale(mirror, 1);
    ctx.drawImage(
      sheet,
      sourceX, sourceY, ORC_FRAME.width, ORC_FRAME.height,
      -drawW / 2, baseY - drawH, drawW, drawH
    );
    ctx.restore();
    return true;
  }

  function drawMonsterToken(e) {
    const r = e.r;
    const token = ctx.createRadialGradient(-r * .35, -r * .45, 3, 0, 0, r * 1.6);
    token.addColorStop(0, '#fff8dc');
    token.addColorStop(.32, e.color);
    token.addColorStop(1, e.role === 'tower' ? '#43151c' : '#1b2530');
    ctx.fillStyle = token;
    ctx.strokeStyle = e.role === 'tower' ? '#ff6b6b' : 'rgba(255,255,255,.35)';
    ctx.lineWidth = e.role === 'tower' ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Patas/alas para que no parezcan bolitas planas.
    ctx.fillStyle = 'rgba(0,0,0,.26)';
    ctx.beginPath(); ctx.ellipse(-r * .65, r * .55, r * .34, r * .20, -.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * .65, r * .55, r * .34, r * .20, .25, 0, Math.PI * 2); ctx.fill();
    if (['ghost','saboteur','behemoth'].includes(e.kind)) {
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.moveTo(-r*.32,-r*.15); ctx.lineTo(-r*1.55,-r*.78); ctx.lineTo(-r*.86,r*.18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r*.32,-r*.15); ctx.lineTo(r*1.55,-r*.78); ctx.lineTo(r*.86,r*.18); ctx.closePath(); ctx.fill();
    }

    const icon = monsterIcon(e.kind, e.size);
    ctx.font = `${Math.max(22, (r + 8) * 1.35)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",Inter,system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 0, -1);

    // Ojos de refuerzo por si el navegador no pinta emoji.
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(-r*.32, -r*.28, Math.max(2.2, r*.13), 0, Math.PI*2); ctx.arc(r*.32, -r*.28, Math.max(2.2, r*.13), 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-r*.36, -r*.34, Math.max(1, r*.05), 0, Math.PI*2); ctx.arc(r*.26, -r*.34, Math.max(1, r*.05), 0, Math.PI*2); ctx.fill();

    if (e.role === 'tower') {
      ctx.fillStyle = '#ff6b6b';
      ctx.font = `900 ${Math.max(9, r * .55)}px Inter, system-ui`;
      ctx.fillText('⚒', r * .72, -r * .72);
    }
  }

  function monsterIcon(kind, size) {
    return ({
      small: '🐉', ghost: '👻', crusher: '🦂', ogre: '🦍', golem: '🦏', behemoth: '🐲', saboteur: '🦇'
    })[kind] || (size === 'large' ? '🐲' : '🐾');
  }

  function drawRoundEnemy(e) {
    const r = e.r;
    const body = ctx.createRadialGradient(-r * .25, -r * .35, 2, 0, 0, r * 1.25);
    body.addColorStop(0, '#fff2d8');
    body.addColorStop(.25, e.color);
    body.addColorStop(1, 'rgba(40,26,32,.98)');
    ctx.fillStyle = body;
    // wings
    ctx.fillStyle = 'rgba(62,77,112,.9)';
    ctx.beginPath(); ctx.moveTo(-r*.25,-r*.18); ctx.lineTo(-r*1.45,-r*.75); ctx.lineTo(-r*.85,r*.18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r*.25,-r*.18); ctx.lineTo(r*1.45,-r*.75); ctx.lineTo(r*.85,r*.18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.beginPath(); ctx.moveTo(-r*.52,-r*.28); ctx.lineTo(-r*1.0,-r*.58); ctx.lineTo(-r*.76,-r*.02); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r*.52,-r*.28); ctx.lineTo(r*1.0,-r*.58); ctx.lineTo(r*.76,-r*.02); ctx.closePath(); ctx.fill();
    // body and head
    ctx.strokeStyle = 'rgba(0,0,0,.42)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, r*.22, r*.74, r*.55, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -r*.28, r*.62, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    // horns
    ctx.fillStyle = '#f2d27b';
    ctx.beginPath(); ctx.moveTo(-r*.18,-r*.98); ctx.lineTo(-r*.48,-r*1.45); ctx.lineTo(-r*.02,-r*1.08); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r*.18,-r*.98); ctx.lineTo(r*.48,-r*1.45); ctx.lineTo(r*.02,-r*1.08); ctx.closePath(); ctx.fill();
    // eyes and snout
    ctx.fillStyle = '#122033'; ctx.beginPath(); ctx.arc(-r*.23,-r*.35,2.6,0,Math.PI*2); ctx.arc(r*.23,-r*.35,2.6,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-r*.28,-r*.42,1.1,0,Math.PI*2); ctx.arc(r*.18,-r*.42,1.1,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle = e.role === 'tower' ? '#8d1020' : '#51301d'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-r*.34,0); ctx.quadraticCurveTo(0,r*.34,r*.34,0); ctx.stroke();
    // claws
    ctx.strokeStyle = '#efe5c5'; ctx.lineWidth = 1.8;
    [[-r*.55,r*.74],[-r*.15,r*.82],[r*.18,r*.82],[r*.54,r*.72]].forEach(([x,y])=>{ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-2,y+7); ctx.moveTo(x,y); ctx.lineTo(x+2,y+7); ctx.stroke();});
  }

  function drawSquareEnemy(e) {
    const r = e.r;
    const body = ctx.createLinearGradient(-r, -r, r, r);
    body.addColorStop(0, '#fff0d1');
    body.addColorStop(.28, e.color);
    body.addColorStop(1, '#51353d');
    // rear wings
    ctx.fillStyle = 'rgba(75,58,92,.92)';
    ctx.beginPath(); ctx.moveTo(-r*.15,-r*.2); ctx.lineTo(-r*1.55,-r*.95); ctx.lineTo(-r*.75,r*.18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r*.15,-r*.2); ctx.lineTo(r*1.55,-r*.95); ctx.lineTo(r*.75,r*.18); ctx.closePath(); ctx.fill();
    // body
    ctx.fillStyle = body; ctx.strokeStyle = 'rgba(0,0,0,.42)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-r*.78,-r*.05,r*1.56,r*1.06,9); ctx.fill(); ctx.stroke();
    // head
    ctx.beginPath(); ctx.roundRect(-r*.92,-r*.92,r*1.84,r*1.22,10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(-r*.75,-r*.78,r*.9,r*.3,7); ctx.fill();
    // horns / crest
    ctx.fillStyle = '#ffd56d';
    ctx.beginPath(); ctx.moveTo(-r*.52,-r*.9); ctx.lineTo(-r*.92,-r*1.42); ctx.lineTo(-r*.18,-r*1.08); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r*.52,-r*.9); ctx.lineTo(r*.92,-r*1.42); ctx.lineTo(r*.18,-r*1.08); ctx.closePath(); ctx.fill();
    // face
    ctx.fillStyle = '#142033'; ctx.beginPath(); ctx.arc(-r*.34,-r*.34,3,0,Math.PI*2); ctx.arc(r*.34,-r*.34,3,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-r*.4,-r*.42,1.2,0,Math.PI*2); ctx.arc(r*.28,-r*.42,1.2,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#621826'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-r*.45,r*.08); ctx.lineTo(-r*.12,r*.22); ctx.lineTo(0,r*.08); ctx.lineTo(r*.12,r*.22); ctx.lineTo(r*.45,r*.08); ctx.stroke();
    // claws
    ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 2;
    [[-r*.55,r*.98],[-r*.18,r*1.02],[r*.18,r*1.02],[r*.55,r*.98]].forEach(([x,y])=>{ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-3,y+8); ctx.moveTo(x,y); ctx.lineTo(x+3,y+8); ctx.stroke();});
  }

  function drawBullets() {
    S.bullets.forEach(b => {
      ctx.save();

      // Sombra en el suelo: separa visualmente la coordenada z de la trayectoria 2D.
      ctx.globalAlpha = clamp(.34 - b.z * .003, .10, .34);
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(b.groundX, b.groundY + 4, b.r * (1.25 + b.z * .012), b.r * .68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      const trail = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r * 4.5);
      trail.addColorStop(0, b.color);
      trail.addColorStop(.42, b.color);
      trail.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = trail;
      ctx.globalAlpha = .48;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.translate(b.x, b.y);
      const angle = Math.atan2(b.groundY - b.previousY, b.groundX - b.previousX || .001);
      if (b.stage === 'missile') {
        ctx.rotate(angle);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(13, 0); ctx.lineTo(-5, -5.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5.5); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath(); ctx.moveTo(-6,-4); ctx.lineTo(-13,0); ctx.lineTo(-6,4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff8dc';
        ctx.beginPath(); ctx.arc(4, -1.2, 1.3, 0, Math.PI * 2); ctx.fill();
      } else if (b.stage === 'cannon') {
        ctx.fillStyle = '#351712';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, b.r + 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath(); ctx.arc(-b.r * .35, -b.r * .45, Math.max(1.4, b.r * .22), 0, Math.PI * 2); ctx.fill();
      } else if (b.stage === 'ice') {
        ctx.rotate(angle);
        ctx.strokeStyle = '#dffaff';
        ctx.lineWidth = Math.max(2.5, b.r * .66);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(6, 0); ctx.stroke();
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(2,-5); ctx.lineTo(-1,0); ctx.lineTo(2,5); ctx.closePath(); ctx.fill();
      } else if (b.stage === 'ray') {
        ctx.rotate(angle);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(2.2, b.r * .72);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-4, -2.5); ctx.lineTo(2, 2.5); ctx.lineTo(10, -1.5); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(10, -1, Math.max(1.5, b.r * .32), 0, Math.PI * 2); ctx.fill();
      } else if (b.stage === 'boulder') {
        ctx.rotate((b.elapsed || 0) * 7 + angle * 0.25);
        ctx.fillStyle = '#5c3b23';
        ctx.strokeStyle = '#c9ab79';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -b.r - 1); ctx.lineTo(b.r + 2, -b.r * .25); ctx.lineTo(b.r * .7, b.r + 2); ctx.lineTo(-b.r * .8, b.r + 1); ctx.lineTo(-b.r - 2, -b.r * .15); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.22)';
        ctx.beginPath(); ctx.arc(-b.r * .25, -b.r * .35, Math.max(1.8, b.r * .23), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.rotate(angle);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(2, b.r * .55);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#fff8dc';
        ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(4,-3.5); ctx.lineTo(4,3.5); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawParts() {
    S.parts.forEach(p => {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawOverlay(w, h) {
    if (S.paused || S.modal) {
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff8dc';
      ctx.textAlign = 'center';
      ctx.font = '900 34px Inter, system-ui';
      ctx.fillText(S.modal ? 'Responde la pregunta' : 'Pausa', w / 2, h / 2);
      ctx.textAlign = 'left';
    }
  }

  function strokePolyline(pts, width, color) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    pts.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y));
    ctx.stroke();
  }

  function ellipse(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function roundFill(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function roundStroke(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
  }

  function drawTree(x, y, r) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 1.35, r * .9, r * .28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3d21';
    roundFill(x - 3, y + r * .2, 6, r * 1.15, 3);
    const g = ctx.createRadialGradient(x - r*.25, y - r*.35, 2, x, y, r * 1.3);
    g.addColorStop(0, '#6cc568');
    g.addColorStop(.48, '#2f7d35');
    g.addColorStop(1, '#153f1c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x - r * .7, y + 3, r * .72, 0, Math.PI * 2);
    ctx.arc(x + r * .7, y + 2, r * .68, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBush(x, y, r) {
    ctx.save();
    ctx.globalAlpha = .45;
    ctx.fillStyle = '#1f6f32';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * .65, y + 1, r * .75, 0, Math.PI * 2);
    ctx.arc(x - r * .65, y + 1, r * .75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStone(x, y, r) {
    ctx.save();
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, '#c8d1ca');
    g.addColorStop(1, '#66746c');
    ctx.fillStyle = g;
    ctx.globalAlpha = .72;
    roundFill(x - r, y - r * .7, 2 * r, 1.4 * r, 4);
    ctx.restore();
  }

  function drawBridge(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(.08);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    roundFill(-w / 2, -h / 2 + 6, w, h, 5);
    const g = ctx.createLinearGradient(-w/2, -h/2, w/2, h/2);
    g.addColorStop(0, '#a66a32'); g.addColorStop(1, '#5c3517');
    ctx.fillStyle = g;
    roundFill(-w / 2, -h / 2, w, h, 5);
    ctx.strokeStyle = '#3b210c';
    ctx.lineWidth = 3;
    for (let i = -w / 2 + 8; i <= w / 2 - 8; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, -h / 2 + 2);
      ctx.lineTo(i, h / 2 - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlag(x, y, color) {
    ctx.fillStyle = '#4d3a2a';
    roundFill(x, y, 4, 28, 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 2);
    ctx.lineTo(x + 25, y + 8);
    ctx.lineTo(x + 4, y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.22)';
    ctx.stroke();
  }

  function bar(x, y, w, h, ratio, color) {
    barRound(x, y, w, h, ratio, color);
  }

  function barRound(x, y, w, h, ratio, color) {
    const rr = Math.max(2, h / 2);
    ctx.fillStyle = 'rgba(0,0,0,.50)';
    roundFill(x, y, w, h, rr);
    const fw = w * clamp(ratio, 0, 1);
    if (fw > .5) {
      ctx.fillStyle = color;
      roundFill(x, y, fw, h, Math.min(rr, fw / 2));
    }
  }

  function percent(ok, total) {
    return total ? Math.round(100 * ok / total) : 0;
  }

  function secondsToText(seconds) {
    const n = Math.max(0, Math.round(seconds || 0));
    const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
    return h ? `${h} h ${m} min ${s} s` : (m ? `${m} min ${s} s` : `${s} s`);
  }

  function reportBar(label, value, total, detail = '') {
    const pct = percent(value, total);
    return `<div class="report-bar-row"><div class="report-bar-label"><b>${safe(label)}</b><span>${safe(detail || `${value}/${total}`)} · ${pct}%</span></div><div class="report-bar"><i style="width:${pct}%"></i></div></div>`;
  }

  function difficultyLabel(dif) {
    return dif === 'hard' ? 'Difícil' : (dif === 'elite' ? 'Élite' : 'Básica');
  }

  function actionLabel(type) {
    return type === 'upgrade' ? 'Fortificación' : 'Construcción';
  }

  function paceLabel(value) {
    return ({ slow: 'Práctica', normal: 'Normal', hard: 'Desafío' })[value] || value;
  }

  function mapLabel(value) {
    return ({ central: 'Tablero 3D tipo Snakes/Ladders', bosque: 'Bosque cruzado', laberinto: 'Senderos, puente y casillas' })[value] || value;
  }

  function gradeProfile() {
    if (S.grade >= 4.5) return { label: 'Desempeño sobresaliente', cls: 'excellent', text: 'La defensa fue altamente efectiva y el dominio matemático observado es sólido.' };
    if (S.grade >= 3.5) return { label: 'Desempeño satisfactorio', cls: 'excellent', text: 'La campaña fue aprobatoria, aunque quedan oportunidades concretas de optimización.' };
    if (S.grade >= 3.0) return { label: 'Desempeño básico', cls: 'warning', text: 'Se alcanzó un nivel mínimo de logro; conviene reforzar precisión matemática y estrategia.' };
    return { label: 'Desempeño por fortalecer', cls: 'danger', text: 'La defensa y la resolución de preguntas requieren un plan de recuperación focalizado.' };
  }

  function themePerformance(themeId) {
    const rows = S.history.filter(h => h.themeId === themeId);
    const ok = rows.filter(h => h.ok).length;
    return { rows, ok, pct: percent(ok, rows.length) };
  }

  function reportGuideCards() {
    const themes = [S.themeA, S.themeB].filter(Boolean).filter((t, i, a) => a.findIndex(x => x.id === t.id) === i);
    return themes.map(t => {
      const g = REPORT_GUIDE[t.id] || { name: t.label, formula: '', principle: t.label, method: 'Revisar el procedimiento trabajado en las preguntas.', error: 'No justificar cada transformación algebraica.' };
      const perf = themePerformance(t.id);
      return `<article class="report-guide-card">
        <h4>${safe(t.castleName)} · ${safe(g.name)}</h4>
        <p><b>Desempeño observado:</b> ${perf.rows.length ? `${perf.ok}/${perf.rows.length} (${perf.pct}%)` : 'sin evidencia suficiente en esta partida'}.</p>
        ${g.formula ? `<div class="report-formula">\\[${g.formula}\\]</div>` : ''}
        <p><b>Principio matemático:</b> ${safe(g.principle)}</p>
        <p><b>Método riguroso:</b> ${safe(g.method)}</p>
        <p><b>Error que debe evitarse:</b> ${safe(g.error)}</p>
      </article>`;
    }).join('');
  }

  function improvementPlan() {
    const themes = [S.themeA, S.themeB].filter(Boolean).filter((t, i, a) => a.findIndex(x => x.id === t.id) === i);
    const items = [];
    const accuracy = percent(S.correct, S.questions);
    if (S.questions === 0) items.push('Completar preguntas de construcción y fortificación: sin evidencia matemática no es posible diagnosticar dominio conceptual.');
    else if (accuracy < 70) items.push(`Rehacer las ${S.wrong} preguntas incorrectas sin opciones, justificar cada paso y alcanzar al menos 70% de precisión antes de repetir la campaña.`);
    else items.push(`Mantener la precisión matemática (${accuracy}%) y aumentar el número de fortificaciones de nivel 2 y 3.`);

    themes.forEach(t => {
      const perf = themePerformance(t.id);
      const g = REPORT_GUIDE[t.id];
      if (perf.rows.length && perf.pct < 70) items.push(`${t.castleName}: estudiar ${g?.method || t.label} Resolver tres ejercicios nuevos y verificar la solución por sustitución.`);
      if (!perf.rows.length) items.push(`${t.castleName}: provocar al menos una construcción o fortificación asociada para obtener evidencia evaluable del tema.`);
    });

    if (S.leaks > 0) items.push(`Reducir los ${S.leaks} orcos filtrados: distribuir torres entre ambas rutas, priorizar cañones en zonas de concentración y misiles guiados cerca de la llegada.`);
    else items.push('Conservar la contención total de rutas: no hubo orcos filtrados.');

    const lvl3 = S.towers.filter(t => t.lvl >= 3).length;
    if (lvl3 === 0) items.push('Construir una progresión completa flechas → cañón → misil guiado para evidenciar dominio de preguntas difíciles y mejor cobertura final.');
    if (S.towersLost > 0) items.push(`Proteger mejor las torres: se perdieron ${S.towersLost}. Colocar control de hielo o largo alcance antes de los puntos atacables por saboteadores.`);

    return `<article class="report-plan-card"><h4>Plan priorizado</h4><ul>${items.map(x => `<li>${safe(x)}</li>`).join('')}</ul></article>
      <article class="report-plan-card"><h4>Protocolo de estudio recomendado</h4><ul>
        <li>Identificar el tipo de EDO y escribir sus hipótesis antes de operar.</li>
        <li>Mostrar la ecuación auxiliar, indicial o sistema de variación de parámetros según corresponda.</li>
        <li>Comprobar la solución sustituyéndola en la ecuación original.</li>
        <li>Registrar el error cometido y formular una regla breve para no repetirlo.</li>
        <li>Repetir la partida buscando simultáneamente una nota mínima de 4.0/5.0 y una precisión matemática de 80%.</li>
      </ul></article>`;
  }

  function buildReportMarkup(reason) {
    const generated = new Date().toLocaleString('es-CO');
    const killed = S.smallKilled + S.largeKilled;
    const encountered = killed + S.leaks;
    const accuracy = percent(S.correct, S.questions);
    const containment = percent(killed, encountered);
    const campaign = percent(killed, TOTAL_MONSTERS);
    const profile = gradeProfile();
    const duration = secondsToText(((S.endedMs || Date.now()) - (S.startedMs || Date.now())) / 1000);
    const layoutName = castleLayout(S.resolvedLayout, 100, 100).name || S.resolvedLayout;
    const theoretical = Number((0.05 * S.smallKilled + 0.10 * S.largeKilled - 0.10 * S.leaks - (S.castlePenaltyPoints || 0)).toFixed(2));
    const regularTowers = S.towers.filter(t => !t.special);
    const guardians = S.towers.filter(t => t.special);
    const lvl1 = S.towers.filter(t => t.lvl === 1).length;
    const lvl2 = S.towers.filter(t => t.lvl === 2).length;
    const lvl3 = S.towers.filter(t => t.lvl >= 3).length;
    const castleCards = S.castles.map(c => {
      const perf = themePerformance(c.theme.id);
      return `<article class="report-summary-card">
        <div class="report-summary-head"><span class="report-emblem">${safe(c.id)}</span><div><b>${safe(c.theme.castleName)}</b><small>${safe(c.theme.label)}</small></div><strong>${c.life}/100${c.life <= 0 ? ' · ruinas' : ''}</strong></div>
        <div class="report-mini-grid"><span><b>${perf.rows.length}</b>Preguntas</span><span><b>${perf.pct}%</b>Precisión</span><span><b>${safe((c.theme.topics || []).join(', ') || 'EDO')}</b>Foco</span></div>
        ${reportBar('Integridad del castillo', c.life, 100, `${c.life}/100${c.life <= 0 ? ' · ruinas' : ''}`)}
      </article>`;
    }).join('');

    const themeBars = [S.themeA, S.themeB].filter(Boolean).filter((t, i, a) => a.findIndex(x => x.id === t.id) === i).map(t => {
      const p = themePerformance(t.id);
      return reportBar(t.castleName, p.ok, p.rows.length, p.rows.length ? `${p.ok}/${p.rows.length}` : '0/0');
    }).join('');
    const basicRows = S.history.filter(h => h.dif !== 'hard');
    const hardRows = S.history.filter(h => h.dif === 'hard');
    const buildRows = S.history.filter(h => h.type === 'build');
    const upgradeRows = S.history.filter(h => h.type === 'upgrade');

    const towerRows = Object.entries(TOWER_TYPES).map(([key, t]) => {
      const count = S.towers.filter(x => x.kind === key).length;
      return `<tr><td>${safe(t.label)}</td><td>${count}</td><td>${safe(t.desc)}</td></tr>`;
    }).join('');

    const details = S.history.map((h, i) => `<article class="report-question-card">
      <header><span class="report-qnum">${i + 1}</span><div><b>${safe(h.theme)}</b><small>${safe(h.time || '—')} · ${safe(difficultyLabel(h.dif))} · ${safe(h.action || actionLabel(h.type))} · ${safe(h.targetStage || '')} · ${h.duration || 0}s</small></div><span class="report-result ${h.ok ? 'ok' : 'bad'}">${h.ok ? 'Correcta' : 'Incorrecta'}</span></header>
      <div class="report-question-body">
        <div class="report-prompt"><b>Pregunta.</b><br>${safe(h.prompt)}</div>
        <div class="report-question-grid"><div><b>Respuesta del estudiante</b>${safe(h.sel || 'Sin respuesta')}</div><div><b>Respuesta correcta</b>${safe(h.ans || 'No registrada')}</div></div>
        <details open class="report-feedback-box"><summary>Retroalimentación matemática detallada</summary>
          <p><b>Pista conceptual:</b> ${safe(h.hint || 'No se registró una pista adicional.')}</p>
          <p><b>Diagnóstico:</b> ${safe(h.feedback || (h.ok ? 'La respuesta coincide con el procedimiento esperado.' : 'La respuesta no coincide con el resultado esperado; debe localizarse el primer paso donde cambia el signo, el ensayo o la clasificación de raíces.'))}</p>
          <div class="solution"><b>Solución guiada:</b><br>${safe(h.solution || 'Revisar el procedimiento indicado para el tema y comprobar el resultado por sustitución.')}</div>
        </details>
      </div>
    </article>`).join('') || '<p class="report-muted">No se respondieron preguntas durante esta sesión.</p>';

    return `<div class="latex-report">
      <section class="report-cover report-section">
        <div class="report-topline">Informe final · Interfaz pedagógica tipo Trivial Pursuit</div>
        <h1>Reino Diferencial<br><span>Defensa estratégica de ecuaciones diferenciales</span></h1>
        <p class="report-lead">Reporte autónomo en HTML con indicadores de campaña, trazabilidad matemática por pregunta, fórmulas renderizadas en \\(\\LaTeX\\), diagnóstico y plan de mejora.</p>
        <span class="report-status ${profile.cls}">${safe(profile.label)} · ${S.grade.toFixed(2)}/5.00</span>
        <p>${safe(profile.text)}</p>
        <div class="report-kpis">
          <div><b>${S.grade.toFixed(2)}/5.00</b><span>Nota final</span></div>
          <div><b>${killed}/${TOTAL_MONSTERS}</b><span>Monstruos destruidos</span></div>
          <div><b>${accuracy}%</b><span>Precisión matemática</span></div>
          <div><b>${containment}%</b><span>Contención de ataques</span></div>
        </div>
        <div class="report-formula big">\\[P+G=${TOTAL_MONSTERS}\\quad\\Longrightarrow\\quad N=5.00\\]</div>
        <p class="report-muted">Si el estudiante destruye las ${TOTAL_MONSTERS} unidades completas del ejército, obtiene automáticamente \\(5.00/5.00\\). Si no destruye todas las unidades, se conserva el cálculo ordinario con puntos por enemigos destruidos y penalizaciones por filtraciones y golpes a los castillos. En esta partida: \\(P=${S.smallKilled}\\), \\(G=${S.largeKilled}\\), \\(F=${S.leaks}\\).</p>
        <div class="report-meta">
          <span><b>Estudiante:</b> ${safe(S.student)}</span><span><b>Resultado:</b> ${safe(reason)}</span>
          <span><b>Inicio:</b> ${safe(S.startedAt || 'No registrado')}</span><span><b>Fin:</b> ${safe(S.endedAt || generated)}</span>
          <span><b>Duración:</b> ${safe(duration)}</span><span><b>Generado:</b> ${safe(generated)}</span>
          <span><b>Ritmo:</b> ${safe(paceLabel(S.speed))}</span><span><b>Mapa:</b> ${safe(mapLabel(S.mapMode))} · ${safe(layoutName)}</span>
        </div>
      </section>

      <section class="report-section"><h2>1. Resumen de los castillos</h2><div class="report-summary-grid">${castleCards}</div></section>

      <section class="report-section"><h2>2. Desglose exacto de la calificación</h2>
        <div class="report-grade-breakdown">
          <div><b>+${(0.05 * S.smallKilled).toFixed(2)}</b><small>${S.smallKilled} pequeños × 0.05</small></div>
          <div><b>+${(0.10 * S.largeKilled).toFixed(2)}</b><small>${S.largeKilled} grandes × 0.10</small></div>
          <div><b>−${(0.10 * S.leaks).toFixed(2)}</b><small>${S.leaks} filtrados × 0.10</small></div>
          <div><b>−${((S.castlePenaltyPoints || 0)).toFixed(2)}</b><small>${S.castleHits || 0} golpes a castillos × 0.05</small></div>
          <div><b>${S.grade.toFixed(2)}</b><small>Resultado acotado entre 0 y 5</small></div>
        </div>
        <div class="report-callout blue" style="margin-top:14px"><b>Criterio de rigor:</b> la nota depende del desempeño estratégico; la precisión en preguntas se reporta por separado para distinguir dominio matemático de ejecución táctica.</div>
      </section>

      <section class="report-section"><h2>3. Gráficas de desempeño</h2>
        <h3>Campaña y defensa</h3>
        ${reportBar('Progreso total de la campaña', killed, TOTAL_MONSTERS, `${killed}/${TOTAL_MONSTERS}`)}
        ${reportBar('Monstruos pequeños destruidos', S.smallKilled, TOTAL_SMALL, `${S.smallKilled}/${TOTAL_SMALL}`)}
        ${reportBar('Monstruos grandes destruidos', S.largeKilled, TOTAL_LARGE, `${S.largeKilled}/${TOTAL_LARGE}`)}
        ${reportBar('Contención de ataques encontrados', killed, encountered, `${killed}/${encountered || 0}`)}
        <h3>Dominio matemático por castillo</h3>${themeBars}
        <h3>Por dificultad</h3>
        ${reportBar('Preguntas básicas', basicRows.filter(h => h.ok).length, basicRows.length, `${basicRows.filter(h => h.ok).length}/${basicRows.length}`)}
        ${reportBar('Preguntas difíciles', hardRows.filter(h => h.ok).length, hardRows.length, `${hardRows.filter(h => h.ok).length}/${hardRows.length}`)}
        <h3>Por acción estratégica</h3>
        ${reportBar('Construcción de torres', buildRows.filter(h => h.ok).length, buildRows.length, `${buildRows.filter(h => h.ok).length}/${buildRows.length}`)}
        ${reportBar('Fortificación de torres', upgradeRows.filter(h => h.ok).length, upgradeRows.length, `${upgradeRows.filter(h => h.ok).length}/${upgradeRows.length}`)}
      </section>

      <section class="report-section"><h2>4. Arquitectura final de defensa</h2>
        <div class="report-strategy-grid">
          <article class="report-strategy-card"><h4>Inventario y evolución</h4><div class="report-mini-grid"><span><b>${S.towers.length}</b>Activas</span><span><b>${S.towersBuilt}</b>Construidas</span><span><b>${S.towersLost}</b>Perdidas</span></div><div class="report-mini-grid"><span><b>${lvl1}</b>Nivel 1</span><span><b>${lvl2}</b>Nivel 2</span><span><b>${lvl3}</b>Nivel 3</span></div></article>
          <article class="report-strategy-card"><h4>Lectura táctica</h4><p><b>Torres regulares:</b> ${regularTowers.length}. <b>Guardianes de rotonda:</b> ${guardians.length}. <b>Fortificaciones completadas:</b> ${S.upgradesCompleted}.</p><p><b>Ola final:</b> ${S.wave}/10. <b>Avance sobre el objetivo total:</b> ${campaign}%.</p><p>Una defensa robusta combina control temprano, daño de área en concentraciones y alcance alto en los trayectos finales.</p></article>
        </div>
        <table class="report-clean-table" style="margin-top:14px"><thead><tr><th>Tipo de torre</th><th>Activas</th><th>Función</th></tr></thead><tbody>${towerRows}</tbody></table>
      </section>

      <section class="report-section"><h2>5. Fórmulas y métodos que debe revisar el estudiante</h2><div class="report-guide-grid">${reportGuideCards()}</div></section>
      <section class="report-section"><h2>6. Plan de mejora individual</h2><div class="report-plan-grid">${improvementPlan()}</div></section>
      <section class="report-section"><h2>7. Detalle de preguntas respondidas</h2><p class="report-muted">Cada registro conserva el enunciado, la respuesta elegida, la respuesta correcta, la pista y la solución guiada.</p><div class="report-question-list">${details}</div></section>
    </div>`;
  }

  function finish(reason) {
    if (S.finished) return;
    S.finished = true;
    S.running = false;
    S.endedAt = new Date().toLocaleString('es-CO');
    S.endedMs = Date.now();
    S.grade = calculatedGrade();
    hud();
    el.report.innerHTML = buildReportMarkup(reason);
    S.reportHTML = reportHTML(reason);
    el.rModal.classList.remove('hidden');
    window.MathJax?.typesetPromise?.([el.report]).catch(() => {});
    window.SCORMBridge?.saveScore?.(S.grade, S.questions);
    window.SCORMBridge?.finish?.();
  }

  function summary(reason) {
    return buildReportMarkup(reason);
  }

  function reportHTML(reason) {
    const title = `Informe Reino Diferencial · ${S.student || 'Estudiante'}`;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title)}</title><style>${REPORT_CSS}</style><script>window.MathJax={tex:{inlineMath:[['\\\\(','\\\\)'],['$','$']],displayMath:[['\\\\[','\\\\]']]},svg:{fontCache:'global'}};<\/script><script defer src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js"><\/script></head><body><main style="padding:24px 12px">${buildReportMarkup(reason)}</main></body></html>`;
  }

  function download() {
    if (!S.reportHTML) S.reportHTML = reportHTML('Informe generado manualmente.');
    const blob = new Blob([S.reportHTML], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'informe_reino_diferencial_' + (S.student || 'estudiante').replace(/[^a-z0-9]+/gi, '_') + '.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  el.start.onclick = start;
  el.pickThemes?.addEventListener('click', openThemeModal);
  el.saveThemes?.addEventListener('click', saveThemeSelection);
  el.clearThemes?.addEventListener('click', clearThemeSelection);
  el.cancelThemes?.addEventListener('click', closeThemeModal);
  el.pause.onclick = () => {
    S.paused = !S.paused;
    el.pause.textContent = S.paused ? 'Continuar' : 'Pausar';
  };
  el.fullscreen.onclick = enterFullscreen;
  el.finish.onclick = () => { if (confirm('¿Finalizar y generar informe con la nota actual?')) finish('El estudiante finalizó manualmente.'); };
  el.download.onclick = download;
  el.again.onclick = () => location.reload();
  el.canvas.addEventListener('pointerdown', canvasClick);
  el.towerKind?.addEventListener('change', () => {
    S.towerKind = el.towerKind.value || 'arrow';
    setMode(S.mode);
  });
  addEventListener('resize', () => { if (!el.game.classList.contains('hidden')) resize(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && el.themeModal && !el.themeModal.classList.contains('hidden')) closeThemeModal();
    if (e.key === ' ') { e.preventDefault(); S.paused = !S.paused; }
  });
  document.addEventListener('fullscreenchange', () => {
    if (S.running && !document.fullscreenElement && !S.finished) {
      S.paused = true;
      el.pause.textContent = 'Continuar';
    }
    setTimeout(() => { if (!el.game.classList.contains('hidden')) resize(); }, 60);
  });

  initSelects();
})();

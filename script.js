(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  /* ---------------- Storage ---------------- */
  const STORE = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    },
    del(key) {
      try { localStorage.removeItem(key); } catch {}
    }
  };

  const KEYS = {
    theme: "qtm_theme_v3",
    profile: "qtm_profile_v7",
    progress: "qtm_progress_v7",
  };

  function nowISODate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function weekKey(d = new Date()) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  }

  /* ---------------- Theme Toggle ---------------- */
  function initTheme() {
    const root = document.documentElement;
    const btn = $("#themeToggle");
    const saved = STORE.get(KEYS.theme, "light");
    root.dataset.theme = saved;
    btn?.setAttribute("aria-pressed", saved === "dark" ? "true" : "false");
    btn?.addEventListener("click", () => {
      const cur = root.dataset.theme || "light";
      const next = cur === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      STORE.set(KEYS.theme, next);
      btn.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
    });
  }

  /* ---------------- Sound ---------------- */
  let soundOn = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!soundOn) return null;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
  }
  function beep(freq = 440, duration = 0.08, type = "triangle", gain = 0.05) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + duration);
  }
  const SFX = {
    start(){ beep(520,0.07); setTimeout(()=>beep(660,0.07),80); },
    finish(){ beep(523,0.07); setTimeout(()=>beep(659,0.07),80); setTimeout(()=>beep(784,0.10,"triangle",0.06),160); },
    correct(){ beep(660,0.07); setTimeout(()=>beep(880,0.07),70); },
    wrong(){ beep(220,0.10,"sawtooth",0.05); setTimeout(()=>beep(180,0.10,"sawtooth",0.05),100); },
    tick(){ beep(900,0.04,"sine",0.03); },
    skip(){ beep(360,0.06,"square",0.04); },
  };
  function initSound() {
    const btn = $("#soundToggle");
    if (!btn) return;
    soundOn = btn.getAttribute("aria-pressed") !== "false";
    btn.addEventListener("click", () => {
      const cur = btn.getAttribute("aria-pressed") === "true";
      const next = !cur;
      btn.setAttribute("aria-pressed", String(next));
      btn.querySelector(".toggle-text").textContent = next ? "On" : "Off";
      soundOn = next;
      if (soundOn) ensureAudio();
    });
  }

  /* ---------------- Toast ---------------- */
  function toast(msg) {
    const box = $("#toast");
    if (!box) return;
    box.textContent = msg;
    box.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => box.classList.remove("show"), 2200);
  }

  /* ---------------- Profile + Progress ---------------- */
  function defaultProfile() {
    return {
      xp: 0,
      level: 1,
      title: "Math Rookie",
      streakDays: 0,
      lastPracticeDate: null,
      unlocked: { intermediate: false, advanced: false },
      badges: {}
    };
  }
  function defaultProgress() {
    return {
      mastery: { multiplication:0, percent:0, squares:0, fractions:0, algebra:0, estimation:0 },
      tricks: {},
      totals: { quizzes:0, questions:0, correct:0, wrong:0, skipped:0, timeSpentSec:0 },
      mistakes: { multiplication:0, percent:0, squares:0, fractions:0, algebra:0, estimation:0 }
    };
  }

  let PROFILE = STORE.get(KEYS.profile, null) || defaultProfile();
  let PROGRESS = STORE.get(KEYS.progress, null) || defaultProgress();
  function saveAll() { STORE.set(KEYS.profile, PROFILE); STORE.set(KEYS.progress, PROGRESS); }

  const LEVELS = [
    { level: 1, xp: 0, title: "Math Rookie" },
    { level: 2, xp: 120, title: "Quick Calculator" },
    { level: 3, xp: 260, title: "Speed Solver" },
    { level: 4, xp: 450, title: "Trick Tactician" },
    { level: 5, xp: 700, title: "Mental Math Pro" },
    { level: 6, xp: 1000, title: "Pattern Hunter" },
    { level: 7, xp: 1350, title: "Number Ninja" },
    { level: 8, xp: 1750, title: "Accuracy Ace" },
    { level: 9, xp: 2200, title: "Math Wizard" },
    { level: 10, xp: 2700, title: "Quick Trick Legend" },
  ];
  function computeLevel(xp) {
    let L = LEVELS[0];
    for (const x of LEVELS) if (xp >= x.xp) L = x;
    return L;
  }
  function addXP(amount) {
    const prev = PROFILE.level;
    PROFILE.xp += Math.max(0, Math.floor(amount));
    const L = computeLevel(PROFILE.xp);
    PROFILE.level = L.level;
    PROFILE.title = L.title;
    if (PROFILE.level >= 3) PROFILE.unlocked.intermediate = true;
    if (PROFILE.level >= 6) PROFILE.unlocked.advanced = true;
    saveAll();
    if (PROFILE.level > prev) toast(`Level up! Level ${PROFILE.level}: ${PROFILE.title} 🎉`);
  }

  function updateStreak() {
    const today = nowISODate();
    const last = PROFILE.lastPracticeDate;
    if (!last) {
      PROFILE.streakDays = 1;
      PROFILE.lastPracticeDate = today;
      saveAll();
      return;
    }
    if (last === today) return;

    const lastDate = new Date(last + "T00:00:00");
    const todayDate = new Date(today + "T00:00:00");
    const diffDays = Math.round((todayDate - lastDate) / 86400000);

    PROFILE.streakDays = diffDays === 1 ? PROFILE.streakDays + 1 : 1;
    PROFILE.lastPracticeDate = today;
    saveAll();
  }

  function earnBadge(id, label) {
    if (!PROFILE.badges[id]) {
      PROFILE.badges[id] = { label, earnedAt: new Date().toISOString(), count: 1 };
      toast(`Badge earned: ${label} 🏅`);
    } else {
      PROFILE.badges[id].count += 1;
    }
    saveAll();
    renderBadgeWall();
  }

  function bumpMastery(topic, diff, correct = true) {
    const base = correct ? 0.02 : -0.01;
    const scale = diff === "easy" ? 1 : diff === "medium" ? 1.25 : 1.6;
    PROGRESS.mastery[topic] = clamp((PROGRESS.mastery[topic] ?? 0) + base * scale, 0, 1);
    saveAll();
  }

  /* ---------------- Data ---------------- */
  const QUIZ_TOPICS = [
    { value: "multiplication", label: "Multiplication" },
    { value: "percent", label: "Percent" },
    { value: "squares", label: "Squares" },
    { value: "fractions", label: "Fractions" },
    { value: "algebra", label: "Algebra" },
    { value: "estimation", label: "Estimation" },
  ];

  const ALL_BADGES = [
    { id:"perfect_round", label:"Perfect Round 🥇", desc:"100% accuracy with 0 skips in a quiz." },
    { id:"streak_beast", label:"Streak Beast 🔥", desc:"Reach a max streak of 5+ in a quiz." },
    { id:"speedster", label:"Speedster ⏱️", desc:"Timed quiz with 80%+ accuracy." },
    { id:"daily_challenger", label:"Daily Challenger 📅", desc:"Complete a daily challenge with 70%+ accuracy." },
    { id:"weekly_warrior", label:"Weekly Warrior 🗓️", desc:"Complete a weekly challenge with 70%+ accuracy." },
    { id:"warmup_finisher", label:"Warm-up Finisher ✅", desc:"Complete a warm-up (3Q)." },
    { id:"trick_collector", label:"Trick Collector 📚", desc:"Mark 5 tricks as learned." },
    { id:"high_score", label:"High Score 🚀", desc:"Score 150+ in a quiz." },
  ];

  const TRICKS = [
    { id:"mul_ending5_sq", cat:"Multiplication", topic:"multiplication", diff:"easy", title:"Squares ending in 5",
      quick:"(tens)(tens+1) then add 25.", why:"(10a+5)² = 100a(a+1)+25.", example:"35² → 3×4=12 → 1225" },
    { id:"mul_11", cat:"Multiplication", topic:"multiplication", diff:"easy", title:"11× two-digit trick",
      quick:"AB×11 → A (A+B) B (carry if needed).", why:"11(10A+B)=110A+11B.", example:"34×11 → 374" },
    { id:"mul_times25", cat:"Multiplication", topic:"multiplication", diff:"easy", title:"×25 instantly",
      quick:"Divide by 4 then ×100.", why:"25 = 100/4.", example:"68×25=17×100=1700" },
    { id:"mul_double_halve", cat:"Multiplication", topic:"multiplication", diff:"medium", title:"Double & halve",
      quick:"If one factor is even: halve it, double the other.", why:"(2a)×b = a×(2b).", example:"18×25 → 9×50=450" },
    { id:"mul_near100", cat:"Multiplication", topic:"multiplication", diff:"medium", title:"Multiply near 100",
      quick:"(100−a)(100−b)=10000−100(a+b)+ab", why:"FOIL expansion.", example:"98×96=9408" },
    { id:"mul_99", cat:"Multiplication", topic:"multiplication", diff:"easy", title:"×99 trick",
      quick:"n×99 = n×100 − n", why:"99=100−1.", example:"47×99=4700−47=4653" },
    { id:"mul_101", cat:"Multiplication", topic:"multiplication", diff:"easy", title:"×101 trick",
      quick:"n×101 = n×100 + n", why:"101=100+1.", example:"53×101=5300+53=5353" },
    { id:"mul_square_near", cat:"Multiplication", topic:"multiplication", diff:"hard", title:"Near-square products",
      quick:"(n−a)(n+a)=n²−a²", why:"Difference of squares.", example:"48×52=50²−2²=2500−4=2496" },

    { id:"pct_10_5", cat:"Percent", topic:"percent", diff:"easy", title:"10% + 5% trick",
      quick:"15% = 10% + 5% (half of 10%).", why:"Break into friendly parts.", example:"15% of 80 = 8 + 4 = 12" },
    { id:"pct_12_5", cat:"Percent", topic:"percent", diff:"medium", title:"12.5% is ÷8",
      quick:"12.5% = 1/8.", why:"12.5/100 = 1/8.", example:"12.5% of 80 = 10" },
    { id:"pct_20", cat:"Percent", topic:"percent", diff:"easy", title:"20% trick",
      quick:"20% is 1/5 (divide by 5).", why:"20/100=1/5.", example:"20% of 95 = 19" },

    { id:"sq_near100", cat:"Squares", topic:"squares", diff:"easy", title:"Squares near 100",
      quick:"(100−a)² = 10000 − 200a + a²", why:"(x−a)² formula.", example:"98²=10000−400+4=9604" },
    { id:"sq_near50", cat:"Squares", topic:"squares", diff:"medium", title:"Squares near 50",
      quick:"(50±a)² = 2500 ±100a + a²", why:"(x±a)² formula.", example:"51²=2500+100+1=2601" },

    { id:"frac_compare", cat:"Fractions", topic:"fractions", diff:"medium", title:"Compare fractions fast",
      quick:"Compare a/b and c/d by ad vs bc.", why:"Cross-multiplying works.", example:"3/5 vs 2/3 → 9 vs 10 → 2/3 bigger" },
    { id:"frac_simplify", cat:"Fractions", topic:"fractions", diff:"easy", title:"Simplify with GCF",
      quick:"Divide top & bottom by the GCF.", why:"Equivalent fractions keep same value.", example:"18/24 ÷6 → 3/4" },

    { id:"alg_dos", cat:"Algebra", topic:"algebra", diff:"easy", title:"Difference of squares",
      quick:"a²−b²=(a−b)(a+b)", why:"Multiply to verify.", example:"x²−9=(x−3)(x+3)" },
    { id:"alg_expand", cat:"Algebra", topic:"algebra", diff:"medium", title:"Expand binomials",
      quick:"(x+p)(x+q)=x²+(p+q)x+pq", why:"FOIL simplified.", example:"(x+3)(x+5)=x²+8x+15" },

    { id:"est_round", cat:"Estimation", topic:"estimation", diff:"easy", title:"Smart rounding check",
      quick:"Round to friendly numbers and estimate.", why:"Estimation catches big mistakes.", example:"49×21 ≈ 50×20=1000" },
    { id:"est_front", cat:"Estimation", topic:"estimation", diff:"medium", title:"Front-end estimation",
      quick:"Use leading digits then adjust.", why:"Fast approximation method.", example:"198+302 ≈ 200+300=500" },
  ];

  function normalize(v){ return String(v || "").trim().toLowerCase(); }
  function isTrickLocked(t){
    if (t.diff === "medium" && !PROFILE.unlocked.intermediate) return true;
    if (t.diff === "hard" && !PROFILE.unlocked.advanced) return true;
    return false;
  }

  function lockReason(t){
    if (!isTrickLocked(t)) return "";
    if (t.diff === "medium") return "Reach Level 3 to unlock.";
    if (t.diff === "hard") return "Reach Level 6 to unlock.";
    return "Keep practicing to unlock.";
  }

  function markTrickLearned(id){
    PROGRESS.tricks[id] = PROGRESS.tricks[id] || { done:false, times:0 };
    PROGRESS.tricks[id].done = true;
    PROGRESS.tricks[id].times += 1;
    saveAll();

    const learnedCount = Object.values(PROGRESS.tricks).filter(x => x.done).length;
    if (learnedCount >= 5) earnBadge("trick_collector", "Trick Collector 📚");
  }

  /* ---------------- Trick Filters + Render ---------------- */
  function initTrickFilters() {
    const cat = $("#filterCategory");
    const diff = $("#filterDifficulty");

    if (cat) {
      const categories = ["All", ...Array.from(new Set(TRICKS.map(t => t.cat)))];
      cat.innerHTML = categories.map(c => `<option value="${c}">${c}</option>`).join("");
      cat.value = "All";
    }
    if (diff) {
      diff.innerHTML = `
        <option value="all">All</option>
        <option value="easy">EASY</option>
        <option value="medium">MEDIUM</option>
        <option value="hard">HARD</option>
      `;
      diff.value = "all";
    }

    $("#trickSearchBtn")?.addEventListener("click", renderTricks);
    $("#trickSearch")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); renderTricks(); }
    });
    $("#filterCategory")?.addEventListener("change", renderTricks);
    $("#filterDifficulty")?.addEventListener("change", renderTricks);
    $("#sortLearned")?.addEventListener("change", renderTricks);
    $("#sortLocked")?.addEventListener("change", renderTricks);

    $("#clearTrickFilters")?.addEventListener("click", () => {
      $("#trickSearch").value = "";
      $("#filterCategory").value = "All";
      $("#filterDifficulty").value = "all";
      $("#sortLearned").value = "none";
      $("#sortLocked").value = "none";
      renderTricks();
    });
  }

  function renderTricks() {
    const grid = $("#tricksGrid");
    if (!grid) return;

    const searchText = normalize($("#trickSearch")?.value || "");
    const catSel = $("#filterCategory")?.value || "All";
    const diffSel = normalize($("#filterDifficulty")?.value || "all");

    const sortLearned = $("#sortLearned")?.value || "none";
    const sortLocked = $("#sortLocked")?.value || "none";

    let filtered = TRICKS.slice();

    if (catSel !== "All") filtered = filtered.filter(t => t.cat === catSel);
    if (diffSel !== "all") filtered = filtered.filter(t => normalize(t.diff) === diffSel);

    if (searchText) {
      filtered = filtered.filter(t =>
        normalize(`${t.title} ${t.cat} ${t.topic} ${t.quick} ${t.example}`).includes(searchText)
      );
    }

    const isLearned = (t) => !!PROGRESS.tricks[t.id]?.done;
    const isLocked = (t) => isTrickLocked(t);

    filtered.sort((a, b) => {
      if (sortLocked !== "none") {
        const aL = isLocked(a) ? 1 : 0;
        const bL = isLocked(b) ? 1 : 0;
        if (aL !== bL) {
          return sortLocked === "lockedFirst" ? (bL - aL) : (aL - bL);
        }
      }
      if (sortLearned !== "none") {
        const aD = isLearned(a) ? 1 : 0;
        const bD = isLearned(b) ? 1 : 0;
        if (aD !== bD) {
          return sortLearned === "learnedFirst" ? (bD - aD) : (aD - bD);
        }
      }
      return a.title.localeCompare(b.title);
    });

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="card" style="grid-column:1/-1;">
          <h3>No tricks match that search.</h3>
          <p class="muted">Try “square”, “percent”, or “near 100”.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(t => {
      const done = isLearned(t);
      const locked = isLocked(t);

      // IMPORTANT: locked tricks do NOT show the description
      const body = locked
        ? `<div class="lockedMsg">🔒 Locked — ${lockReason(t)}</div>`
        : `<p class="muted">${t.quick}</p>`;

      return `
        <article class="topic ${done ? "done" : ""} ${locked ? "locked" : ""}">
          <div class="trick-head">
            <h3>${t.title}</h3>
            <div class="trick-meta">
              <span class="pill-mini">${t.cat}</span>
              <span class="pill-mini">${String(t.diff).toUpperCase()}</span>
              <span class="pill-mini ${locked ? "lockedPill" : ""}">${locked ? "LOCKED" : "UNLOCKED"}</span>
              <span class="pill-mini ${done ? "learnedPill" : ""}">${done ? "LEARNED" : "NEW"}</span>
            </div>
          </div>

          ${body}

          <div class="trick-actions">
            <button class="btn tiny" data-trick-open="${t.id}" ${locked ? "disabled" : ""} type="button">
              ${locked ? "Locked" : (done ? "Review" : "Learn")}
            </button>
            <button class="btn tiny ghost" data-trick-done="${t.id}" ${locked ? "disabled" : ""} type="button">
              ${done ? "✓ Learned" : "Mark learned"}
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  function openTrick(id) {
    const t = TRICKS.find(x => x.id === id);
    if (!t || isTrickLocked(t)) return;

    const modal = $("#trickModal");
    if (modal && modal.showModal) {
      $("#tmTitle").textContent = t.title;
      $("#tmMeta").textContent = `${t.cat} • ${String(t.diff).toUpperCase()}`;
      $("#tmQuick").textContent = t.quick;
      $("#tmWhy").textContent = t.why;
      $("#tmExample").textContent = t.example;

      $("[data-tm-close]", modal).onclick = () => modal.close();
      $("[data-tm-done]", modal).onclick = () => {
        markTrickLearned(t.id);
        addXP(18);
        bumpMastery(t.topic, t.diff, true);
        modal.close();
        renderTricks();
        renderSkillTree();
        renderDashboard();
        renderHomeProfile();
      };

      addXP(6);
      modal.showModal();
      return;
    }

    alert(`${t.title}\n\nQuick Method:\n${t.quick}\n\nWhy it works:\n${t.why}\n\nExample:\n${t.example}`);
  }

  function bindTrickClicks() {
    document.addEventListener("click", (e) => {
      const openBtn = e.target.closest("[data-trick-open]");
      const doneBtn = e.target.closest("[data-trick-done]");
      if (openBtn) openTrick(openBtn.getAttribute("data-trick-open"));
      if (doneBtn) {
        const id = doneBtn.getAttribute("data-trick-done");
        const t = TRICKS.find(x => x.id === id);
        if (!t || isTrickLocked(t)) return;
        markTrickLearned(id);
        addXP(18);
        bumpMastery(t.topic, t.diff, true);
        renderTricks();
        renderSkillTree();
        renderDashboard();
        renderHomeProfile();
      }
    });
  }

  function renderSkillTree() {
    const box = $("#skillTree");
    if (!box) return;

    const groups = {};
    TRICKS.forEach(t => {
      groups[t.cat] = groups[t.cat] || [];
      groups[t.cat].push(t);
    });

    box.innerHTML = Object.keys(groups).map(cat => {
      const nodes = groups[cat].map(t => {
        const done = !!PROGRESS.tricks[t.id]?.done;
        const locked = isTrickLocked(t);
        const cls = ["node", done ? "node-done" : "", locked ? "node-locked" : ""].join(" ");
        return `
          <button class="${cls}" data-trick-open="${t.id}" ${locked ? "disabled" : ""} type="button">
            <span class="node-title">${t.title}</span>
            <span class="node-sub">${String(t.diff).toUpperCase()}</span>
          </button>
        `;
      }).join("");

      return `
        <section class="tree-group">
          <div class="tree-title">${cat}</div>
          <div class="tree-nodes">${nodes}</div>
        </section>
      `;
    }).join("");
  }

  /* ---------------- Quiz RNG ---------------- */
  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }
  function mulberry32(a) {
    return function () {
      let t = (a += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeRng(seedString) {
    const seed = xmur3(seedString)();
    return mulberry32(seed);
  }
  function randInt(rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  function rangesForAdaptive(topic, diff) {
    const m = PROGRESS.mastery[topic] ?? 0;
    const scale = 1 + m * 0.5;

    const r = { topic, diff };
    if (topic === "multiplication") {
      const base = diff === "easy" ? [10, 29] : diff === "medium" ? [12, 99] : [40, 99];
      const widen = Math.round((scale - 1) * 18);
      r.a = [clamp(base[0] - widen, 10, 99), clamp(base[1] + widen, 12, 99)];
      r.b = [clamp(base[0] - widen, 10, 99), clamp(base[1] + widen, 12, 99)];
    }
    if (topic === "percent") {
      const baseMax = diff === "easy" ? 120 : diff === "medium" ? 250 : 450;
      const widen = Math.round((scale - 1) * 120);
      r.base = [20, clamp(baseMax + widen, 60, 800)];
      r.pct = diff === "easy"
        ? [5, 10, 20, 25, 50]
        : diff === "medium"
          ? [5,10,12,15,20,25,30,40,50,75]
          : [7,8,9,11,13,17,18,22,27,33,37,42,66];
    }
    if (topic === "squares") {
      const baseMax = diff === "easy" ? 80 : diff === "medium" ? 120 : 160;
      const widen = Math.round((scale - 1) * 30);
      r.n = [12, clamp(baseMax + widen, 40, 220)];
      r.near = diff === "easy" ? [50, 100] : [50, 100, 150];
      r.offset = diff === "easy" ? [-6, 6] : diff === "medium" ? [-9, 9] : [-12, 12];
    }
    if (topic === "fractions") {
      r.maxN = diff === "easy" ? 9 : diff === "medium" ? 12 : 15;
      r.maxD = diff === "easy" ? 10 : diff === "medium" ? 14 : 18;
    }
    if (topic === "algebra") {
      r.p = diff === "easy" ? [1, 9] : diff === "medium" ? [1, 12] : [2, 18];
      r.q = diff === "easy" ? [1, 9] : diff === "medium" ? [1, 12] : [2, 18];
    }
    if (topic === "estimation") {
      r.x = diff === "easy" ? [20, 79] : diff === "medium" ? [40, 99] : [60, 199];
      r.y = diff === "easy" ? [10, 49] : diff === "medium" ? [20, 79] : [30, 149];
    }
    return r;
  }

  function genQuestion(rng, topic, diff) {
    const r = rangesForAdaptive(topic, diff);

    if (topic === "multiplication") {
      const a = randInt(rng, r.a[0], r.a[1]);
      const b = randInt(rng, r.b[0], r.b[1]);
      return {
        topic, diff,
        q: `${a} × ${b}`,
        a: a * b,
        hint1: `Split ${b} into tens + ones.`,
        hint2: `${b} = ${Math.floor(b / 10) * 10} + ${b % 10}`,
        hint3: `${a}×${Math.floor(b/10)*10} + ${a}×${b%10}`
      };
    }

    if (topic === "percent") {
      const base = randInt(rng, r.base[0], r.base[1]);
      const pct = pick(rng, r.pct);
      const ans = Math.round(((pct / 100) * base) * 100) / 100;
      return {
        topic, diff,
        q: `${pct}% of ${base}`,
        a: ans,
        hint1: `Find 10% of ${base}, then build up.`,
        hint2: `10% = ${Math.round(base * 0.1 * 100) / 100}`,
        hint3: `${pct}% = ${pct}/100 → ${base}×${pct}/100`
      };
    }

    if (topic === "squares") {
      const near = pick(rng, r.near);
      const off = randInt(rng, r.offset[0], r.offset[1]);
      const n = clamp(near + off, r.n[0], r.n[1]);
      return {
        topic, diff,
        q: `${n}²`,
        a: n * n,
        hint1: `Use (x±a)² = x² ± 2xa + a²`,
        hint2: `Closest base is ${near}, offset a=${Math.abs(n-near)}`,
        hint3: `${near}² ± 2·${near}·${Math.abs(n-near)} + ${Math.abs(n-near)}²`
      };
    }

    if (topic === "fractions") {
      const a = randInt(rng, 1, r.maxN);
      const b = randInt(rng, 2, r.maxD);
      const c = randInt(rng, 1, r.maxN);
      const d = randInt(rng, 2, r.maxD);
      const left = a * d;
      const right = c * b;
      const ans = left > right ? ">" : left < right ? "<" : "=";
      return {
        topic, diff,
        q: `Compare: ${a}/${b} ___ ${c}/${d}  (type >, <, or =)`,
        a: ans,
        hint1: `Cross multiply: compare ${a}×${d} and ${c}×${b}`,
        hint2: `${a}×${d} = ${left}`,
        hint3: `${c}×${b} = ${right}`
      };
    }

    if (topic === "algebra") {
      const p = randInt(rng, r.p[0], r.p[1]);
      const q = randInt(rng, r.q[0], r.q[1]);
      const b = p + q;
      const c = p * q;
      const ans = `x^2+${b}x+${c}`;
      return {
        topic, diff,
        q: `Expand: (x+${p})(x+${q})  (type as: x^2+bx+c)`,
        a: ans,
        hint1: `Use x²+(p+q)x+pq`,
        hint2: `p+q = ${b}`,
        hint3: `pq = ${c}`
      };
    }

    const x = randInt(rng, r.x[0], r.x[1]);
    const y = randInt(rng, r.y[0], r.y[1]);
    const xr = Math.round(x / 10) * 10;
    const yr = Math.round(y / 10) * 10;
    return {
      topic: "estimation", diff,
      q: `Estimate: ${x} × ${y} (round to nearest 10 first)`,
      a: xr * yr,
      hint1: `Round ${x}→${xr} and ${y}→${yr}`,
      hint2: `Multiply ${xr}×${yr}`,
      hint3: `Answer: ${xr * yr}`
    };
  }

  /* ---------------- Quiz State ---------------- */
  const QUIZ = {
    questions: [],
    i: 0,
    score: 0,
    streak: 0,
    maxStreak: 0,
    correct: 0,
    wrong: 0,
    skipped: 0,
    startTs: 0,
    useTimer: false,
    perQSeconds: 15,
    t: 0,
    timerId: null,
    isDaily: false,
    isWeekly: false,
    isWarmup: false,
    topic: "multiplication",
    diff: "medium",
    count: 10,
    rng: Math.random,
    hintUsed: 0,
    mistakeBuckets: {}
  };

  function setQuizScreen(which) {
    $("#quizStart")?.classList.add("hidden");
    $("#quizPlay")?.classList.add("hidden");
    $("#quizResults")?.classList.add("hidden");
    $(which)?.classList.remove("hidden");
  }

  function setFeedback(msg, type = null) {
    const fb = $("#feedback");
    if (!fb) return;
    fb.classList.remove("good", "bad", "warn");
    if (type) fb.classList.add(type);
    fb.textContent = msg;
  }

  function stopTimer() {
    if (QUIZ.timerId) clearInterval(QUIZ.timerId);
    QUIZ.timerId = null;
  }
  function startTimer() {
    stopTimer();
    QUIZ.t = QUIZ.perQSeconds;
    const timeLeftEl = $("#timeLeft");
    if (timeLeftEl) timeLeftEl.textContent = String(QUIZ.t);

    QUIZ.timerId = setInterval(() => {
      QUIZ.t -= 1;
      if (timeLeftEl) timeLeftEl.textContent = String(Math.max(0, QUIZ.t));
      if (soundOn && QUIZ.t > 0 && QUIZ.t <= 3) SFX.tick();
      if (QUIZ.t <= 0) {
        stopTimer();
        markSkipped("⏱ Time’s up — skipped!");
      }
    }, 1000);
  }

  function updateTopUI() {
    $("#score").textContent = String(QUIZ.score);
    $("#streak").textContent = String(QUIZ.streak);
    $("#maxStreak").textContent = String(QUIZ.maxStreak);
    $("#qIndex").textContent = String(QUIZ.i + 1);
    $("#qTotal").textContent = String(QUIZ.questions.length);

    const bar = $("#progressBar");
    if (bar) {
      const pct = (QUIZ.i / Math.max(1, QUIZ.questions.length)) * 100;
      bar.style.width = `${pct}%`;
    }
    $("#timePill").style.display = QUIZ.useTimer ? "inline-flex" : "none";
  }

  function addScore(basePoints) {
    const mult =
      QUIZ.streak >= 10 ? 2.0 :
      QUIZ.streak >= 5 ? 1.5 :
      QUIZ.streak >= 3 ? 1.2 : 1.0;
    QUIZ.score = Math.max(0, QUIZ.score + Math.round(basePoints * mult));
  }

  function parseNumber(val) {
    const txt = (val || "").replace(/,/g, "").trim();
    if (txt === "") return null;
    const n = Number(txt);
    return Number.isFinite(n) ? n : null;
  }

  function normalizeAnswer(topic, raw) {
    const txt = (raw || "").trim();
    if (topic === "fractions") return txt;
    if (topic === "algebra") return txt.replace(/\s+/g, "");
    return parseNumber(txt);
  }

  function renderQuestion() {
    updateTopUI();
    QUIZ.hintUsed = 0;

    const q = QUIZ.questions[QUIZ.i];
    $("#questionText").textContent = q.q;

    const input = $("#answerInput");
    input.value = "";
    input.focus();

    setFeedback("Type your answer and press Submit ✅");

    $("#hint1").disabled = false;
    $("#hint2").disabled = true;
    $("#hint3").disabled = true;

    if (QUIZ.useTimer) startTimer();
    else stopTimer();
  }

  function nextQuestion() {
    QUIZ.i += 1;
    const bar = $("#progressBar");
    if (bar) bar.style.width = `${(QUIZ.i / Math.max(1, QUIZ.questions.length)) * 100}%`;
    if (QUIZ.i >= QUIZ.questions.length) finishQuiz();
    else renderQuestion();
  }

  function markSkipped(msg = "Skipped.") {
    stopTimer();
    const q = QUIZ.questions[QUIZ.i];
    q.status = "skipped";
    q.user = null;

    QUIZ.skipped += 1;
    PROGRESS.totals.skipped += 1;
    PROGRESS.totals.questions += 1;

    QUIZ.streak = 0;
    addScore(-1);

    setFeedback(msg, "warn");
    if (soundOn) SFX.skip();

    saveAll();
    setTimeout(nextQuestion, 350);
  }

  function checkAnswer() {
    stopTimer();
    const q = QUIZ.questions[QUIZ.i];
    const userRaw = $("#answerInput").value;
    const user = normalizeAnswer(q.topic, userRaw);

    if (user === null || user === "") {
      setFeedback("Please type a valid answer 👀", "warn");
      if (QUIZ.useTimer) startTimer();
      return;
    }

    q.user = user;
    PROGRESS.totals.questions += 1;

    const ok = (typeof q.a === "number")
      ? Math.abs(Number(user) - q.a) <= 0.01
      : String(user) === String(q.a);

    if (ok) {
      q.status = "correct";
      QUIZ.correct += 1;
      PROGRESS.totals.correct += 1;

      QUIZ.streak += 1;
      QUIZ.maxStreak = Math.max(QUIZ.maxStreak, QUIZ.streak);

      const speedBonus = (QUIZ.useTimer && QUIZ.t >= Math.ceil(QUIZ.perQSeconds * 0.6)) ? 4 : 0;
      const hintPenalty = QUIZ.hintUsed ? (QUIZ.hintUsed * 2) : 0;
      addScore(10 + speedBonus - hintPenalty);

      bumpMastery(q.topic, q.diff, true);

      setFeedback("✅ Correct!", "good");
      if (soundOn) SFX.correct();
    } else {
      q.status = "wrong";
      QUIZ.wrong += 1;
      PROGRESS.totals.wrong += 1;

      QUIZ.streak = 0;
      addScore(-2);

      PROGRESS.mistakes[q.topic] = (PROGRESS.mistakes[q.topic] || 0) + 1;
      QUIZ.mistakeBuckets[q.topic] = (QUIZ.mistakeBuckets[q.topic] || 0) + 1;

      bumpMastery(q.topic, q.diff, false);

      setFeedback(`❌ Not quite. Correct: ${q.a}`, "bad");
      if (soundOn) SFX.wrong();
    }

    saveAll();
    setTimeout(nextQuestion, 600);
  }

  function showHint(n) {
    const q = QUIZ.questions[QUIZ.i];
    if (!q) return;

    if (n === 1 && q.hint1) {
      setFeedback(`Hint 1: ${q.hint1}`, "warn");
      QUIZ.hintUsed = Math.max(QUIZ.hintUsed, 1);
      $("#hint1").disabled = true;
      $("#hint2").disabled = false;
    }
    if (n === 2 && q.hint2) {
      setFeedback(`Hint 2: ${q.hint2}`, "warn");
      QUIZ.hintUsed = Math.max(QUIZ.hintUsed, 2);
      $("#hint2").disabled = true;
      $("#hint3").disabled = false;
    }
    if (n === 3 && q.hint3) {
      setFeedback(`Hint 3: ${q.hint3}`, "warn");
      QUIZ.hintUsed = Math.max(QUIZ.hintUsed, 3);
      $("#hint3").disabled = true;
    }
  }

  function computeRunBadges(accuracy) {
    const list = [];
    if (accuracy === 100 && QUIZ.skipped === 0) list.push(["perfect_round", "Perfect Round 🥇"]);
    if (QUIZ.maxStreak >= 5) list.push(["streak_beast", "Streak Beast 🔥"]);
    if (QUIZ.useTimer && accuracy >= 80) list.push(["speedster", "Speedster ⏱️"]);
    if (QUIZ.isWarmup) list.push(["warmup_finisher", "Warm-up Finisher ✅"]);
    if (QUIZ.isDaily && accuracy >= 70) list.push(["daily_challenger", "Daily Challenger 📅"]);
    if (QUIZ.isWeekly && accuracy >= 70) list.push(["weekly_warrior", "Weekly Warrior 🗓️"]);
    if (QUIZ.score >= 150) list.push(["high_score", "High Score 🚀"]);
    return list;
  }

  function recommendTricks(topic) {
    return TRICKS
      .filter(t => t.topic === topic)
      .sort((a, b) => (PROGRESS.tricks[a.id]?.done ? 1 : 0) - (PROGRESS.tricks[b.id]?.done ? 1 : 0))
      .slice(0, 6);
  }

  function startQuiz({ daily = false, weekly = false, warmup = false } = {}) {
    QUIZ.topic = $("#qMode").value;
    QUIZ.diff = $("#qDiff").value;
    QUIZ.count = warmup ? 3 : parseInt($("#qCount").value, 10);
    QUIZ.perQSeconds = parseInt($("#qTime").value || "15", 10);

    QUIZ.useTimer = $("#timerToggle").getAttribute("aria-pressed") === "true";
    QUIZ.isDaily = !!daily;
    QUIZ.isWeekly = !!weekly;
    QUIZ.isWarmup = !!warmup;

    const seed =
      daily ? `${nowISODate()}|${QUIZ.topic}|${QUIZ.diff}|${QUIZ.count}` :
      weekly ? `${weekKey()}|${QUIZ.topic}|${QUIZ.diff}|${QUIZ.count}` :
      null;

    QUIZ.rng = seed ? makeRng(seed) : Math.random;

    QUIZ.questions = Array.from({ length: QUIZ.count }, () => {
      const q = genQuestion(QUIZ.rng, QUIZ.topic, QUIZ.diff);
      return { ...q, user: null, status: "unanswered" };
    });

    QUIZ.i = 0;
    QUIZ.score = 0;
    QUIZ.streak = 0;
    QUIZ.maxStreak = 0;
    QUIZ.correct = 0;
    QUIZ.wrong = 0;
    QUIZ.skipped = 0;
    QUIZ.hintUsed = 0;
    QUIZ.mistakeBuckets = {};
    QUIZ.startTs = Date.now();

    if (soundOn) ensureAudio();
    if (soundOn) SFX.start();

    setQuizScreen("#quizPlay");
    renderQuestion();
  }

  function finishQuiz() {
    stopTimer();
    setQuizScreen("#quizResults");
    if (soundOn) SFX.finish();

    const total = QUIZ.questions.length || 1;
    const accuracy = Math.round((QUIZ.correct / total) * 100);

    const timeSpent = Math.round((Date.now() - QUIZ.startTs) / 1000);
    PROGRESS.totals.timeSpentSec += timeSpent;
    PROGRESS.totals.quizzes += 1;

    updateStreak();
    addXP(25 + Math.round(accuracy * 0.4));

    const runBadges = computeRunBadges(accuracy);
    runBadges.forEach(([id, label]) => earnBadge(id, label));

    $("#finalScore").textContent = String(QUIZ.score);
    $("#finalCorrect").textContent = String(QUIZ.correct);
    $("#finalSkipped").textContent = String(QUIZ.skipped);

    const tag = QUIZ.isWarmup ? " • Warm-up" : QUIZ.isDaily ? " • Daily" : QUIZ.isWeekly ? " • Weekly" : "";
    $("#resultsLine").textContent = `Accuracy: ${accuracy}% • ${QUIZ.topic} • ${QUIZ.diff}${tag}`;

    const earned = $("#earnedBadges");
    earned.innerHTML = "";
    if (!runBadges.length) earned.innerHTML = `<div class="earn-pill">No badges this round — run it back 😤</div>`;
    else runBadges.forEach(([_, label]) => {
      const d = document.createElement("div");
      d.className = "earn-pill";
      d.textContent = label;
      earned.appendChild(d);
    });

    const weakTopic = Object.entries(QUIZ.mistakeBuckets).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const recBox = $("#resultsRecs");
    if (weakTopic) {
      const recs = recommendTricks(weakTopic);
      recBox.innerHTML = `
        <div class="dash-line"><b>Personalized next step:</b> focus on <b>${weakTopic}</b></div>
        <div class="dash-rec">
          ${recs.map(t => `<button class="btn tiny ghost" data-trick-open="${t.id}" type="button">${t.title}</button>`).join("")}
        </div>
      `;
    } else {
      recBox.innerHTML = `<div class="muted">Nice balance — no single weak area 👏</div>`;
    }

    const reviewList = $("#reviewList");
    reviewList.innerHTML = "";
    QUIZ.questions.forEach((q, idx) => {
      const userText = q.user === null ? "—" : q.user;
      const div = document.createElement("div");
      div.className = "review-item";
      div.innerHTML = `
        <div><b>Q${idx + 1}:</b> ${q.q}</div>
        <div class="small">Your: ${userText} • Correct: ${q.a} • ${q.status}</div>
      `;
      reviewList.appendChild(div);
    });

    $("#shareSub").textContent = `${QUIZ.topic} • ${QUIZ.diff}`;
    $("#shareScore").textContent = String(QUIZ.score);
    $("#shareAcc").textContent = `${accuracy}%`;
    $("#shareMaxStreak").textContent = String(QUIZ.maxStreak);

    renderDashboard();
    renderHomeProfile();
    renderTricks();
    renderSkillTree();
    renderBadgeWall();
  }

  async function copyShareText() {
    const total = QUIZ.questions.length || 1;
    const acc = Math.round((QUIZ.correct / total) * 100);
    const tag = QUIZ.isWarmup ? "Warm-up" : QUIZ.isDaily ? "Daily" : QUIZ.isWeekly ? "Weekly" : "Quiz";
    const text =
`Quick Trick Math — ${tag}
Topic: ${QUIZ.topic}
Difficulty: ${QUIZ.diff}
Score: ${QUIZ.score}
Accuracy: ${acc}%
Max Streak: ${QUIZ.maxStreak}
Date: ${nowISODate()}`;

    try {
      await navigator.clipboard.writeText(text);
      toast("Copied share text ✅");
      beep(880, 0.05, "sine", 0.04);
    } catch {
      alert(text);
    }
  }

  /* ---------------- Dashboard ---------------- */
  function renderDashboard() {
    const dash = $("#dashboard");
    if (!dash) return;

    const totals = PROGRESS.totals;
    const practiced = totals.questions > 0;
    const accuracy = practiced ? Math.round((totals.correct / totals.questions) * 100) : 0;

    const weak = practiced
      ? Object.entries(PROGRESS.mistakes).sort((a, b) => b[1] - a[1])[0]?.[0]
      : null;

    const recs = practiced && weak ? recommendTricks(weak) : [];

    dash.innerHTML = `
      <div class="dash-grid">
        <div class="dash-card">
          <div class="dash-title">Practice Summary</div>
          <div class="dash-line">Quizzes: <b>${totals.quizzes}</b></div>
          <div class="dash-line">Questions: <b>${totals.questions}</b></div>
          <div class="dash-line">Correct/Wrong/Skipped: <b>${totals.correct}/${totals.wrong}/${totals.skipped}</b></div>
          <div class="dash-line">Accuracy: <b>${practiced ? accuracy + "%" : "—"}</b></div>
          <div class="dash-line">Time practiced: <b>${Math.round(totals.timeSpentSec / 60)}</b> min</div>
        </div>

        <div class="dash-card">
          <div class="dash-title">Profile</div>
          <div class="dash-line">Level: <b>${PROFILE.level}</b></div>
          <div class="dash-line">Title: <b>${PROFILE.title}</b></div>
          <div class="dash-line">XP: <b>${PROFILE.xp}</b></div>
          <div class="dash-line">Streak: <b>${PROFILE.streakDays}</b> day(s)</div>
        </div>

        <div class="dash-card">
          <div class="dash-title">Personalized Focus</div>
          ${
            practiced
              ? `
                <div class="dash-line">Weak spot: <b>${weak}</b></div>
                <div class="dash-rec">
                  ${recs.map(t => `<button class="btn tiny ghost" data-trick-open="${t.id}" type="button">${t.title}</button>`).join("")}
                </div>
              `
              : `
                <div class="muted">
                  Start practicing to generate your personalized report.
                  Everything begins at <b>0/0</b>.
                </div>
              `
          }
        </div>

        <div class="dash-card" style="grid-column:1/-1;">
          <div class="dash-title">Mastery</div>
          ${Object.entries(PROGRESS.mastery).map(([k, v]) => {
            const pct = practiced ? Math.round(v * 100) : 0;
            return `
              <div class="mastery-row">
                <span>${k}</span><b>${pct}%</b>
              </div>
              <div class="meter"><div style="width:${pct}%"></div></div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  /* ---------------- Badge Wall ---------------- */
  function renderBadgeWall() {
    const wall = $("#badgeWall");
    if (!wall) return;

    wall.innerHTML = ALL_BADGES.map(b => {
      const earned = !!PROFILE.badges[b.id];
      const statusClass = earned ? "earned" : "locked";
      const statusText = earned ? "Earned" : "Locked";
      const when = earned ? new Date(PROFILE.badges[b.id].earnedAt).toLocaleString() : "";
      const times = earned ? (PROFILE.badges[b.id].count || 1) : 0;

      return `
        <div class="badgeCard">
          <div class="badgeTop">
            <div class="badgeName">${b.label}</div>
            <div class="badgeStatus ${statusClass}">${statusText}</div>
          </div>
          <div class="muted" style="margin-top:6px;">${b.desc}</div>
          ${
            earned
              ? `<div class="muted" style="margin-top:8px;">First earned: ${when}<br/>Times earned: ${times}</div>`
              : ``
          }
        </div>
      `;
    }).join("");
  }

  /* ---------------- Home Profile ---------------- */
  function renderHomeProfile() {
    $("#profileLevel").textContent = String(PROFILE.level);
    $("#profileTitle").textContent = PROFILE.title;
    $("#profileXP").textContent = String(PROFILE.xp);
    $("#profileStreak").textContent = String(PROFILE.streakDays);
  }

  /* ---------------- Tabs ---------------- */
  function switchTab(name){
    $$(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
    $$(".panel").forEach(p => p.classList.remove("active"));
    $(`#tab-${name}`)?.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initTabs(){
    $$(".tab").forEach(btn => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
    $("#goTricks")?.addEventListener("click", () => switchTab("tricks"));
    $("#goQuiz")?.addEventListener("click", () => switchTab("quiz"));

    $("#homeOpenTricks")?.addEventListener("click", () => switchTab("tricks"));
    $("#homeOpenQuiz")?.addEventListener("click", () => switchTab("quiz"));
    $("#homeOpenProgress")?.addEventListener("click", () => switchTab("progress"));
  }

  /* ---------------- Quiz Controls ---------------- */
  function ensureQuizTopicDropdown() {
    const sel = $("#qMode");
    if (!sel) return;
    sel.innerHTML = QUIZ_TOPICS.map(t => `<option value="${t.value}">${t.label}</option>`).join("");
  }

  function initQuizControls(){
    $("#timerToggle")?.addEventListener("click", () => {
      const btn = $("#timerToggle");
      const pressed = btn.getAttribute("aria-pressed") === "true";
      const next = !pressed;
      btn.setAttribute("aria-pressed", String(next));
      btn.querySelector(".toggle-text").textContent = next ? "On" : "Off";
      $("#timeWrap").classList.toggle("hidden", !next);
    });

    $("#startQuiz")?.addEventListener("click", () => startQuiz({}));
    $("#tryDaily")?.addEventListener("click", () => startQuiz({ daily:true }));
    $("#tryWeekly")?.addEventListener("click", () => startQuiz({ weekly:true }));
    $("#startWarmup")?.addEventListener("click", () => startQuiz({ warmup:true }));

    $("#startWarmupHome")?.addEventListener("click", () => { switchTab("quiz"); startQuiz({ warmup:true }); });

    $("#submitAnswer")?.addEventListener("click", checkAnswer);
    $("#answerInput")?.addEventListener("keydown", (e) => { if (e.key === "Enter") checkAnswer(); });
    $("#skip")?.addEventListener("click", () => markSkipped("⏭ Skipped!"));
    $("#endQuiz")?.addEventListener("click", finishQuiz);

    $("#hint1")?.addEventListener("click", () => showHint(1));
    $("#hint2")?.addEventListener("click", () => showHint(2));
    $("#hint3")?.addEventListener("click", () => showHint(3));

    $("#playAgain")?.addEventListener("click", () => startQuiz({ daily: QUIZ.isDaily, weekly: QUIZ.isWeekly, warmup: QUIZ.isWarmup }));
    $("#backToStart")?.addEventListener("click", () => { stopTimer(); setQuizScreen("#quizStart"); });
    $("#copyShare")?.addEventListener("click", copyShareText);
  }

  /* ---------------- Reset ---------------- */
  function resetAllData(){
    STORE.del(KEYS.profile);
    STORE.del(KEYS.progress);
    PROFILE = defaultProfile();
    PROGRESS = defaultProgress();
    saveAll();
    toast("Reset complete ✅");
    renderHomeProfile();
    renderTricks();
    renderSkillTree();
    renderDashboard();
    renderBadgeWall();
    setQuizScreen("#quizStart");
  }

  /* ---------------- INIT ---------------- */
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initSound();
    initTabs();

    ensureQuizTopicDropdown();
    setQuizScreen("#quizStart");

    initTrickFilters();
    bindTrickClicks();

    renderTricks();
    renderSkillTree();
    renderDashboard();
    renderHomeProfile();
    renderBadgeWall();

    initQuizControls();

    $("#resetAll")?.addEventListener("click", resetAllData);
  });
})();

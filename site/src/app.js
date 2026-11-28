import "./style.css";

/* =========================================================================
   Helpers
   ========================================================================= */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const fmt = (n) => new Intl.NumberFormat("en-IN").format(n);
const pct = (n) => (n % 1 === 0 ? n.toFixed(0) : n.toFixed(2));

const YEAR_ORDER = ["2025-26", "2024-25", "2023-24"];

const CATS = [
  { id: "OPEN", label: "OPEN — Open category", g: "GOPEN", l: "LOPEN" },
  { id: "OBC", label: "OBC", g: "GOBC", l: "LOBC" },
  { id: "SC", label: "SC — Scheduled Caste", g: "GSC", l: "LSC" },
  { id: "ST", label: "ST — Scheduled Tribe", g: "GST", l: "LST" },
  { id: "NTA", label: "VJ / DT (NT-A)", g: "GNTA", l: "LNTA" },
  { id: "NTB", label: "NT-B", g: "GNTB", l: "LNTB" },
  { id: "NTC", label: "NT-C", g: "GNTC", l: "LNTC" },
  { id: "NTD", label: "NT-D", g: "GNTD", l: "LNTD" },
  { id: "SEBC", label: "SEBC", g: "GSEBC", l: "LSEBC" },
  { id: "EWS", label: "EWS — Economically Weaker Section", g: "EWS", l: "EWS" },
];

const CAT_LABEL = {
  GOPEN: "OPEN", LOPEN: "OPEN · Ladies", GSC: "SC", LSC: "SC · Ladies",
  GST: "ST", LST: "ST · Ladies", GNTA: "VJ/DT (NT-A)", LNTA: "VJ/DT · Ladies",
  GNTB: "NT-B", LNTB: "NT-B · Ladies", GNTC: "NT-C", LNTC: "NT-C · Ladies",
  GNTD: "NT-D", LNTD: "NT-D · Ladies", GOBC: "OBC", LOBC: "OBC · Ladies",
  GSEBC: "SEBC", LSEBC: "SEBC · Ladies", EWS: "EWS", GEWS: "EWS", MI: "Minority",
  "PWD-O": "PWD OPEN", "PWD-SC": "PWD SC", "PWD-ST": "PWD ST",
  "PWDR-O": "PWD Reserved", "DEF-O": "Defence", "DEFR-O": "Defence Reserved",
};

const GROUPS = [
  { id: "all", label: "All branches", re: /.*/ },
  { id: "cse", label: "Computer / IT / AI", re: /(computer|information technology|artificial intelligence|data science|cyber|software|machine learning|internet of things|\bAI\b|blockchain|cloud)/i },
  { id: "entc", label: "Electronics / E&TC", re: /(electronics|telecommunication|instrumentation|vlsi|embedded)/i },
  { id: "elec", label: "Electrical", re: /(electrical)/i },
  { id: "mech", label: "Mechanical / Auto", re: /(mechanical|automobile|automotive|mechatronic|production|industrial)/i },
  { id: "civil", label: "Civil / Construction", re: /(civil|construction|environmental)/i },
  { id: "chem", label: "Chemical / Biotech", re: /(chemical|biotech|bio(?![a-z])|bio-|food|polymer|plastic|petro|paint|pharma)/i },
  { id: "other", label: "Other", re: /^$/ },
];

const TYPE_LABEL = { Government: "Government", Aided: "Aided", Unaided: "Unaided", University: "University" };
const TYPE_TAG = { Government: "govt", Aided: "aided", Unaided: "", University: "univ" };

const typeTag = (t) => TYPE_TAG[t] || "";

/* =========================================================================
   State
   ========================================================================= */
const state = {
  data: null,
  rounds: [],
  districts: [],
  myCat: "OPEN",
  myGender: "M",
  myPct: 78,
  predRound: "2025-C2",
  predGroup: "all",
  predDistrict: "all",
  predTypes: new Set(),
  predShown: 18,
  predResults: [],

  eCat: "GOPEN",
  eYear: "2025-26",
  eGroup: "all",
  eType: "all",
  eDistrict: "all",
  eSearch: "",
  eSort: "high",
  ePage: 1,
  ePerPage: 30,
  eRows: [],

  cType: "all",
  cDistrict: "all",
  cSearch: "",
  cShown: 18,
  cRows: [],
};

/* =========================================================================
   Boot
   ========================================================================= */
init();

async function init() {
  setupNav();
  setupReveal();
  try {
    const res = await fetch("./data/colleges.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    hydrate(data);
    buildStaticUI();
    bindHero();
    bindPredictor();
    bindExplorer();
    bindDirectory();
    bindModal();
    renderHeroStats();
    renderTicker();
    renderPredictor();
    renderExplorer();
    renderDirectory();
    renderDataNote();
    animateStats();
  } catch (err) {
    console.error(err);
    $("#predResults").innerHTML =
      `<div class="empty-state">Could not load the cutoff data.<br /><small>${err.message}</small></div>`;
    $("#dataNote").textContent = "Cutoff data could not be loaded in this browser session.";
  }
}

/* =========================================================================
   Data hydration
   ========================================================================= */
function hydrate(data) {
  state.data = data;
  state.rounds = data.meta.rounds;

  data.institutes.forEach((inst, i) => {
    inst.idx = i;
    inst.branches = [];
    inst.best = 0;
    inst.topBranch = "";
  });

  data.courses.forEach((c, i) => {
    const inst = data.institutes[c.inst];
    if (!inst) return;
    c.idx = i;
    c.instRef = inst;
    c.group = groupOf(c.course).id;
    inst.branches.push(c);
    for (const rk of Object.keys(c.rounds)) {
      const v = c.rounds[rk].GOPEN;
      if (v && v[1] > inst.best) {
        inst.best = v[1];
        inst.topBranch = c.course;
      }
    }
  });

  data.institutes = data.institutes.filter((i) => i.branches.length);
  data.institutes.forEach((i, n) => (i.idx = n));
  data.courses = data.courses.filter((c) => c.instRef && c.instRef.branches);

  state.districts = [...new Set(data.institutes.map((i) => i.district).filter((d) => d !== "Maharashtra"))].sort();
  state.otherDistricts = data.institutes.filter((i) => i.district === "Maharashtra").length;
  state.predRound = data.meta.rounds.find((r) => r.key === "2025-C2")?.key || data.meta.rounds[0].key;
  // newest round first, used when a course has no cutoff in the selected round
  state.fallbackOrder = [...data.meta.rounds]
    .sort((a, b) => b.year.localeCompare(a.year) || b.key.localeCompare(a.key))
    .map((r) => r.key);
  state.eYear = data.meta.rounds[0].year;
}

function groupOf(name) {
  for (const g of GROUPS) {
    if (g.id === "all" || g.id === "other") continue;
    if (g.re.test(name)) return g;
  }
  return GROUPS[GROUPS.length - 1];
}

function codesFor(catId, gender) {
  const cat = CATS.find((c) => c.id === catId) || CATS[0];
  const set = new Set(["GOPEN"]);
  if (cat.g) set.add(cat.g);
  if (gender === "F") {
    set.add("LOPEN");
    if (cat.l) set.add(cat.l);
  }
  return set;
}

/** lowest closing percentage among the seat codes the candidate is eligible for */
function bestFor(course, roundKey, codeSet) {
  const round = course.rounds[roundKey];
  if (!round) return null;
  let best = null;
  for (const code of codeSet) {
    const v = round[code];
    if (v && (!best || v[1] < best[1])) best = [v[0], v[1], code];
  }
  return best;
}

function bestAnyRound(course, codeSet) {
  const order = [state.predRound, ...state.fallbackOrder.filter((r) => r !== state.predRound)];
  for (const rk of order) {
    const v = bestFor(course, rk, codeSet);
    if (v) return { ...{ pct: v[1], merit: v[0], code: v[2] }, round: rk };
  }
  return null;
}

function roundValue(course, roundKey, code) {
  const r = course.rounds[roundKey];
  return r && r[code] ? r[code] : null;
}

/* =========================================================================
   Chance model
   ========================================================================= */
function chanceOf(delta) {
  if (delta >= 4) return { cls: "safe", label: "Very likely", tone: "#34d399" };
  if (delta >= 0.5) return { cls: "likely", label: "Likely", tone: "#a3e635" };
  if (delta >= -1.5) return { cls: "border", label: "Borderline", tone: "#fbbf24" };
  if (delta >= -4) return { cls: "tough", label: "Tough", tone: "#fb923c" };
  return { cls: "no", label: "Unlikely", tone: "#fb7185" };
}

/* =========================================================================
   Nav / reveal / stats
   ========================================================================= */
function setupNav() {
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 10);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const burger = $("#burger");
  const links = $("#navLinks");
  burger.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    burger.setAttribute("aria-expanded", open);
  });
  links.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      links.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
    }
  });
}

function setupReveal() {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px" }
  );
  $$(".reveal").forEach((el) => io.observe(el));
}

function renderHeroStats() {
  const { data } = state;
  const branches = data.courses.length;
  const points = data.courses.reduce(
    (n, c) => n + Object.values(c.rounds).reduce((m, cm) => m + Object.keys(cm).length, 0),
    0
  );
  const cards = [
    { n: data.institutes.length, label: "Colleges & institutes" },
    { n: branches, label: "Branches with cutoffs" },
    { n: points, label: "Cutoff data points" },
    { n: data.meta.rounds.length, label: "Official CAP lists" },
  ];
  $("#heroStats").innerHTML = cards
    .map(
      (c) => `<div class="stat"><b data-count="${c.n}">0</b><span>${c.label}</span></div>`
    )
    .join("");
}

function animateStats() {
  $$("#heroStats b").forEach((el, i) => {
    const target = Number(el.dataset.count);
    const dur = 1100;
    const t0 = performance.now() + i * 90;
    const tick = (t) => {
      const p = Math.max(0, Math.min(1, (t - t0) / dur));
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    // fallback for background/throttled tabs where rAF never runs
    setTimeout(() => {
      if (el.textContent === "0") el.textContent = fmt(target);
    }, 1700);
  });
}

function renderTicker() {
  const names = [...state.data.institutes]
    .filter((i) => i.best > 0)
    .sort((a, b) => b.best - a.best)
    .slice(0, 26)
    .map((i) => i.name.replace(/\s*\([^)]*\)\s*$/, ""));
  const half = names.map((n) => `<span>${escapeHtml(n)}</span>`).join("");
  $("#ticker").innerHTML = half + half;
}

/* =========================================================================
   Hero search
   ========================================================================= */
function bindHero() {
  const input = $("#heroInput");
  const box = $("#heroSuggest");
  const form = $("#heroSearch");

  const close = () => (box.hidden = true);

  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    if (q.length < 2) return close();
    const hits = [];
    for (const inst of state.data.institutes) {
      if (inst.name.toLowerCase().includes(q) || inst.city.toLowerCase().includes(q) || inst.code === q) {
        hits.push({ kind: "college", label: inst.name, sub: `${inst.city} · ${TYPE_LABEL[inst.type]}`, inst });
        if (hits.length >= 5) break;
      }
    }
    for (const c of state.data.courses) {
      if (hits.length >= 7) break;
      if (c.course.toLowerCase().includes(q)) {
        hits.push({ kind: "branch", label: c.course, sub: `${c.instRef.name}`, inst: c.instRef, course: c });
      }
    }
    if (!hits.length) return close();
    box.innerHTML = hits
      .map(
        (h, i) =>
          `<button type="button" data-i="${i}">${escapeHtml(h.label)}<small>${escapeHtml(h.sub)}</small></button>`
      )
      .join("");
    box.hidden = false;
    $$("button", box).forEach((btn, i) => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const h = hits[i];
        close();
        input.value = "";
        if (h.kind === "college") openModal(h.inst.idx);
        else openModal(h.inst.idx, h.course.idx);
      });
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim();
    close();
    if (!q) {
      $("#cSearch").value = "";
      document.getElementById("colleges").scrollIntoView({ behavior: "smooth" });
      return;
    }
    $("#cSearch").value = q;
    state.cSearch = q;
    state.cShown = 18;
    renderDirectory();
    document.getElementById("colleges").scrollIntoView({ behavior: "smooth" });
  });

  document.addEventListener("click", (e) => {
    if (!form.contains(e.target)) close();
  });
}

/* =========================================================================
   Predictor
   ========================================================================= */
function bindPredictor() {
  const num = $("#pPctNum");
  const range = $("#pPct");
  const setPct = (v, from) => {
    const val = Math.max(35, Math.min(100, Number(v) || 35));
    state.myPct = Math.round(val * 100) / 100;
    if (from !== "num") num.value = state.myPct;
    if (from !== "range") range.value = state.myPct;
    range.style.setProperty("--fill", `${((state.myPct - 35) / 65) * 100}%`);
    state.predShown = 18;
    renderPredictor();
  };
  num.addEventListener("input", () => setPct(num.value, "num"));
  num.addEventListener("blur", () => (num.value = state.myPct));
  range.addEventListener("input", () => setPct(range.value, "range"));

  $$("#pGender .seg-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      $$("#pGender .seg-btn").forEach((b) => b.classList.remove("is-on"));
      btn.classList.add("is-on");
      state.myGender = btn.dataset.value;
      state.predShown = 18;
      renderPredictor();
    })
  );

  $("#pCat").addEventListener("change", (e) => {
    state.myCat = e.target.value;
    state.predShown = 18;
    renderPredictor();
  });
  $("#pRound").addEventListener("change", (e) => {
    state.predRound = e.target.value;
    renderPredictor();
  });
  $("#pDistrict").addEventListener("change", (e) => {
    state.predDistrict = e.target.value;
    state.predShown = 18;
    renderPredictor();
  });
  $("#pReset").addEventListener("click", () => {
    state.predGroup = "all";
    state.predTypes = new Set();
    state.predDistrict = "all";
    state.myCat = "OPEN";
    state.myGender = "M";
    state.predRound = state.data.meta.rounds.find((r) => r.key === "2025-C2")?.key || state.data.meta.rounds[0].key;
    $("#pCat").value = "OPEN";
    $("#pDistrict").value = "all";
    $("#pRound").value = state.predRound;
    $$("#pGender .seg-btn").forEach((b, i) => b.classList.toggle("is-on", i === 0));
    buildGroupChips($("#pGroups"), (id) => {
      state.predGroup = id;
      state.predShown = 18;
      renderPredictor();
    }, () => state.predGroup);
    buildTypeChips($("#pTypes"), (set) => {
      state.predTypes = set;
      state.predShown = 18;
      renderPredictor();
    }, () => state.predTypes);
    setPct(78, "reset");
  });
  $("#predMore").addEventListener("click", () => {
    state.predShown += 18;
    renderPredictor(true);
  });
  $("#predResults").addEventListener("click", (e) => {
    const card = e.target.closest(".result");
    if (card) openModal(Number(card.dataset.inst), Number(card.dataset.course));
  });

  // initial paint of the pct slider gradient
  range.style.setProperty("--fill", `${((state.myPct - 35) / 65) * 100}%`);
}

function buildStaticUI() {
  // category select
  $("#pCat").innerHTML = CATS.map((c) => `<option value="${c.id}">${c.label}</option>`).join("");
  $("#pCat").value = state.myCat;

  // round selects
  const roundOpts = state.rounds
    .map((r) => `<option value="${r.key}">${r.label} · ${r.year}</option>`)
    .join("");
  $("#pRound").innerHTML = roundOpts;
  $("#pRound").value = state.predRound;

  // district selects
  const distOpts =
    `<option value="all">All districts</option>` +
    state.districts.map((d) => `<option value="${d}">${d}</option>`).join("");
  $("#pDistrict").innerHTML = distOpts;
  $("#eDistrict").innerHTML = distOpts;
  $("#cDistrict").innerHTML = distOpts;

  // type select (explorer)
  $("#eType").innerHTML =
    `<option value="all">All college types</option>` +
    Object.keys(TYPE_LABEL)
      .map((t) => `<option value="${t}">${TYPE_LABEL[t]}</option>`)
      .join("");

  // sort
  $("#eSort").innerHTML = [
    `<option value="high">Highest cutoff first</option>`,
    `<option value="low">Lowest cutoff first</option>`,
    `<option value="college">College name (A–Z)</option>`,
    `<option value="branch">Branch name (A–Z)</option>`,
  ].join("");

  // explorer categories
  $("#eCat").innerHTML = [
    ["GOPEN", "OPEN — General"],
    ["LOPEN", "OPEN — Ladies"],
    ["GSC", "SC"], ["LSC", "SC — Ladies"],
    ["GST", "ST"], ["LST", "ST — Ladies"],
    ["GNTA", "VJ/DT (NT-A)"], ["LNTA", "VJ/DT — Ladies"],
    ["GNTB", "NT-B"], ["LNTB", "NT-B — Ladies"],
    ["GNTC", "NT-C"], ["LNTC", "NT-C — Ladies"],
    ["GNTD", "NT-D"], ["LNTD", "NT-D — Ladies"],
    ["GOBC", "OBC"], ["LOBC", "OBC — Ladies"],
    ["GSEBC", "SEBC"], ["LSEBC", "SEBC — Ladies"],
    ["EWS", "EWS"],
  ]
    .map(([v, l]) => `<option value="${v}">${l}</option>`)
    .join("");

  buildGroupChips($("#pGroups"), (id) => {
    state.predGroup = id;
    state.predShown = 18;
    renderPredictor();
  }, () => state.predGroup);

  buildTypeChips($("#pTypes"), (set) => {
    state.predTypes = set;
    state.predShown = 18;
    renderPredictor();
  }, () => state.predTypes);

  // explorer year tabs
  const years = YEAR_ORDER.filter((y) => state.rounds.some((r) => r.year === y));
  $("#eYears").innerHTML = years
    .map((y) => `<button type="button" class="chip${y === state.eYear ? " is-on" : ""}" data-y="${y}">${y}</button>`)
    .join("");
  $("#eYears").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.eYear = btn.dataset.y;
    state.ePage = 1;
    $$("#eYears .chip").forEach((c) => c.classList.toggle("is-on", c === btn));
    renderExplorer();
  });

  // explorer groups
  $("#eGroups").innerHTML = GROUPS.map(
    (g) => `<button type="button" class="chip${g.id === "all" ? " is-on" : ""}" data-g="${g.id}">${g.label}</button>`
  ).join("");
  $("#eGroups").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.eGroup = btn.dataset.g;
    state.ePage = 1;
    $$("#eGroups .chip").forEach((c) => c.classList.toggle("is-on", c === btn));
    renderExplorer();
  });

  // college type chips
  $("#cTypes").innerHTML =
    `<button type="button" class="chip is-on" data-t="all">All</button>` +
    Object.keys(TYPE_LABEL)
      .map((t) => `<button type="button" class="chip" data-t="${t}">${TYPE_LABEL[t]}</button>`)
      .join("");
  $("#cTypes").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.cType = btn.dataset.t;
    state.cShown = 18;
    $$("#cTypes .chip").forEach((c) => c.classList.toggle("is-on", c === btn));
    renderDirectory();
  });

  renderPredLegend();
}

function buildGroupChips(container, onChange, getActive) {
  container.innerHTML = GROUPS.map(
    (g) => `<button type="button" class="chip" data-g="${g.id}">${g.label}</button>`
  ).join("");
  container.onclick = (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    onChange(btn.dataset.g);
    paint(container, getActive());
  };
  paint(container, getActive());
  function paint(c, active) {
    $$(".chip", c).forEach((b) => b.classList.toggle("is-on", b.dataset.g === active));
  }
}

function buildTypeChips(container, onChange, getActive) {
  container.innerHTML = Object.keys(TYPE_LABEL)
    .map((t) => `<button type="button" class="chip" data-t="${t}">${TYPE_LABEL[t]}</button>`)
    .join("");
  container.onclick = (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    const set = new Set(getActive());
    if (set.has(btn.dataset.t)) set.delete(btn.dataset.t);
    else set.add(btn.dataset.t);
    onChange(set);
    paint(container, getActive());
  };
  paint(container, getActive());
  function paint(c, active) {
    $$(".chip", c).forEach((b) => b.classList.toggle("is-on", active.has(b.dataset.t)));
  }
}

function renderPredLegend() {
  $("#predLegend").innerHTML = [
    ["#34d399", "Very likely"],
    ["#a3e635", "Likely"],
    ["#fbbf24", "Borderline"],
    ["#fb923c", "Tough"],
    ["#fb7185", "Unlikely"],
  ]
    .map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`)
    .join("");
}

function renderPredictor(appendOnly = false) {
  if (!state.data) return;
  const codes = codesFor(state.myCat, state.myGender);
  const roundMeta = state.rounds.find((r) => r.key === state.predRound);
  const list = [];

  for (const c of state.data.courses) {
    const inst = c.instRef;
    if (!inst) continue;
    if (state.predDistrict && state.predDistrict !== "all" && inst.district !== state.predDistrict) continue;
    if (state.predGroup !== "all" && c.group !== state.predGroup) continue;
    if (state.predTypes.size && !state.predTypes.has(inst.type)) continue;
    const v = bestAnyRound(c, codes);
    if (!v) continue;
    const delta = state.myPct - v.pct;
    const ch = chanceOf(delta);
    list.push({ course: c, inst, ...v, delta, ch });
  }

  // safe → borderline → tough; higher cutoff first inside each bucket
  const rank = { safe: 0, likely: 1, border: 2, tough: 3, no: 4 };
  list.sort((a, b) => {
    const r = rank[a.ch.cls] - rank[b.ch.cls];
    if (r) return r;
    return b.pct - a.pct;
  });

  state.predResults = list;

  const meta = $("#predMeta");
  const feasible = list.filter((r) => r.ch.cls !== "no").length;
  meta.textContent = list.length
    ? `${feasible} of ${list.length} branch options are within reach · ${roundMeta.label} ${roundMeta.year} basis · ${CATS.find((c) => c.id === state.myCat).label.split(" — ")[0]}${
        state.myGender === "F" ? " · ladies seats included" : ""
      }`
    : "No matching branches for these filters.";

  const visible = list.slice(0, state.predShown);
  const html = visible.map((r, i) => resultCard(r, i)).join("");

  if (appendOnly) {
    $("#predResults").innerHTML = html; // re-render keeps stagger predictable
  } else {
    $("#predResults").innerHTML = html || `<div class="empty-state">Try increasing your percentage, choosing “All branches” or a different district.</div>`;
  }

  $("#predMore").hidden = list.length <= state.predShown;
  if (!list.length) $("#predMore").hidden = true;
}

function resultCard(r, i) {
  const c = r.course;
  const inst = r.inst;
  const fill = Math.max(4, Math.min(100, r.pct));
  const mine = Math.max(4, Math.min(100, state.myPct));
  return `
    <button type="button" class="result" data-inst="${inst.idx}" data-course="${c.idx}"
      style="animation-delay:${Math.min(i * 22, 420)}ms;--tone:${r.ch.tone}">
      <span class="result-rank">${i + 1}</span>
      <span class="result-main">
        <span class="result-name">${escapeHtml(inst.name)}</span>
        <span class="result-meta">
          <span class="branch">${escapeHtml(c.course)}</span>
          <span>·</span><span>${escapeHtml(inst.city)}</span>
          <span class="tag ${typeTag(inst.type)}">${TYPE_LABEL[inst.type]}</span>
          <span class="tag">${escapeHtml(CAT_LABEL[r.code] || r.code)}</span>
        </span>
        <span class="bar"><i style="width:${fill}%"></i><u class="me" style="left:${mine}%"></u></span>
      </span>
      <span class="result-side">
        <span class="cut">${pct(r.pct)}<small>%</small></span>
        <span class="delta">${r.delta >= 0 ? "+" : ""}${r.delta.toFixed(2)} vs you · merit ${fmt(r.merit)}</span>
        <span class="badge ${r.ch.cls}">${r.ch.label}</span>
      </span>
    </button>`;
}

/* =========================================================================
   Cutoff explorer
   ========================================================================= */
function bindExplorer() {
  const search = $("#eSearch");
  let t;
  search.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.eSearch = search.value.trim().toLowerCase();
      state.ePage = 1;
      renderExplorer();
    }, 130);
  });
  $("#eCat").addEventListener("change", (e) => {
    state.eCat = e.target.value;
    state.ePage = 1;
    renderExplorer();
  });
  $("#eDistrict").addEventListener("change", (e) => {
    state.eDistrict = e.target.value;
    state.ePage = 1;
    renderExplorer();
  });
  $("#eType").addEventListener("change", (e) => {
    state.eType = e.target.value;
    state.ePage = 1;
    renderExplorer();
  });
  $("#eSort").addEventListener("change", (e) => {
    state.eSort = e.target.value;
    state.ePage = 1;
    renderExplorer();
  });
  $("#eTableBody").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-inst]");
    if (tr) openModal(Number(tr.dataset.inst), Number(tr.dataset.course));
  });
}

function renderExplorer() {
  if (!state.data) return;
  const q = state.eSearch || "";
  const cat = state.eCat;
  const rounds = state.rounds.filter((r) => r.year === state.eYear);
  const primary = rounds[rounds.length - 1];
  const prevYear = shiftYear(state.eYear);
  const showTrend = !!prevYear;
  const trendPrevKey = prevYear ? `${prevYear.slice(0, 4)}-C1` : null;
  renderExplorerHead(rounds, showTrend);
  renderExplorerNote(rounds, prevYear);
  const rows = [];

  for (const c of state.data.courses) {
    const inst = c.instRef;
    if (!inst) continue;
    if (state.eDistrict && state.eDistrict !== "all" && inst.district !== state.eDistrict) continue;
    if (state.eType !== "all" && inst.type !== state.eType) continue;
    if (state.eGroup !== "all" && c.group !== state.eGroup) continue;
    if (q && !(inst.name.toLowerCase().includes(q) || c.course.toLowerCase().includes(q) || c.choice.includes(q) || inst.city.toLowerCase().includes(q))) continue;
    const vals = rounds.map((r) => roundValue(c, r.key, cat));
    if (!vals.some(Boolean)) continue;
    const tCur = roundValue(c, rounds[0].key, cat);
    const tPrev = trendPrevKey ? roundValue(c, trendPrevKey, cat) : null;
    rows.push({ c, inst, vals, tCur, tPrev });
  }

  const latest = (vals) => [...vals].reverse().filter(Boolean)[0] || [0, 0];
  const sort = state.eSort || "high";
  rows.sort((a, b) => {
    if (sort === "college") return a.inst.name.localeCompare(b.inst.name);
    if (sort === "branch") return a.c.course.localeCompare(b.course);
    const d = latest(b.vals)[1] - latest(a.vals)[1];
    return sort === "low" ? -d : d;
  });

  state.eRows = rows;
  const pages = Math.max(1, Math.ceil(rows.length / state.ePerPage));
  if (state.ePage > pages) state.ePage = pages;
  const start = (state.ePage - 1) * state.ePerPage;
  const slice = rows.slice(start, start + state.ePerPage);

  $("#eTableBody").innerHTML = slice
    .map(
      (r) => `
      <tr data-inst="${r.inst.idx}" data-course="${r.c.idx}">
        <td>
          <div class="t-college">${escapeHtml(r.inst.name)}</div>
          <div class="t-branch">${escapeHtml(r.c.course)} <span class="muted">· ${escapeHtml(String(r.c.choice))}</span></div>
        </td>
        <td class="t-district">${escapeHtml(r.inst.city)}</td>
        ${r.vals
          .map((v) =>
            v
              ? `<td class="num"><span class="val ${valClass(v[1])}">${pct(v[1])}<small>% · ${fmt(v[0])}</small></span></td>`
              : `<td class="num"><span class="val dash">—</span></td>`
          )
          .join("")}
        ${showTrend ? trendCell(r.tCur, r.tPrev) : ""}
      </tr>`
    )
    .join("");

  $("#eCount").textContent = rows.length
    ? `Showing ${fmt(start + 1)}–${fmt(Math.min(start + state.ePerPage, rows.length))} of ${fmt(rows.length)} branches · ${state.eYear}`
    : "No branches match these filters";

  renderPager($("#ePager"), state.ePage, pages, (p) => {
    state.ePage = p;
    renderExplorer();
    document.getElementById("cutoffs").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function shiftYear(year) {
  const i = YEAR_ORDER.indexOf(year);
  return i >= 0 && i < YEAR_ORDER.length - 1 ? YEAR_ORDER[i + 1] : null;
}

function shortRound(r) {
  const n = r.label.replace("CAP Round ", "");
  return `CAP ${n} ’${r.year.slice(2, 4)}`;
}

function renderExplorerHead(rounds, showTrend) {
  $("#eHead").innerHTML =
    `<th class="th-college">College &amp; branch</th><th>District</th>` +
    rounds.map((r) => `<th class="num">${shortRound(r)}</th>`).join("") +
    (showTrend
      ? `<th class="num" title="Change in the CAP Round I closing percentage versus the previous year">CAP I trend</th>`
      : "");
}

function renderExplorerNote(rounds, prevYear) {
  const el = $("#eNote");
  const base =
    `Cells show the closing percentage and merit number of the last admitted candidate in that category. ` +
    `“—” means no seat was filled in that category for that round.`;
  const trend = prevYear ? ` Trend compares CAP Round I ${state.eYear} with CAP Round I ${prevYear}.` : "";
  if (rounds.length < 2) {
    el.innerHTML =
      `<strong>Note:</strong> the State CET Cell has not published a consolidated CAP Round II cutoff list ` +
      `for ${state.eYear}, so only CAP Round I is shown for that year — Round I is complete for every ` +
      `college and category. ${base}`;
  } else {
    el.innerHTML = base + trend;
  }
}

function trendCell(cur, prev) {
  if (!cur) return `<td class="num"><span class="val dash">—</span></td>`;
  if (!prev) return `<td class="num"><span class="trend flat">—</span></td>`;
  const d = cur[1] - prev[1];
  if (Math.abs(d) < 0.05) return `<td class="num"><span class="trend flat">0.00</span></td>`;
  const up = d > 0;
  return `<td class="num"><span class="trend ${up ? "up" : "down"}">${up ? "▲" : "▼"} ${Math.abs(d).toFixed(2)}</span></td>`;
}

function valClass(v) {
  if (v >= 88) return "hi";
  if (v >= 78) return "mid";
  return "lo";
}

function renderPager(el, page, pages, go) {
  if (pages <= 1) {
    el.innerHTML = "";
    return;
  }
  const nums = [];
  const push = (p) => nums.push(p);
  push(1);
  for (let p = page - 1; p <= page + 1; p++) if (p > 1 && p < pages) push(p);
  if (pages > 1) push(pages);
  const uniq = [...new Set(nums)].sort((a, b) => a - b);
  let html = `<button data-p="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Previous">‹</button>`;
  let prev = 0;
  for (const p of uniq) {
    if (p - prev > 1) html += `<button disabled>…</button>`;
    html += `<button class="${p === page ? "is-on" : ""}" data-p="${p}">${p}</button>`;
    prev = p;
  }
  html += `<button data-p="${page + 1}" ${page === pages ? "disabled" : ""} aria-label="Next">›</button>`;
  el.innerHTML = html;
  $$("button[data-p]", el).forEach((b) =>
    b.addEventListener("click", () => {
      const p = Number(b.dataset.p);
      if (p >= 1 && p <= pages && p !== page) go(p);
    })
  );
}

/* =========================================================================
   College directory
   ========================================================================= */
function bindDirectory() {
  const search = $("#cSearch");
  let t;
  search.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.cSearch = search.value.trim().toLowerCase();
      state.cShown = 18;
      renderDirectory();
    }, 130);
  });
  $("#cDistrict").addEventListener("change", (e) => {
    state.cDistrict = e.target.value;
    state.cShown = 18;
    renderDirectory();
  });
  $("#cMore").addEventListener("click", () => {
    state.cShown += 18;
    renderDirectory();
  });
  $("#cGrid").addEventListener("click", (e) => {
    const card = e.target.closest(".college-card");
    if (card) openModal(Number(card.dataset.inst));
  });
}

function renderDirectory() {
  if (!state.data) return;
  const q = state.cSearch || "";
  const rows = state.data.institutes.filter((inst) => {
    if (state.cDistrict && state.cDistrict !== "all" && inst.district !== state.cDistrict) return false;
    if (state.cType !== "all" && inst.type !== state.cType) return false;
    if (q && !(inst.name.toLowerCase().includes(q) || inst.city.toLowerCase().includes(q) || inst.code.includes(q))) return false;
    return true;
  });
  rows.sort((a, b) => b.best - a.best || a.name.localeCompare(b.name));
  state.cRows = rows;
  const slice = rows.slice(0, state.cShown);

  $("#cGrid").innerHTML =
    slice
      .map(
        (inst, i) => `
      <button type="button" class="college-card" data-inst="${inst.idx}" style="animation-delay:${Math.min(i * 18, 360)}ms">
        <span class="cc-top">
          <span class="tag ${typeTag(inst.type)}">${TYPE_LABEL[inst.type]}</span>
          <span class="cc-code">${escapeHtml(inst.code)}</span>
        </span>
        <span>
          <span class="cc-name">${escapeHtml(inst.name)}</span>
          <span class="cc-loc">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10" r="2.4" stroke="currentColor" stroke-width="1.6"/></svg>
            ${escapeHtml(inst.city)}${inst.district !== inst.city ? ` · ${escapeHtml(inst.district)}` : ""}
          </span>
        </span>
        <span class="cc-foot">
          <span class="cc-branches"><b>${inst.branches.length}</b> branches</span>
          <span class="cc-best">
            <span>Best OPEN cutoff</span>
            <b>${inst.best ? pct(inst.best) + "%" : "—"}</b>
          </span>
        </span>
      </button>`
      )
      .join("") || `<div class="empty-state">No colleges match this search.</div>`;

  $("#cMore").hidden = rows.length <= state.cShown;
  $("#cCount").textContent = `Showing ${Math.min(state.cShown, rows.length)} of ${rows.length} colleges${
    state.otherDistricts ? " · district not listed for some institutes" : ""
  }`;
}

/* =========================================================================
   Modal
   ========================================================================= */
let modalRound = "2025-C2";
let modalInst = null;

function bindModal() {
  const modal = $("#modal");
  modal.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-close")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });
  $("#modalBody").addEventListener("click", (e) => {
    const tab = e.target.closest(".m-tab");
    if (tab) {
      modalRound = tab.dataset.r;
      renderModal();
      return;
    }
    const head = e.target.closest(".branch-head");
    if (head) {
      head.closest(".branch-row").classList.toggle("open");
    }
  });
}

function openModal(instIdx, courseIdx) {
  const inst = state.data.institutes[instIdx];
  if (!inst) return;
  modalInst = inst;
  modalRound = state.predRound;
  if (!inst.branches.some((b) => b.rounds[modalRound])) {
    modalRound = state.rounds.find((r) => inst.branches.some((b) => b.rounds[r.key]))?.key || modalRound;
  }
  renderModal(courseIdx);
  const modal = $("#modal");
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => {
    const panel = $(".modal-card");
    panel.scrollTop = 0;
  });
}

function closeModal() {
  $("#modal").hidden = true;
  document.body.style.overflow = "";
  modalInst = null;
}

function renderModal(openCourseIdx) {
  const inst = modalInst;
  if (!inst) return;
  const codes = codesFor(state.myCat, state.myGender);
  const branches = [...inst.branches].sort((a, b) => {
    const av = roundValue(a, modalRound, "GOPEN");
    const bv = roundValue(b, modalRound, "GOPEN");
    return (bv ? bv[1] : -1) - (av ? av[1] : -1) || a.course.localeCompare(b.course);
  });

  const stats = [
    { s: "Branches", b: inst.branches.length },
    { s: "Best OPEN cutoff", b: inst.best ? pct(inst.best) + "%" : "—" },
    { s: "District", b: inst.district },
  ];

  const html = `
    <div class="m-head">
      <h3 id="modalTitle">${escapeHtml(inst.name)}</h3>
      <div class="m-sub">
        <span class="tag ${typeTag(inst.type)}">${TYPE_LABEL[inst.type]}</span>
        <span>Institute code ${escapeHtml(inst.code)}</span><span>·</span>
        <span>${escapeHtml(inst.city)}, ${escapeHtml(inst.district)}</span>
      </div>
      <div class="m-stats">
        ${stats.map((x) => `<div class="m-stat"><span>${x.s}</span><b>${escapeHtml(String(x.b))}</b></div>`).join("")}
      </div>
    </div>
    <div class="m-tabs">
      ${state.rounds
        .map(
          (r) =>
            `<button class="m-tab ${r.key === modalRound ? "is-on" : ""}" data-r="${r.key}">${r.label} · ${r.year}</button>`
        )
        .join("")}
    </div>
    <div class="m-branches">
      ${branches.map((c) => branchRow(c, codes, openCourseIdx)).join("")}
    </div>
    <p class="fineprint">Closing cutoff = percentage of the last candidate admitted in that category. Source: State CET Cell provisional cutoff list, ${escapeHtml(
      state.rounds.find((r) => r.key === modalRound)?.year || ""
    )}.</p>`;

  $("#modalBody").innerHTML = html;

  if (openCourseIdx != null) {
    const el = $(`.branch-row[data-course="${openCourseIdx}"]`);
    if (el) el.classList.add("open");
  }
}

function branchRow(c, codes, openCourseIdx) {
  const gopen = roundValue(c, modalRound, "GOPEN");
  const entry = roundValue(c, modalRound, "LOPEN");
  const round = c.rounds[modalRound] || {};
  const keys = Object.keys(round).sort((a, b) => catRank(a) - catRank(b));
  const open = openCourseIdx === c.idx ? " open" : "";

  return `
    <div class="branch-row${open}" data-course="${c.idx}">
      <button type="button" class="branch-head">
        <span>
          <span class="bh-name">${escapeHtml(c.course)}</span>
          <span class="bh-code">Choice code ${escapeHtml(String(c.choice))}</span>
        </span>
        <span class="bh-right">
          ${gopen ? `<span class="bh-cut">${pct(gopen[1])}%</span>` : `<span class="bh-cut muted">—</span>`}
          <span class="bh-chev">▾</span>
        </span>
      </button>
      <div class="branch-body">
        ${
          keys.length
            ? `<div class="cat-grid">${keys
                .map((k) => {
                  const v = round[k];
                  return `<div class="cat-cell ${codes.has(k) ? "mine" : ""}">
                    <span>${escapeHtml(CAT_LABEL[k] || k)}</span>
                    <b>${pct(v[1])}%</b>
                    <small>merit ${fmt(v[0])}</small>
                  </div>`;
                })
                .join("")}</div>`
            : `<div class="m-empty">No seats were filled in this round for this branch.</div>`
        }
        ${
          entry && entry[1] !== gopen?.[1]
            ? `<p class="fineprint">Ladies OPEN seat closed at ${pct(entry[1])}% (merit ${fmt(entry[0])}).</p>`
            : ""
        }
      </div>
    </div>`;
}

function catRank(code) {
  const order = Object.keys(CAT_LABEL);
  const i = order.indexOf(code);
  return i === -1 ? 99 : i;
}

/* =========================================================================
   Misc
   ========================================================================= */
function renderDataNote() {
  const { meta } = state.data;
  const rounds = meta.rounds.map((r) => `${r.label} ${r.year}`).join(", ");
  $("#dataNote").textContent =
    `Data source: ${meta.source}. Cutoff lists used: ${rounds}. ` +
    `Cutoffs are provisional lists published for ${meta.admission} and are reproduced here for guidance only. ` +
    `CAP Round III / institute-level rounds are published separately by institute; this site does not include them. ` +
    `No cutoff, prediction or ranking here is an admission guarantee — always confirm on the official CET Cell portal before filling your option form.`;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

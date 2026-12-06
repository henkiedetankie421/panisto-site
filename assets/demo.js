// panisto.app: interactive import demo. Everything is canned: no network calls, no backend, no AI.
// The page puts the texts for its language in <script type="application/json" id="demo-i18n">.
(function () {
  "use strict";
  var root = document.getElementById("demo");
  var dataEl = document.getElementById("demo-i18n");
  if (!root || !dataEl) return;
  var T = JSON.parse(dataEl.textContent);
  var lang = ["nl", "de", "es", "fr"].indexOf(document.documentElement.lang) >= 0 ? document.documentElement.lang : "en";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // [en, nl, quantity for base servings, unit, aisle, allergen]
  var RECIPES = {
    reel: {
      url: "instagram.com/reel/crispy-gnocchi-traybake", emoji: "🍅", tile: "#FDE8E4", base: 4, prep: 10, cook: 30, source: "Instagram",
      title: { en: "Crispy gnocchi traybake", nl: "Krokante gnocchi uit de oven", de: "Knusprige Gnocchi vom Blech", es: "Ñoquis crujientes al horno", fr: "Gnocchis croustillants au four" },
      ing: [
        ["gnocchi", "gnocchi", 800, "g", "pantry"], ["cherry tomatoes", "cherrytomaten", 400, "g", "produce"],
        ["red onion", "rode ui", 1, "pc", "produce"], ["courgette", "courgette", 1, "pc", "produce"],
        ["olive oil", "olijfolie", 30, "ml", "pantry"], ["mozzarella", "mozzarella", 125, "g", "dairy", "dairy"],
        ["basil", "basilicum", 10, "g", "produce"],
      ],
    },
    link: {
      url: "example.com/recipes/lemon-chicken-orzo", emoji: "🍋", tile: "#FDF1D8", base: 4, prep: 10, cook: 25, source: "example.com",
      title: { en: "Lemon chicken orzo", nl: "Citroenkip met orzo", de: "Zitronen-Hähnchen mit Orzo", es: "Orzo con pollo al limón", fr: "Orzo au poulet citronné" },
      ing: [
        ["chicken thighs", "kippendijen", 500, "g", "meat"], ["orzo", "orzo", 300, "g", "pantry"],
        ["lemon", "citroen", 1, "pc", "produce"], ["garlic cloves", "teentjes knoflook", 3, "pc", "produce"],
        ["chicken stock", "kippenbouillon", 750, "ml", "pantry"], ["spinach", "spinazie", 150, "g", "produce"],
        ["parmesan", "Parmezaanse kaas", 40, "g", "dairy", "dairy"],
      ],
    },
  };
  // Ingredient names in German, Spanish and French, by their English name.
  var MORE = {
    de: { "gnocchi": "Gnocchi", "cherry tomatoes": "Kirschtomaten", "red onion": "rote Zwiebel", "courgette": "Zucchini", "olive oil": "Olivenöl", "mozzarella": "Mozzarella", "basil": "Basilikum",
      "chicken thighs": "Hähnchenschenkel", "orzo": "Orzo", "lemon": "Zitrone", "garlic cloves": "Knoblauchzehen", "chicken stock": "Hühnerbrühe", "spinach": "Spinat", "parmesan": "Parmesan" },
    es: { "gnocchi": "ñoquis", "cherry tomatoes": "tomates cherry", "red onion": "cebolla morada", "courgette": "calabacín", "olive oil": "aceite de oliva", "mozzarella": "mozzarella", "basil": "albahaca",
      "chicken thighs": "contramuslos de pollo", "orzo": "orzo", "lemon": "limón", "garlic cloves": "dientes de ajo", "chicken stock": "caldo de pollo", "spinach": "espinacas", "parmesan": "parmesano" },
    fr: { "gnocchi": "gnocchis", "cherry tomatoes": "tomates cerises", "red onion": "oignon rouge", "courgette": "courgette", "olive oil": "huile d’olive", "mozzarella": "mozzarella", "basil": "basilic",
      "chicken thighs": "hauts de cuisse de poulet", "orzo": "orzo", "lemon": "citron", "garlic cloves": "gousses d’ail", "chicken stock": "bouillon de volaille", "spinach": "épinards", "parmesan": "parmesan" },
  };
  var nameOf = function (g) { return lang === "nl" ? g[1] : lang === "en" ? g[0] : (MORE[lang][g[0]] || g[0]); };
  var AISLES = ["produce", "meat", "dairy", "pantry"];

  var state = { pick: null, servings: 4, list: [], busy: false };
  var $ = function (sel) { return root.querySelector(sel); };
  var cap = function (x) { return x.charAt(0).toUpperCase() + x.slice(1); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var status = $("[data-status]");
  var input = $("[data-url]");
  var go = $("[data-go]");
  var views = { start: $("[data-view=start]"), reading: $("[data-view=reading]"), recipe: $("[data-view=recipe]"), list: $("[data-view=list]") };

  function show(name) {
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
    root.setAttribute("data-current", name);
  }
  function say(msg) { status.textContent = ""; setTimeout(function () { status.textContent = msg; }, 30); }

  function fmt(q, unit) {
    var n = Math.round(q * 10) / 10;
    if (unit === "g" && n >= 1000) return (Math.round(n / 100) / 10).toLocaleString(lang) + " kg";
    if (unit === "ml" && n >= 1000) return (Math.round(n / 100) / 10).toLocaleString(lang) + " l";
    if (unit === "pc") { var r = Math.round(q * 2) / 2; return r % 1 ? (r >= 1 ? Math.floor(r) : "") + "½" : String(r); }
    return Math.round(n).toLocaleString(lang) + " " + unit;
  }

  // 1. Pick a source: fills the field like a paste would.
  root.querySelectorAll("[data-pick]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (state.busy) return;
      state.pick = b.getAttribute("data-pick");
      root.querySelectorAll("[data-pick]").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
      input.value = "https://" + RECIPES[state.pick].url;
      go.disabled = false;
      say(T.pasted);
    });
  });

  // 2. "Import": a short reading animation, then the recipe.
  go.addEventListener("click", function () {
    if (!state.pick || state.busy) return;
    state.busy = true;
    go.disabled = true;
    show("reading");
    var steps = views.reading.querySelectorAll("li");
    steps.forEach(function (s) { s.className = ""; });
    var i = 0, gap = reduced ? 250 : 750;
    (function next() {
      if (i > 0) steps[i - 1].className = "done";
      if (i < steps.length) { steps[i].className = "now"; say(steps[i].textContent); i++; setTimeout(next, gap); }
      else { state.busy = false; state.servings = RECIPES[state.pick].base; renderRecipe(); show("recipe"); views.recipe.querySelector("h3").focus(); say(T.ready); }
    })();
  });

  // 3. The recipe card, with servings and the allergy check for the demo household.
  function renderRecipe() {
    var r = RECIPES[state.pick];
    var v = views.recipe;
    v.querySelector("[data-emoji]").textContent = r.emoji;
    v.querySelector("[data-emoji]").style.background = r.tile;
    v.querySelector("h3").textContent = r.title[lang];
    v.querySelector("[data-source]").textContent = T.from + " " + r.source;
    v.querySelector("[data-time]").textContent = (r.prep + r.cook) + " min";
    v.querySelector("[data-servings]").textContent = state.servings;
    var ul = v.querySelector("[data-ings]");
    ul.textContent = "";
    var flagged = 0;
    r.ing.forEach(function (g) {
      var li = el("li", g[5] ? "warn" : "");
      li.appendChild(el("span", "qty", fmt(g[2] * state.servings / r.base, g[3])));
      var name = el("span", "nm", cap(nameOf(g)));
      if (g[5]) { flagged++; name.appendChild(el("small", "", T.allergy)); }
      li.appendChild(name);
      ul.appendChild(li);
    });
    v.querySelector("[data-flag]").hidden = !flagged;
    v.querySelector("[data-add]").textContent = T.add.replace("{n}", r.ing.length);
  }
  root.querySelectorAll("[data-step]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.servings = Math.max(1, Math.min(12, state.servings + Number(b.getAttribute("data-step"))));
      renderRecipe();
      say(T.servingsNow.replace("{n}", state.servings));
    });
  });

  // 4. Add to the demo list (amounts merge when the same thing is added twice) and tick things off.
  $("[data-add]").addEventListener("click", function () {
    var r = RECIPES[state.pick];
    r.ing.forEach(function (g) {
      var q = g[2] * state.servings / r.base, name = cap(nameOf(g));
      var have = state.list.filter(function (x) { return x.name === name && x.unit === g[3] && !x.done; })[0];
      if (have) have.q += q; else state.list.push({ name: name, q: q, unit: g[3], aisle: g[4], done: false });
    });
    renderList();
    show("list");
    views.list.querySelector("h3").focus();
    say(T.added.replace("{n}", r.ing.length));
  });
  function renderList() {
    var box = views.list.querySelector("[data-items]");
    box.textContent = "";
    var left = state.list.filter(function (x) { return !x.done; }).length;
    views.list.querySelector("[data-left]").textContent = T.left.replace("{n}", left);
    AISLES.forEach(function (a) {
      var items = state.list.filter(function (x) { return x.aisle === a; });
      if (!items.length) return;
      box.appendChild(el("p", "aisle", T.aisles[a] + " · " + items.length));
      items.forEach(function (x) {
        var lab = el("label", "row" + (x.done ? " done" : ""));
        var cb = el("input"); cb.type = "checkbox"; cb.checked = x.done;
        cb.addEventListener("change", function () { x.done = cb.checked; renderList(); say(cb.checked ? T.ticked.replace("{x}", x.name) : T.unticked.replace("{x}", x.name)); });
        lab.appendChild(cb);
        lab.appendChild(el("span", "box"));
        lab.appendChild(el("span", "nm", x.name));
        lab.appendChild(el("span", "qty", fmt(x.q, x.unit)));
        box.appendChild(lab);
      });
    });
  }

  // Start again (keeps the list, so a second recipe adds to it).
  root.querySelectorAll("[data-again]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.pick = null; input.value = ""; go.disabled = true;
      root.querySelectorAll("[data-pick]").forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
      show("start");
      root.querySelector("[data-pick]").focus();
    });
  });
  $("[data-back]").addEventListener("click", function () { show("recipe"); views.recipe.querySelector("h3").focus(); });

  root.hidden = false;
  var fallback = document.getElementById("demo-fallback");
  if (fallback) fallback.hidden = true;
  show("start");
})();

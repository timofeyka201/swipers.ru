const test = require("node:test");
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, file) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );
const { itemType, typeOfText } = require("../src/lib/item-type.ts");
const {
  emptyTaste,
  learn,
  learnQuery,
  toHint,
} = require("../src/lib/taste.ts");
const { recommend } = require("../src/lib/recommendations.ts");
const { searchCatalog } = require("../src/lib/search.ts");

const card = (id, title, category = "Обувь") => ({
  id: String(id),
  title,
  category,
  group: "Одежда",
  currency: "RUB",
  price: 1000,
  images: ["/p"],
  url: "https://example.com",
  source: "ae",
  tags: [],
  seller: { name: "s" + id },
  attributes: [],
  skus: [],
  reviews: [],
  tiers: [],
});

test("item type comes from the earliest item word in the title", () => {
  assert.equal(
    itemType({ title: "Кроссовки мужские для бега" }),
    "Кроссовки и кеды",
  );
  assert.equal(
    itemType({ title: "Сумка женская через плечо для платья" }),
    "Сумки",
  );
  assert.equal(
    itemType({ title: "Чехол для iPhone 15" }),
    "Чехлы и защита для телефона",
  );
  assert.equal(
    itemType({ title: "Силиконовый ремешок для Apple Watch" }),
    "Ремешки и аксессуары для часов",
  );
  assert.equal(itemType({ title: "Платье для куклы Барби" }), "Платья · кукла");
  assert.equal(typeOfText("красное платье"), "Платья");
});

test("liking items of one type teaches the type, not only the coarse category", () => {
  let t = emptyTaste();
  t = learn(t, card(1, "Кроссовки беговые"), "like");
  t = learn(t, card(2, "Туфли на каблуке"), "dislike");
  assert.equal(t.types["Кроссовки и кеды"], 1.5);
  assert.equal(t.types["Туфли"], -0.4);
});

test("a confirmed search refreshes temporary intent", () => {
  const t = learnQuery(emptyTaste(), "кроссовки найк", 1000);
  assert.equal(t.types["Кроссовки и кеды"], undefined);
  assert.equal(t.searchIntent.type, "Кроссовки и кеды");
  assert.equal(learnQuery(t, "кроссовки белые", 2000).searchIntent.at, 2000);
});

test("liked type dominates the next page inside a broad category", () => {
  const all = [];
  for (let i = 0; i < 3000; i++)
    all.push(
      card(i, i % 10 === 0 ? `Кроссовки модель ${i}` : `Туфли модель ${i}`),
    );
  const hint = toHint(
    learn(learn(emptyTaste(), all[0], "like"), all[10], "like"),
    [],
  );
  const out = recommend(all, hint, 5, 0, () => true);
  const sneakers = out.filter((p) => itemType(p) === "Кроссовки и кеды").length;
  assert.ok(sneakers >= 10, `sneakers on page: ${sneakers}`);
});

test("session dislikes of the liked type and a run of rejections raise exploration", () => {
  const recent = Array.from({ length: 10 }, (_, i) => ({
    product: card(i, "Кроссовки " + i),
    decision: "dislike",
    at: Date.now(),
  }));
  const hint = toHint(
    { ...emptyTaste(), types: { "Кроссовки и кеды": 6 } },
    [],
    undefined,
    recent,
  );
  assert.ok(hint.types["Кроссовки и кеды"] < 6 - 3);
  assert.equal(hint.explore, 1);
});

test("doll clothes stay out of the feed and sink in search unless asked for", () => {
  const all = [];
  const kinds = [
    "Платье для куклы",
    "Платье летнее длинное",
    "Футболка хлопковая",
    "Сумка через плечо",
  ];
  for (let i = 0; i < 800; i++)
    all.push(card(i, `${kinds[i % 4]} модель ${i}`, "Женская одежда"));
  const out = recommend(all, { types: { Платья: 4 } }, 9, 0, () => true);
  assert.equal(out.filter((p) => itemType(p).includes("кукла")).length, 0);
  const found = searchCatalog(all, "платье").ranked.slice(0, 20);
  assert.equal(found.filter((p) => p.title.includes("куклы")).length, 0);
  const dolls = searchCatalog(all, "платье для куклы").ranked.slice(0, 20);
  assert.ok(dolls.every((p) => p.title.includes("куклы")));
});

test("iPhone query does not match Apple Watch accessories", () => {
  const all = [
    card(1, "Чехол для Apple Watch 41 мм", "Часы"),
    card(2, "Чехол для iPhone 15 Pro", "Телефоны"),
  ];
  const ranked = searchCatalog(all, "чехол на айфон").ranked;
  assert.equal(ranked[0].id, "2");
  assert.equal(ranked.length, 1);
});

test("search intent keeps target separate and expires without modifying lasting taste", () => {
  const now = Date.now();
  const t = learnQuery(emptyTaste(), "платье для куклы", now);
  assert.equal(t.searchIntent.type, "Платья · кукла");
  assert.deepEqual(t.types, {});
  assert.equal(toHint(t, []).types["Платья · кукла"], 2);
  assert.equal(
    toHint({ ...t, searchIntent: { ...t.searchIntent, at: now - 1800001 } }, [])
      .types["Платья · кукла"],
    undefined,
  );
});
test("a restricted-only catalogue never fills a new user's feed", () => {
  const all = Array.from({ length: 30 }, (_, i) =>
    card(i, "Платье для куклы " + i),
  );
  assert.deepEqual(
    recommend(all, {}, 1, 0, () => true),
    [],
  );
  assert.ok(
    recommend(all, { types: { "Платья · кукла": 2 } }, 1, 0, () => true)
      .length > 0,
  );
});
test("functional phrases and audience take priority over broad words and scale", () => {
  assert.equal(
    itemType({ title: "Кольцо для полотенец" }),
    "Аксессуары для дома",
  );
  assert.equal(
    itemType({ title: "Сумка для переноски собаки" }),
    "Для питомцев · питомец",
  );
  assert.equal(
    itemType({ title: "Костюм 1/4 для собаки" }),
    "Костюмы и комплекты · питомец",
  );
  assert.equal(
    itemType({ title: "Шнурки для кроссовок" }),
    "Аксессуары для обуви",
  );
  assert.equal(itemType({ title: "Платье без рисунка Барби" }), "Платья");
});
test("applySearch updates the actual query, resets feed and teaches session intent", () => {
  const Module = require("node:module");
  const path = require("node:path");
  const original = Module._resolveFilename;
  Module._resolveFilename = function (request, ...args) {
    return original.call(
      this,
      request.startsWith("@/")
        ? path.join(__dirname, "../src", request.slice(2))
        : request,
      ...args,
    );
  };
  try {
    const { useStore } = require("../src/lib/store.ts");
    useStore.setState({
      taste: emptyTaste(),
      deck: [card(1, "Туфли")],
      index: 0,
      cursor: "4.0",
    });
    useStore.getState().applySearch({}, "платье для куклы");
    const s = useStore.getState();
    assert.equal(s.query, "платье для куклы");
    assert.equal(s.cursor, null);
    assert.deepEqual(s.deck, []);
    assert.equal(toHint(s.taste, []).types["Платья · кукла"], 2);
    assert.deepEqual(s.taste.types, {});
  } finally {
    Module._resolveFilename = original;
  }
});

const test = require("node:test");
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, file) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText,
    file,
  );
const { itemType, typeOfText } = require("../src/lib/item-type.ts");
const { emptyTaste, learn, learnQuery, toHint } = require("../src/lib/taste.ts");
const { recommend } = require("../src/lib/recommendations.ts");
const { searchCatalog } = require("../src/lib/search.ts");

const card = (id, title, category = "Обувь") => ({
  id: String(id), title, category, group: "Одежда", currency: "RUB", price: 1000,
  images: ["/p"], url: "https://example.com", source: "ae", tags: [],
  seller: { name: "s" + id }, attributes: [], skus: [], reviews: [], tiers: [],
});

test("item type comes from the earliest item word in the title", () => {
  assert.equal(itemType({ title: "Кроссовки мужские для бега" }), "Кроссовки и кеды");
  assert.equal(itemType({ title: "Сумка женская через плечо для платья" }), "Сумки");
  assert.equal(itemType({ title: "Чехол для iPhone 15" }), "Чехлы и защита для телефона");
  assert.equal(itemType({ title: "Силиконовый ремешок для Apple Watch" }), "Ремешки и аксессуары для часов");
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

test("a search query teaches the searched item type once a day", () => {
  const t = learnQuery(emptyTaste(), "кроссовки найк", 1000);
  assert.equal(t.types["Кроссовки и кеды"], 2);
  assert.equal(learnQuery(t, "кроссовки белые", 2000), t);
});

test("liked type dominates the next page inside a broad category", () => {
  const all = [];
  for (let i = 0; i < 3000; i++)
    all.push(card(i, i % 10 === 0 ? `Кроссовки модель ${i}` : `Туфли модель ${i}`));
  const hint = toHint(learn(learn(emptyTaste(), all[0], "like"), all[10], "like"), []);
  const out = recommend(all, hint, 5, 0, () => true);
  const sneakers = out.filter((p) => itemType(p) === "Кроссовки и кеды").length;
  assert.ok(sneakers >= 10, `sneakers on page: ${sneakers}`);
});

test("session dislikes of the liked type and a run of rejections raise exploration", () => {
  const recent = Array.from({ length: 10 }, (_, i) => ({
    product: card(i, "Кроссовки " + i), decision: "dislike", at: Date.now(),
  }));
  const hint = toHint({ ...emptyTaste(), types: { "Кроссовки и кеды": 6 } }, [], undefined, recent);
  assert.ok(hint.types["Кроссовки и кеды"] < 6 - 3);
  assert.equal(hint.explore, 1);
});

test("doll clothes stay out of the feed and sink in search unless asked for", () => {
  const all = [];
  const kinds = ["Платье для куклы", "Платье летнее длинное", "Футболка хлопковая", "Сумка через плечо"];
  for (let i = 0; i < 800; i++) all.push(card(i, `${kinds[i % 4]} модель ${i}`, "Женская одежда"));
  const out = recommend(all, { types: { Платья: 4 } }, 9, 0, () => true);
  assert.equal(out.filter((p) => itemType(p).includes("кукла")).length, 0);
  const found = searchCatalog(all, "платье").ranked.slice(0, 20);
  assert.equal(found.filter((p) => p.title.includes("куклы")).length, 0);
  const dolls = searchCatalog(all, "платье для куклы").ranked.slice(0, 20);
  assert.ok(dolls.every((p) => p.title.includes("куклы")));
});

test("iPhone query does not match Apple Watch accessories", () => {
  const all = [card(1, "Чехол для Apple Watch 41 мм", "Часы"), card(2, "Чехол для iPhone 15 Pro", "Телефоны")];
  const ranked = searchCatalog(all, "чехол на айфон").ranked;
  assert.equal(ranked[0].id, "2");
  assert.equal(ranked.length, 1);
});

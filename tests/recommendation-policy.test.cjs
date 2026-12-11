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

const {
  recommendationExclusion,
  recommendationAllowed,
} = require("../src/lib/recommendation-policy.ts");
const { recommend } = require("../src/lib/recommendations.ts");
test("chosen exclusions cover Russian and English titles", () => {
  for (const title of [
    "Трусы стринги женские",
    "Трусики стринговые",
    "Эротическое белье для женщин",
    "Белье эротическое",
    "Сексуальный комплект белья",
    "Бодистокинг сетка",
    "Борцовское трико мужское",
    "Трико для вольной борьбы",
    "Костюм борцовский",
    "Wrestling singlet",
    "Костюм для ролевых игр",
    "Role play nurse costume",
    "Sexy lingerie set",
    "Cotton thong",
  ])
    assert.ok(recommendationExclusion({ title }), title);
});
test("ordinary underwear and sportswear stay eligible", () => {
  for (const title of [
    "Хлопковые трусы женские",
    "Бюстгальтер спортивный",
    "Майка борцовка",
    "Спортивный костюм для тренировок",
    "Купальник слитный",
    "Трико гимнастическое детское",
    "Легинсы для йоги",
    "Костюм для игры в футбол",
    "Карнавальный костюм пирата",
    "Струны для гитары",
  ])
    assert.equal(recommendationAllowed({ title }), true, title);
});
test("positive preferences and discovery never override catalogue exclusions", () => {
  const all = Array.from({ length: 50 }, (_, i) => ({
    id: String(i),
    title: "Стринги модель " + i,
    category: "Белье",
    currency: "RUB",
    tags: [],
  }));
  assert.deepEqual(
    recommend(
      all,
      { categories: { Белье: 8 }, types: { Бельё: 8 } },
      1,
      0,
      () => true,
    ),
    [],
  );
});

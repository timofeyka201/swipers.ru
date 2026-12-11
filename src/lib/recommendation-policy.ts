/** Catalogue items remain searchable/saved; these rules apply to discovery only. */
export type Exclusion =
  "thong" | "erotic-underwear" | "wrestling-suit" | "roleplay-costume";
export function recommendationExclusion(product: {
  title?: string;
}): Exclusion | undefined {
  const text =
    " " +
    (product.title ?? "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^a-zа-я0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() +
    " ";
  if (/ (стринг|стринги|стрингов[а-я]*|thongs?|g string|t back) /.test(text))
    return "thong";
  if (
    / (бодистокинг[а-я]*|bdsm|фетиш[а-я]*) /.test(text) ||
    / (эротическ[а-я]*|секс[а-я]*|соблазнительн[а-я]*) .*?(бель[а-я]*|трус[а-я]*|боди|комплект|костюм)/.test(
      text,
    ) ||
    / (бель[а-я]*|трус[а-я]*|боди|комплект) .*?(эротическ[а-я]*|сексуальн[а-я]*) /.test(
      text,
    ) ||
    / (sexy|erotic|adult) .*?(lingerie|underwear|bodysuit|costume)/.test(text)
  )
    return "erotic-underwear";
  if (
    / (борцовск[а-я]*|рестлинг[а-я]*) .*?(трико|костюм|комбинезон)/.test(
      text,
    ) ||
    / (трико|костюм|комбинезон) .*?(борьб[а-я]*|борцовск[а-я]*|рестлинг[а-я]*) /.test(
      text,
    ) ||
    / wrestling (singlet|suit|costume)/.test(text)
  )
    return "wrestling-suit";
  if (
    / (костюм[а-я]*|комплект[а-я]*|наряд[а-я]*) .*?ролев[а-я]* игр/.test(
      text,
    ) ||
    / (role ?play) .*?(costume|outfit|lingerie)/.test(text) ||
    / (costume|outfit) .*?role ?play/.test(text)
  )
    return "roleplay-costume";
}
export const recommendationAllowed = (product: { title?: string }) =>
  recommendationExclusion(product) === undefined;

let summaryCache:
  | {
      source: { title?: string }[];
      result: {
        version: number;
        total: number;
        excluded: number;
        reasons: Record<string, number>;
      };
    }
  | undefined;
export function recommendationPolicySummary(all: { title?: string }[]) {
  if (summaryCache?.source === all) return summaryCache.result;
  const reasons: Record<string, number> = {};
  let excluded = 0;
  for (const product of all) {
    const reason = recommendationExclusion(product);
    if (reason) {
      excluded++;
      reasons[reason] = (reasons[reason] ?? 0) + 1;
    }
  }
  const result = { version: 1, total: all.length, excluded, reasons };
  summaryCache = { source: all, result };
  return result;
}

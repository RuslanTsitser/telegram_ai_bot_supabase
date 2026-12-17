// Один вопрос после анализа. Варианты предлагает ИИ, а калории считает код.

import {
  Ingredient,
  NUTRIENTS,
  sanitizeIngredients,
  sumIngredients,
} from "./ingredients.ts";

export interface ClarificationOption {
  label: string;
  /** На сколько изменятся калории блюда. */
  delta: number;
  /** Чем заменить продукт. null — убрать его из блюда. */
  ingredient: Ingredient | null;
}

export interface Clarification {
  /** mass — вопрос о весе в этом блюде, type — о самом продукте. */
  kind: "mass" | "type";
  question: string;
  /** Место продукта в составе блюда. */
  target: number;
  options: ClarificationOption[];
}

const MAX_OPTIONS = 4;
const MAX_LABEL = 20;
// Меньшая разница не стоит вопроса
const MIN_DELTA = 50;
const MIN_SHARE = 0.1;
// Вариант, который почти ничего не меняет, повторит ответ «как есть»
const MIN_OPTION_DELTA = 10;
const MAX_DELTA = 1000;

const text = (value: unknown, max: number): string =>
  String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const calories = (item: Ingredient | null): number =>
  item ? item.calories * item.mass / 100 : 0;

/**
 * Проверяет вопрос ИИ и считает варианты. null — спрашивать не о чем:
 * ответ почти не меняет калории, уже известен или не подходит к блюду.
 */
export function buildClarification(
  // deno-lint-ignore no-explicit-any
  raw: any,
  ingredients: Ingredient[],
  isWeightKnown: boolean,
): Clarification | null {
  const kind = raw?.kind;
  if (kind !== "mass" && kind !== "type") return null;
  if (kind === "mass" && isWeightKnown) return null;

  const question = text(raw.question, 80);
  const target = Math.trunc(Number(raw.ingredient)) - 1;
  const current = ingredients[target];
  if (!question || !current || !Array.isArray(raw.options)) return null;
  // Вес до готовки пользователь назвал сам
  if (current.raw_ratio) return null;
  // Об этом продукте пользователь уже ответил
  if (kind === "type" && current.verified) return null;

  // deno-lint-ignore no-explicit-any
  const options = raw.options.flatMap((option: any): ClarificationOption[] => {
    const label = text(option?.label, MAX_LABEL);
    if (!label) return [];

    // Модель путает и вес 0, и отметку: убираем продукт, только если они сошлись
    const isRemoved = kind === "mass" && option.is_absent === true &&
      !(Number(option.mass) > 0);
    if (isRemoved && ingredients.length === 1) return [];
    const [ingredient] = isRemoved ? [null] : sanitizeIngredients([
      kind === "mass" ? { ...current, mass: option.mass } : {
        name: option.name,
        mass: current.mass,
        ...Object.fromEntries(NUTRIENTS.map((key) => [key, option[key]])),
      },
    ]);
    if (ingredient === undefined) return [];

    const delta = Math.round(calories(ingredient) - calories(current));
    const isUseful = Math.abs(delta) >= MIN_OPTION_DELTA &&
      Math.abs(delta) <= MAX_DELTA;
    return isUseful ? [{ label, delta, ingredient }] : [];
  }).slice(0, MAX_OPTIONS - 1);

  // Калорий может не быть только в одном ответе, иначе модель их не указала
  const empty = options.filter((option: ClarificationOption) =>
    calories(option.ingredient) === 0
  );
  if (empty.length > 1) return null;

  const total = sumIngredients(ingredients).calories;
  const largest = Math.max(
    0,
    ...options.map((option: ClarificationOption) => Math.abs(option.delta)),
  );
  if (largest < Math.max(MIN_DELTA, total * MIN_SHARE)) return null;

  return {
    kind,
    question,
    target,
    options: [
      ...options,
      {
        // Подпись «Всё верно» ставит бот на языке пользователя
        label: "",
        delta: 0,
        ingredient: current,
      },
    ].sort((a, b) => a.delta - b.delta),
  };
}

/** Состав блюда после ответа. null — такого варианта нет. */
export function applyClarification(
  ingredients: Ingredient[],
  { target, options }: Clarification,
  index: number,
): Ingredient[] | null {
  const option = options[index];
  if (!option || !ingredients[target]) return null;
  return ingredients.flatMap((item, i) =>
    i !== target ? [item] : option.ingredient ? [option.ingredient] : []
  );
}

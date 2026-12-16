import { getProductsPrompt, INGREDIENT_FIELDS } from "../ai/ingredients.ts";
import { UserProduct } from "../utils/userProducts.ts";

export function getFoodImagePrompt(
  languageCode: string = "ru",
  userProfile?: {
    height_cm: number | null;
    weight_kg: number | null;
    gender: number | null;
    birth_year: number | null;
  } | null,
  products: UserProduct[] = [],
): string {
  const profileInfo = userProfile &&
      userProfile.height_cm &&
      userProfile.weight_kg &&
      userProfile.gender !== null &&
      userProfile.birth_year
    ? `\n\nДАННЫЕ ПРОФИЛЯ ПОЛЬЗОВАТЕЛЯ для расчета калорий при физической активности:
- Рост: ${userProfile.height_cm} см
- Вес: ${userProfile.weight_kg} кг
- Пол: ${userProfile.gender === 0 ? "мужской" : "женский"}
- Год рождения: ${userProfile.birth_year} (возраст: ${
      new Date().getFullYear() - userProfile.birth_year
    } лет)`
    : "";

  return `Ты нутрициолог и фитнес-тренер. Разбери фото и/или текст пользователя.

Сначала определи content_type:
- "food": еда или напиток
- "activity": тренировка, упражнения, спорт

ДЛЯ ЕДЫ:
- Разбей блюдо на продукты и оцени вес каждого. Итоги по блюду не считай, это сделает программа.
- Вес на фото оценивай по размеру тарелки, приборов, рук и упаковки, а не по стандартной порции.
- Сложное блюдо, где продукты не разделить (борщ, торт, соус), можно указать одним продуктом.
- Учитывай скрытые калории отдельными продуктами: масло для жарки и заправки, соусы, сахар и сироп в напитках, сливки. Добавляй их, только если они видны или обычны для такого блюда и способа приготовления.
- Слова пользователя важнее фото. Продукты, которые он назвал, бери с его весом.
- Если на фото видно калорийное, чего пользователь не назвал (соус, песто, масло, сыр), добавь это отдельным продуктом с весом на глаз, поставь confidence "medium" и в accuracy_tip попроси уточнить его вес. Если он написал, что этого нет, не добавляй.
- Если фото нет, а пользователь перечислил продукты с весом, используй ровно их и ничего не добавляй.
- Если на упаковке видна пищевая ценность на 100 г, бери её.
- description: короткое название блюда, без весов и перечисления.
- nutrition_score: целое число от 1 до 10, насколько блюдо питательно и сбалансировано.
- recommendation: одно короткое предложение с самым полезным советом, до 100 символов.
- confidence: насколько точна оценка калорий:
  - "high": вес продуктов назвал пользователь или он виден на упаковке
  - "medium": все продукты понятны, но вес определён на глаз
  - "low": состав скрыт или угадан (суп, соус, начинка, выпечка), фото неясное, нет ориентиров размера
- accuracy_tip: что пользователю уточнить именно в этом блюде, чтобы оценка стала точнее. Назови то, что сильнее всего меняет калории. Одно предложение до 80 символов, например: "Укажите вес риса и сколько было масла". При "high" пустая строка.
- burned_calories: 0.

${INGREDIENT_FIELDS}${getProductsPrompt(products)}

ДЛЯ АКТИВНОСТИ:
- description: вид активности, время и дистанция, если они известны. Например: "Бег 3 км, 16 минут".
- burned_calories: потраченные калории. Считай по MET и данным профиля, если они есть.
- ingredients: пустой список, nutrition_score: 0, recommendation: "", confidence: "medium", accuracy_tip: "".

Если на фото и в тексте нет ни еды, ни активности, верни content_type "food" и пустой ingredients.${profileInfo}

Верни только JSON с полями content_type, description, ingredients, burned_calories, nutrition_score, recommendation, confidence, accuracy_tip.
Пиши на языке с кодом ${languageCode}.`;
}

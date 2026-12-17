// Иначе зависший запрос оставит в чате вечное «Анализирую…»
const TIMEOUT_MS = 60_000;

const MODEL = Deno.env.get("FOOD_MODEL") || "gpt-6-luna";
// Провайдер иногда отключает отдельные модели, эта отвечает стабильнее
const FALLBACK_MODEL = "gpt-4o-mini";

type Content =
  | string
  | Array<
    { type: "text"; text: string } | {
      type: "image_url";
      image_url: { url: string };
    }
  >;

/** Запрашивает у модели JSON по схеме. Бросает ошибку, если ответа нет. */
export async function askModel(
  system: string,
  user: Content,
  schema: Record<string, unknown>,
  // deno-lint-ignore no-explicit-any
): Promise<any> {
  if (MODEL === FALLBACK_MODEL) return await ask(MODEL, system, user, schema);
  try {
    return await ask(MODEL, system, user, schema);
  } catch (error) {
    console.warn(`${MODEL} failed, using ${FALLBACK_MODEL}:`, error);
    return await ask(FALLBACK_MODEL, system, user, schema);
  }
}

async function ask(
  model: string,
  system: string,
  user: Content,
  schema: Record<string, unknown>,
  // deno-lint-ignore no-explicit-any
): Promise<any> {
  const send = (options: Record<string, unknown>) =>
    fetch("https://api.piapi.ai/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${Deno.env.get("PIAPI_KEY")}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        ...options,
      }),
    });

  let response = await send({
    temperature: 0,
    // Долгие рассуждения заметно замедляют ответ, а точность почти не меняют
    ...(/^gpt-[5-9]/.test(model) ? { reasoning_effort: "low" } : {}),
    response_format: {
      type: "json_schema",
      json_schema: { name: "answer", strict: true, schema },
    },
  });

  // Не все модели принимают температуру и схему ответа
  if (response.status === 400 || response.status === 422) {
    console.warn("Model rejected options:", await response.text());
    response = await send({});
  }
  if (!response.ok) {
    throw new Error(`Model error ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty model response");
  return JSON.parse(content.replace(/```json\n?|\n?```/g, "").trim());
}

// Авторизация запросов к Edge Functions.
//
// Мини-приложение передаёт подписанную Telegram строку initData в заголовке
// X-Telegram-Init-Data. Подпись проверяется токеном бота, после чего ID
// пользователя берётся только из неё.

type Handler = (req: Request) => Response | Promise<Response>;

const MAX_AGE_SECONDS = 24 * 60 * 60;
const ALLOW_HEADERS =
  "authorization, content-type, apikey, x-client-info, x-telegram-init-data, x-admin-key";

const encoder = new TextEncoder();

async function hmac(
  key: Uint8Array,
  data: string,
): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data)),
  );
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function getBotTokens(): Record<string, string> {
  const tokens: Record<string, string> = {};
  const production = Deno.env.get("PRODUCTION_BOT_TOKEN");
  const deepseek = Deno.env.get("DEEPSEEK_BOT_TOKEN");
  if (production) tokens.production = production;
  if (deepseek) tokens.deepseek = deepseek;
  return tokens;
}

/** Возвращает Telegram ID из initData или null, если подпись неверна либо устарела. */
export async function verifyInitData(
  initData: string,
  botTokens: string[],
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<number | null> {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("\n");

  let valid = false;
  for (const token of botTokens) {
    const secret = await hmac(encoder.encode("WebAppData"), token);
    if (safeEqual(toHex(await hmac(secret, dataCheckString)), hash)) {
      valid = true;
      break;
    }
  }
  if (!valid) return null;

  const authDate = Number(params.get("auth_date"));
  if (!authDate || nowSeconds - authDate > MAX_AGE_SECONDS) return null;

  try {
    const id = JSON.parse(params.get("user") ?? "").id;
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

function errorResponse(status: number, error: string): Response {
  return new Response(JSON.stringify({ success: false, error }), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

/** Разрешает браузеру присылать наши заголовки, не меняя остальной ответ. */
function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Headers", ALLOW_HEADERS);
  // Иначе браузер перед каждым запросом спрашивает разрешение заново
  headers.set("Access-Control-Max-Age", "7200");
  return new Response(response.body, { status: response.status, headers });
}

function isServiceRequest(req: Request): boolean {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  return !!key &&
    safeEqual(req.headers.get("authorization") ?? "", `Bearer ${key}`);
}

/**
 * Привязывает запрос к пользователю: любой чужой ID отклоняется, а проверенный
 * подставляется во все места, откуда его читают функции.
 * Возвращает null, если в запросе указан другой пользователь.
 */
async function bindToUser(
  req: Request,
  userId: number,
): Promise<Request | null> {
  const id = String(userId);
  const url = new URL(req.url);
  const headers = new Headers(req.headers);
  const claims: unknown[] = [
    ...url.searchParams.getAll("telegram_user_id"),
    ...url.searchParams.getAll("user_id"),
  ];
  const headerClaim = headers.get("x-telegram-user-id");
  if (headerClaim) claims.push(headerClaim);

  let body: string | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.text();
    try {
      const json = JSON.parse(body);
      if (json && typeof json === "object" && !Array.isArray(json)) {
        for (const key of ["telegram_user_id", "user_id"]) {
          if (json[key] !== undefined) claims.push(json[key]);
          json[key] = userId;
        }
        body = JSON.stringify(json);
      }
    } catch {
      // Не JSON: оставляем как есть, ошибку вернёт сама функция
    }
  }

  if (claims.some((claim) => String(claim) !== id)) return null;

  url.searchParams.set("telegram_user_id", id);
  url.searchParams.set("user_id", id);
  headers.set("x-telegram-user-id", id);
  headers.delete("content-length");

  return new Request(url, {
    method: req.method,
    headers,
    body: body || undefined,
  });
}

/**
 * Пускает к данным только их владельца.
 *
 * Пока секрет REQUIRE_TELEGRAM_AUTH не равен "true", запросы без подписи
 * проходят по-старому: это нужно на время перехода на новое приложение.
 * `required` включает проверку независимо от секрета.
 */
export function withTelegramAuth(
  handler: Handler,
  options: { required?: boolean } = {},
): Handler {
  return async (req) => {
    if (req.method === "OPTIONS" || isServiceRequest(req)) {
      return withCors(await handler(req));
    }

    const initData = req.headers.get("x-telegram-init-data");
    if (!initData) {
      const required = options.required ||
        Deno.env.get("REQUIRE_TELEGRAM_AUTH") === "true";
      return withCors(
        required
          ? errorResponse(401, "Откройте приложение через Telegram")
          : await handler(req),
      );
    }

    const userId = await verifyInitData(
      initData,
      Object.values(getBotTokens()),
    );
    if (!userId) {
      return withCors(
        errorResponse(401, "Сессия устарела. Откройте приложение заново"),
      );
    }

    const bound = await bindToUser(req, userId);
    return withCors(
      bound ? await handler(bound) : errorResponse(403, "Нет доступа"),
    );
  };
}

/**
 * Защищает функции, которые отдают данные всех пользователей.
 * Проверка включается, когда задан секрет ADMIN_API_KEY.
 */
export function withAdminAuth(handler: Handler): Handler {
  return async (req) => {
    const key = Deno.env.get("ADMIN_API_KEY");
    const allowed = req.method === "OPTIONS" || isServiceRequest(req) ||
      !key || safeEqual(req.headers.get("x-admin-key") ?? "", key);
    return withCors(
      allowed ? await handler(req) : errorResponse(401, "Нет доступа"),
    );
  };
}

/** Проверяет секрет расписания. Без заданного CRON_SECRET никого не пускает. */
export function hasCronSecret(req: Request): boolean {
  const secret = Deno.env.get("CRON_SECRET");
  return !!secret && safeEqual(req.headers.get("x-cron-secret") ?? "", secret);
}

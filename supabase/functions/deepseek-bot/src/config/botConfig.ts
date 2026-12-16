export interface BotConfig {
  id: string;
  token: string;
  secret: string;
  supportChannelId?: number; // ID канала поддержки (опционально)
  supportDiscussionGroupId?: number; // ID группы обсуждений для канала (опционально)
}

/** Адрес мини-приложения для кнопок под сообщениями. */
export const WEB_APP_URL = Deno.env.get("WEB_APP_URL") ||
  "https://food-analyze-bot.vercel.app";

export const BOT_CONFIGS: Record<string, BotConfig> = {
  "deepseek": {
    id: "deepseek",
    token: Deno.env.get("DEEPSEEK_BOT_TOKEN") || "",
    secret: Deno.env.get("DEEPSEEK_BOT_FUNCTION_SECRET") || "",
    supportChannelId: Deno.env.get("SUPPORT_CHANNEL_ID")
      ? parseInt(Deno.env.get("SUPPORT_CHANNEL_ID")!)
      : undefined,
    supportDiscussionGroupId: Deno.env.get("SUPPORT_DISCUSSION_GROUP_ID")
      ? parseInt(Deno.env.get("SUPPORT_DISCUSSION_GROUP_ID")!)
      : undefined,
  },
  "production": {
    id: "production",
    token: Deno.env.get("PRODUCTION_BOT_TOKEN") || "",
    secret: Deno.env.get("PRODUCTION_BOT_FUNCTION_SECRET") || "",
    supportChannelId: Deno.env.get("SUPPORT_CHANNEL_ID")
      ? parseInt(Deno.env.get("SUPPORT_CHANNEL_ID")!)
      : undefined,
    supportDiscussionGroupId: Deno.env.get("SUPPORT_DISCUSSION_GROUP_ID")
      ? parseInt(Deno.env.get("SUPPORT_DISCUSSION_GROUP_ID")!)
      : undefined,
  },
};

export function getBotConfig(botId: string): BotConfig | null {
  return BOT_CONFIGS[botId] || null;
}

export function getAllBotConfigs(): BotConfig[] {
  return Object.values(BOT_CONFIGS);
}

export function getBotConfigByToken(token: string): BotConfig | null {
  return Object.values(BOT_CONFIGS).find((config) => config.token === token) ||
    null;
}

import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { logEvent } from "../utils/analytics.ts";

export interface ProcessPaymentResult {
  success: boolean;
  duplicate?: boolean; // платёж уже был обработан ранее
  error?: string;
  planName?: string;
  subscriptionEndDate?: Date;
}

// Интерфейс для данных успешного платежа (соответствует Telegram Bot API)
interface SuccessfulPayment {
  invoice_payload: string;
  telegram_payment_charge_id: string;
  total_amount: number;
  currency: string;
  provider_payment_charge_id: string;
}

export async function processSuccessfulPayment(
  payment: SuccessfulPayment,
  supabase: SupabaseClient,
): Promise<ProcessPaymentResult> {
  try {
    const payload = payment.invoice_payload;
    const [type, planId, userId] = payload.split("_");

    if (type !== "subscription") {
      return {
        success: false,
        error: "Invalid payment type",
      };
    }

    if (payment.currency !== "XTR") {
      return {
        success: false,
        error: `Unsupported currency: ${payment.currency}`,
      };
    }

    // Получаем информацию о тарифе
    const { data: plan, error: planError } = await supabase
      .from("subscription_plans")
      .select("*")
      .eq("id", planId)
      .single();

    if (planError || !plan) {
      return {
        success: false,
        error: "Plan not found",
      };
    }

    // Получаем пользователя по telegram_user_id
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, premium_expires_at")
      .eq("telegram_user_id", parseInt(userId))
      .single();

    if (userError || !user) {
      return {
        success: false,
        error: "User not found",
      };
    }

    // Сначала записываем платёж: уникальный индекс по ID платежа не даст
    // засчитать его дважды при повторной доставке вебхука
    const { error: paymentError } = await supabase
      .from("payments")
      .insert({
        user_id: user.id,
        plan_id: planId,
        // историческое имя колонки, хранит telegram_payment_charge_id
        yookassa_payment_id: payment.telegram_payment_charge_id,
        amount: payment.total_amount, // в звёздах
        currency: payment.currency,
        status: "succeeded",
      });

    if (paymentError?.code === "23505") {
      console.log(
        "Payment already processed:",
        payment.telegram_payment_charge_id,
      );
      return { success: true, duplicate: true };
    }

    if (paymentError) {
      // Звёзды уже списаны, поэтому подписку всё равно активируем
      console.error(
        "Error creating payment record:",
        payment.telegram_payment_charge_id,
        paymentError,
      );
    }

    // Новый срок прибавляем к оставшемуся, если премиум ещё активен
    const now = new Date();
    const currentEndDate = user.premium_expires_at
      ? new Date(user.premium_expires_at)
      : now;
    const subscriptionEndDate = new Date(
      Math.max(now.getTime(), currentEndDate.getTime()),
    );
    subscriptionEndDate.setDate(
      subscriptionEndDate.getDate() + plan.duration_days,
    );

    // Обновляем пользователя
    const { error: updateError } = await supabase
      .from("users")
      .update({
        premium_expires_at: subscriptionEndDate.toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      console.error(
        "Payment received but premium not activated:",
        payment.telegram_payment_charge_id,
        updateError,
      );
      return {
        success: false,
        error: "Error updating user",
      };
    }

    // Логируем успешную покупку подписки
    await logEvent(parseInt(userId), "telegram", "subscription_purchased", {
      plan_id: planId,
      plan_name: plan.name,
      price: payment.total_amount,
      currency: payment.currency,
      duration_days: plan.duration_days,
    });

    return {
      success: true,
      planName: plan.name,
      subscriptionEndDate,
    };
  } catch (error) {
    console.error("Error in processSuccessfulPayment:", error);
    return {
      success: false,
      error: "Unexpected error occurred",
    };
  }
}

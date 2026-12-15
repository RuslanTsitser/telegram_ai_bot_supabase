# Log Event API

Edge Function для логирования событий аналитики из бота и веб-приложения.

## Endpoint

```
https://cmztehabpooymgggejgg.supabase.co/functions/v1/log-event
```

## Метод

**POST** - логирование события

## Тело запроса

```json
{
  "user_id": 123456789,
  "platform": "telegram",
  "event_type": "onboarding_message_sent",
  "properties": {
    "message_id": "123",
    "mentions_web_app": true
  }
}
```

## Параметры

| Параметр     | Тип    | Обязательный | Описание                                                                  |
| -------------- | ------ | ------------ | ------------------------------------------------------------------------- |
| `user_id`    | number | ✅           | Telegram user ID                                                          |
| `platform`   | string | ✅           | `telegram` или `web`                                                      |
| `event_type` | string | ✅           | Тип события (например, `onboarding_message_sent`, `web_app_opened`)       |
| `properties` | object | ❌           | Дополнительные свойства события (JSON объект)                             |

---

## События, отслеживаемые в Web App

Ниже представлен список всех событий, которые отправляются из веб-приложения (`platform: "web"`).

| `event_type`         | Описание                                                     | `properties` (Пример)                                       |
| -------------------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| `web_app_opened`     | Пользователь открыл веб-приложение.                          | нет                                                         |
| `view_changed`       | Пользователь переключил экран (Обзор, Профиль, Напоминания). | `{"view": "profile"}`                                       |
| `group_by_changed`   | Пользователь изменил группировку данных (День, Неделя, Месяц). | `{"group_by": "week"}`                                      |
| `profile_saved`      | Пользователь успешно сохранил свой профиль.                  | нет                                                         |
| `analysis_deleted`   | Пользователь удалил запись о приеме пищи.                    | `{"analysis_id": "uuid-..."}`                               |
| `reminder_created`   | Пользователь создал новое напоминание.                       | `{"type": "meal"}`                                          |
| `reminder_updated`   | Пользователь включил/выключил существующее напоминание.      | `{"reminder_id": "uuid-...", "is_enabled": false}`          |
| `reminder_deleted`   | Пользователь удалил напоминание.                             | `{"reminder_id": "uuid-...", "type": "water"}`              |

---

## Пример запроса из Web App

```typescript
// Пример отправки события смены экрана
const response = await fetch(
  "https://cmztehabpooymgggejgg.supabase.co/functions/v1/log-event",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({
      user_id: 747213289,
      platform: "web",
      event_type: "view_changed",
      properties: {
        view: "profile",
      },
    }),
  }
);
```

### cURL

```bash
curl -X POST "https://cmztehabpooymgggejgg.supabase.co/functions/v1/log-event" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -d '{
    "user_id": 123456789,
    "platform": "web",
    "event_type": "view_changed",
    "properties": {
      "view": "reminders"
    }
  }'
```

## Ответ

### Успешный ответ

```json
{
  "success": true,
  "event_id": "uuid"
}
```

### Ошибка

```json
{
  "error": "Missing required fields: user_id, platform, event_type"
}
```

## Коды ошибок

- `400` - Отсутствуют обязательные поля или неверный формат
- `405` - Метод не поддерживается (только POST)
- `500` - Внутренняя ошибка сервера

## Особенности

- **CORS поддержка** - функция поддерживает кросс-доменные запросы
- **Валидация** - проверка обязательных полей и формата данных
- **Универсальность** - работает как для бота, так и для веб-приложения

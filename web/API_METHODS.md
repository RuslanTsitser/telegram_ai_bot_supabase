# Food Analyze Bot API Methods

This document outlines the API endpoints consumed by the Food Analyze Bot web application. All endpoints are relative to the base URL: `https://cmztehabpooymgggejgg.supabase.co/functions/v1`.

All requests require an `X-Telegram-Init-Data` header with the raw `window.Telegram.WebApp.initData` string. The server verifies its signature and returns only the data of that user.

---

## 1. Food Analyses

### Fetch Food Analyses

Retrieves a paginated and grouped list of a user's food analysis records.

-   **Method:** `GET`
-   **Endpoint:** `/get-food-analyses`
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
    -   `page` (number, optional, default: 1): The page number for pagination.
    -   `limit` (number, optional, default: 5): The number of groups per page.
    -   `group_by` (string, optional, default: 'day'): The time period to group analyses by. Can be `day`, `week`, or `month`.
    -   `start_date` (string, optional): The start date for filtering (`YYYY-MM-DD`).
    -   `end_date` (string, optional): The end date for filtering (`YYYY-MM-DD`).
-   **Response:** A `FoodAnalysesResponse` object containing grouped data and pagination details.

### Delete Food Analysis

Deletes a specific food analysis record.

-   **Method:** `DELETE`
-   **Endpoint:** `/delete-food-analysis`
-   **Request Body:**
    ```json
    {
      "analysis_id": "string",
      "telegram_user_id": "number"
    }
    ```
-   **Response:** An object confirming the deletion.

---

## 2. Water Intake

### Fetch Water Intakes

Retrieves all water intake records for a user.

-   **Method:** `GET`
-   **Endpoint:** `/load-water-intakes`
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
    -   `limit` (number, optional, default: 10000): The maximum number of records to return.
    -   `sort_by` (string, optional, default: 'created_at'): The field to sort by.
    -   `sort_order` (string, optional, default: 'desc'): The sort order (`asc` or `desc`).
-   **Response:** An array of `WaterIntake` objects.

---

## 3. User Profile

### Fetch User Profile

Retrieves the profile for a given user.

-   **Method:** `GET`
-   **Endpoint:** `/user-profiles-crud`
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
-   **Response:** A `UserProfile` object or `null` if not found.

### Save User Profile

Creates or updates a user's profile.

-   **Method:** `PUT`
-   **Endpoint:** `/user-profiles-crud`
-   **Request Body:** A `UserProfile` object.
-   **Response:** The saved `UserProfile` object.

---

## 4. User Statistics

### Fetch User Stats

Retrieves aggregated lifetime statistics for a user.

-   **Method:** `POST`
-   **Endpoint:** `/load-user-stats`
-   **Request Body:**
    ```json
    {
      "user_id": "number"
    }
    ```
-   **Response:** A `UserStats` object.

---

## 5. Reminders

### Fetch Reminders

Retrieves all reminders for a user.

-   **Method:** `GET`
-   **Endpoint:** `/reminders-crud`
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
-   **Response:** An array of `Reminder` objects.

### Create Reminder

Creates a new reminder for a user.

-   **Method:** `POST`
-   **Endpoint:** `/reminders-crud`
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
-   **Request Body:** A partial `Reminder` object.
-   **Response:** The created `Reminder` object.

### Update Reminder

Updates an existing reminder.

-   **Method:** `PUT`
-   **Endpoint:** `/reminders-crud/{id}`
-   **URL Parameters:**
    -   `id` (string, required): The ID of the reminder to update.
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
-   **Request Body:** A partial `Reminder` object with fields to update.
-   **Response:** The updated `Reminder` object.

### Delete Reminder

Deletes a specific reminder.

-   **Method:** `DELETE`
-   **Endpoint:** `/reminders-crud/{id}`
-   **URL Parameters:**
    -   `id` (string, required): The ID of the reminder to delete.
-   **Query Parameters:**
    -   `telegram_user_id` (string, required): The user's Telegram ID.
-   **Response:** An object confirming the deletion.

---

## 6. Analytics

### Log Analytics Event

Logs an analytics event for a user.

-   **Method:** `POST`
-   **Endpoint:** `/log-event`
-   **Request Body:**
    ```json
    {
      "user_id": "number",
      "platform": "string", // "web" or "telegram"
      "event_type": "string",
      "properties": "object" // (optional)
    }
    ```
-   **Response:**
    ```json
    {
      "success": true,
      "event_id": "string"
    }
    ```

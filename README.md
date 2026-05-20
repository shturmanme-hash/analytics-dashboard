# Сквозная аналитика — Dashboard

Автообновляемый дашборд для сквозной аналитики.
Подключается к BigQuery, показывает расходы, лиды, сделки, CPL, CPD, выручку, ROI.
Фильтры по UTM, пайплайнам, менеджерам — всё пропорционально (cost_per_lead / cost_per_deal).

## Архитектура

```
BigQuery (unified таблица)
    ↓
Next.js API Route (серверный, на Node.js)
    ↓
React-фронтенд (Recharts графики, фильтры)
    ↓
Vercel (хостинг, бесплатно)
    ↓
https://your-project.vercel.app — ссылка для клиентов
```

## Быстрый старт

### 1. Подготовка

Нужны: Node.js 18+, npm, аккаунт на vercel.com (бесплатно).

```bash
# Клонируй проект или скопируй папку
cd analytics-dashboard
npm install
```

### 2. Настройка BigQuery

Создай Service Account в GCP Console:
1. IAM & Admin → Service Accounts → Create
2. Роль: BigQuery Data Viewer + BigQuery Job User
3. Keys → Add Key → JSON → скачай файл

### 3. Переменные окружения

Скопируй шаблон и заполни:

```bash
cp .env.local.example .env.local
```

Заполни в `.env.local`:
- `GOOGLE_APPLICATION_CREDENTIALS_JSON` — содержимое JSON-ключа (вся строка)
- `BQ_PROJECT_ID` — ID проекта в GCP
- `BQ_DATASET` — название датасета
- `BQ_TABLE_COSTS` — имя unified таблицы (где costs + leads + deals)
- `DASHBOARD_TOKEN` — любой секретный токен для доступа

### 4. Локальный запуск

```bash
npm run dev
```

Открой http://localhost:3000 (или http://localhost:3000?token=your-token)

### 5. Деплой на Vercel

```bash
# Установи Vercel CLI (один раз)
npm i -g vercel

# Деплой
vercel

# Добавь переменные окружения
vercel env add GOOGLE_APPLICATION_CREDENTIALS_JSON
vercel env add BQ_PROJECT_ID
vercel env add BQ_DATASET
vercel env add BQ_TABLE_COSTS
vercel env add DASHBOARD_TOKEN

# Продакшн-деплой
vercel --prod
```

Готово! Ссылка вида `https://analytics-dashboard-xxx.vercel.app?token=your-token`

## Адаптация под твои таблицы

Главный файл для настройки — `lib/bigquery.ts`.

Если у тебя другие названия полей (не `lead_id`, `deal_id`, `pipeline_deal` и т.д.),
поменяй их в SQL-запросах внутри `fetchDashboardData()`.

Если у тебя отдельные таблицы `leads_attributed` и `deals_attributed`
(а не одна unified), поменяй запрос на JOIN между ними.

## Кастомный домен

В Vercel Dashboard → Settings → Domains → добавь свой домен.
Клиенты будут заходить по `dashboard.your-domain.com?token=xxx`.

## Стоимость

- **Vercel** — бесплатно (hobby plan, до 100GB bandwidth)
- **BigQuery** — бесплатно первый ТБ/месяц (твои данные скорее всего < 1GB)
- **Итого: $0/мес** при нормальных объёмах

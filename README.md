# ✈️ Travel Friend

A travel planning web app for finding **cheap flights and stays from Türkiye**, tracking airline campaigns and building a trip budget, all in one place.

## ✨ Features

- **Flight search** – live Google Flights prices (via SerpApi) for Turkish Airlines, Pegasus, AJet and SunExpress, with filters and saved routes
- **Accommodation search** – hotels and rental homes from Google Hotels, with optional direct Airbnb results
- **Campaign Radar** – collects airline promotions from airline pages and RSS feeds and flags the relevant ones
- **Price alerts** – watches saved routes and sends in-app and browser notifications when prices drop
- **Trip planner** – trip form, route suggestions and a budget calculator with a cost summary
- **Graceful fallback** – automatically switches to sample data when no API key is set, the daily quota is used up or the provider fails, with a badge showing which data source is live

## 🧠 Engineering Highlights

- Provider layer with a **2-hour server-side cache**, a configurable **daily request cap** and a **30-minute circuit breaker** after quota or auth errors
- Protected cron endpoints for refreshing campaigns and checking price alerts
- Clear split between UI components, API routes and service logic (`src/lib/*`)

## 🛠 Tech Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · SerpApi · RapidAPI (Airbnb)

## 📁 Structure

```
src/
├─ app/            # pages (flights, stays, campaigns, planner) and API routes
├─ components/     # UI by feature (ucuslar, konaklama, kampanyalar, planla, notifications)
└─ lib/            # services: flights, stays, campaigns, alerts
```

## 🚀 Getting Started

```bash
npm install
cp .env.example .env.local   # add your SerpApi key for live data (optional)
npm run dev
```

The app runs with sample data out of the box. See [API_SETUP.md](API_SETUP.md) for live-data setup (in Turkish).

## © License

Copyright © 2026 Necati Mehmet Yerdelen. **All rights reserved.**

This code is published for portfolio and review purposes only. No permission is granted to use, copy, modify or distribute it without the author's prior written consent.

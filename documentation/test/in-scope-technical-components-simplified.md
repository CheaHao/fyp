# 1.2.2 In-scope Technical Components

| Layer | Technology | Role / Purpose |
| --- | --- | --- |
| **Backend API** | NestJS 11 (Node.js 22) | REST API server handling all business logic and client requests |
| **Worker Service** | BullMQ 5 + Playwright 1.58 | Background job processor for web scraping, forecasting, and alerts |
| **Forecast Service** | Python 3.11 + Prophet 1.2.1 | Time-series price prediction engine |
| **Web Frontend** | Next.js 15 + React 19 | Server-rendered web application (consumer and admin interfaces) |
| **Mobile Frontend** | Expo 54 + React Native 0.81 | Cross-platform iOS and Android consumer application |
| **Primary Database** | PostgreSQL 17 | Relational store for users, prices, predictions, and aid data |
| **Cache / Queue** | Redis 7.4 + BullMQ 5 | In-memory cache and distributed job queue backend |
| **Authentication** | JWT + Passport | Token-based access and refresh token authentication |
| **Push Notifications** | Firebase Admin (FCM) | Mobile push notification delivery |
| **Geolocation** | Leaflet (web) + react-native-maps (mobile) | Interactive maps for store discovery |
| **Data Visualisation** | Recharts (web) + Victory Native (mobile) | Spending analytics and price trend charts |
| **Containerisation** | Docker Compose | Multi-container orchestration for all services |
| **Build System** | pnpm 9 + Turborepo 2 | Monorepo package management and incremental build caching |
| **Language** | TypeScript 5 (JS/TS apps) + Python 3.11 (forecast) | Static typing across all application layers |
| **Testing** | Jest 29 + Supertest 7 | Unit and API integration test execution |

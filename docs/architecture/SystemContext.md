# System Context

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. System Context Diagram

```
                    ┌─────────────────────────────────────┐
                    │         External Systems             │
                    │                                      │
                    │  ┌───────────────────────────────┐  │
                    │  │     Telegram Bot API           │  │
                    │  │  (api.telegram.org)            │  │
                    │  └──────────────┬────────────────┘  │
                    │                 │                    │
                    └─────────────────┼────────────────────┘
                                      │ Webhooks / Long Polling
                                      │
┌──────────────┐                      │
│              │    HTTPS             │
│  End Users   │◄────────────────────►│
│  (Telegram)  │                      │
│              │                      │
└──────────────┘              ┌───────▼───────────┐
                              │                    │
                              │   TenaLink Bot     │
                              │   (Telegraf)       │
                              │                    │
                              └───────┬────────────┘
                                      │
                                      │ REST API (HTTPS)
                                      │
                              ┌───────▼────────────────────┐
                              │                            │
┌──────────────┐    HTTPS     │   TenaLink Backend API     │
│              │◄────────────►│   (Node.js + Express.js)   │
│  Admin Staff │              │                            │
│  (Browser)   │              │   Business Logic Layer     │
│              │              │   Auth / RBAC              │
└──────────────┘              │   Content Management       │
       │                      │   Question Handling        │
       │                      │   Audit Logging            │
       ▼                      │                            │
┌──────────────┐              └───────┬────────────────────┘
│              │                      │
│  React Admin │                      │ Prisma ORM
│  Dashboard   │                      │
│  (SPA)       │                      │
│              │              ┌───────▼────────────┐
└──────────────┘              │                    │
                              │   PostgreSQL       │
                              │   Database         │
                              │                    │
                              └────────────────────┘
```

---

## 2. External Interfaces

### 2.1 Telegram Bot API

| Aspect | Detail |
|---|---|
| **Protocol** | HTTPS |
| **Base URL** | `https://api.telegram.org/bot<TOKEN>/` |
| **Communication** | Long polling (MVP) or Webhook (production) |
| **Rate Limits** | 30 messages/second to the same chat; 1 message/second for broadcasts |
| **Data Exchanged** | User messages, inline keyboard callbacks, bot responses, media |
| **Authentication** | Bot token (issued by @BotFather) |

### 2.2 Admin Dashboard (React SPA)

| Aspect | Detail |
|---|---|
| **Protocol** | HTTPS |
| **Communication** | RESTful API calls from browser |
| **Authentication** | JWT Bearer tokens |
| **CORS** | Restricted to dashboard origin domain |

### 2.3 PostgreSQL Database

| Aspect | Detail |
|---|---|
| **Protocol** | PostgreSQL wire protocol (TCP) |
| **Access** | Internal only; accessible only from the application server |
| **Authentication** | Connection string with credentials from environment variables |
| **Access Layer** | Prisma ORM — no raw SQL in application code |

---

## 3. Data Flow Overview

### 3.1 End User → Content Browsing

```
1. User taps button in Telegram
2. Telegram API sends callback to TenaLink Bot
3. Bot extracts intent (category selection) and calls Backend API
4. API routes request through auth middleware (bot authentication)
5. Controller calls ContentService.getByCategory(categoryId, langCode)
6. Service calls ContentRepository.findPublished(categoryId, langCode)
7. Repository executes Prisma query against PostgreSQL
8. Data returns up through service → controller → API response
9. Bot formats response and sends to user via Telegram API
```

### 3.2 Admin Staff → Content Management

```
1. Staff navigates to content creation form in Dashboard
2. Fills in content fields; Dashboard validates client-side
3. Dashboard sends POST /api/v1/content with JWT in Authorization header
4. API middleware validates JWT; extracts staff role
5. Authorization middleware checks role has "create_content" permission
6. Validation middleware validates request body with Zod schema
7. Controller calls ContentService.create(contentData, staffId)
8. Service applies business rules (set status to DRAFT, record creator)
9. Repository calls Prisma to INSERT content record
10. Service calls AuditService.log('CONTENT_CREATED', staffId, contentId)
11. Response returned to Dashboard
```

### 3.3 User → Submit Question

```
1. User types question text in Telegram
2. Bot captures message and calls Backend API: POST /api/v1/questions
3. API validates bot authentication
4. Controller calls QuestionService.create(questionData, userId)
5. Service stores question with language context and status PENDING
6. Service calls NotificationService.notifyAgents(newQuestion)
7. Confirmation returned to Bot → User
```

### 3.4 Staff → Respond to Question

```
1. Support Agent views pending questions in Dashboard
2. Selects a question and types response
3. Dashboard sends POST /api/v1/questions/:id/responses
4. API validates auth + authorization (SUPPORT_AGENT role)
5. QuestionService.respond(questionId, responseText, staffId)
6. Service stores response, updates question status to ANSWERED
7. Service calls TelegramService.sendMessage(userChatId, response + disclaimer)
8. AuditService.log('QUESTION_ANSWERED', staffId, questionId)
```

---

## 4. Trust Boundaries

```
┌────────────────────────────────────────────────────────────┐
│                    UNTRUSTED ZONE                          │
│                                                            │
│  ┌───────────┐         ┌────────────────┐                 │
│  │ End Users │         │ Admin Browsers │                 │
│  │ (Telegram)│         │ (Dashboard)    │                 │
│  └─────┬─────┘         └───────┬────────┘                 │
│        │                       │                           │
└────────┼───────────────────────┼───────────────────────────┘
         │ Telegram API          │ HTTPS
─────────┼───────────────────────┼───────── Trust Boundary ──
         │                       │
┌────────┼───────────────────────┼───────────────────────────┐
│        │    SEMI-TRUSTED ZONE  │                           │
│  ┌─────▼─────┐         ┌──────▼─────────┐                │
│  │   Bot     │         │   Dashboard    │                │
│  │  Process  │         │   (Static)     │                │
│  └─────┬─────┘         └────────────────┘                │
│        │                                                  │
└────────┼──────────────────────────────────────────────────┘
         │ REST API
─────────┼───────────────────────────────── Trust Boundary ──
         │
┌────────┼──────────────────────────────────────────────────┐
│        │          TRUSTED ZONE                             │
│  ┌─────▼──────────────────────────────────┐               │
│  │         Backend API Server             │               │
│  │  Authentication │ Authorization        │               │
│  │  Validation     │ Business Logic       │               │
│  └─────────────────┬──────────────────────┘               │
│                    │                                       │
│  ┌─────────────────▼──────────────────────┐               │
│  │         PostgreSQL Database            │               │
│  │  (Internal network only)              │               │
│  └────────────────────────────────────────┘               │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

---

## 5. Actors and Interactions Summary

| Actor | Channel | Authentication | Data Direction |
|---|---|---|---|
| End User | Telegram → Bot → API | Telegram chat ID (mapped to user record) | Read content; write questions, profiles |
| Content Manager | Browser → Dashboard → API | JWT (email + password) | CRUD content, categories |
| Translator | Browser → Dashboard → API | JWT (email + password) | CRUD translations |
| Health Reviewer | Browser → Dashboard → API | JWT (email + password) | Read + approve/reject content |
| Support Agent | Browser → Dashboard → API | JWT (email + password) | Read questions; write responses |
| Super Admin | Browser → Dashboard → API | JWT (email + password) | Full CRUD all resources |
| Analyst | Browser → Dashboard → API | JWT (email + password) | Read-only all reports and logs |

---

## 6. Future Client Channels

The API-first architecture enables adding new channels without modifying the backend:

| Channel | Integration Point | Authentication |
|---|---|---|
| WhatsApp Business | New client process calling the same API | Channel-specific user ID mapping |
| USSD Gateway | New client process calling the same API | MSISDN-based session |
| Mobile App (PWA/Native) | Direct API calls | JWT or API key |
| SMS Gateway | New adapter service calling the same API | Phone number → user mapping |

Each new channel would implement a thin transport layer similar to the current Telegram bot, calling the same backend API endpoints.

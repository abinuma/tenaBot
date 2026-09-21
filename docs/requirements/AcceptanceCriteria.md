# Acceptance Criteria — Master Reference

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

This document consolidates acceptance criteria from all requirements documents into a single testable reference.

## Format

Each criterion is identified as **AC-[FR ID]-[Sequence]** and maps to a specific functional or non-functional requirement.

---

## 1. User Onboarding

| ID | FR | Criterion | Verification Method |
|---|---|---|---|
| AC-001-1 | FR-001 | User sees the welcome message within 3 seconds of sending `/start` | Manual test |
| AC-001-2 | FR-001 | All languages with `isActive: true` in the database appear as options | API + UI test |
| AC-001-3 | FR-001 | Language buttons display native script names (e.g., "አማርኛ") | Visual inspection |
| AC-001-4 | FR-001 | If the welcome image fails to load, the welcome message still appears | Manual test (remove image) |
| AC-002-1 | FR-002 | Language preference is persisted to PostgreSQL via the API | Database query verification |
| AC-002-2 | FR-002 | Confirmation message is shown in the selected language | Manual test per language |
| AC-002-3 | FR-002 | Subsequent interactions use the selected language | Manual test flow |
| AC-003-1 | FR-003 | After closing and reopening the bot, the previously selected language is active | Session persistence test |
| AC-003-2 | FR-003 | Language data is stored server-side, not in-memory | Server restart test |
| AC-004-1 | FR-004 | The language change button is accessible from any screen | Navigation test |
| AC-004-2 | FR-004 | Changing the language updates the stored preference immediately | API + DB test |
| AC-005-1 | FR-005 | Each profile prompt has a clear "Skip" option | Visual inspection |
| AC-005-2 | FR-005 | No content is gated behind profile completion | Test browsing without profile |
| AC-005-3 | FR-005 | Profile data is stored with purpose documentation | Schema inspection |
| AC-006-1 | FR-006 | A record exists in the `users` table with Telegram chat ID and language code | Database query |
| AC-006-2 | FR-006 | Duplicate registration attempts are handled gracefully (idempotent) | API test (double POST) |

---

## 2. Content Browsing

| ID | FR | Criterion | Verification Method |
|---|---|---|---|
| AC-007-1 | FR-007 | Category titles are shown in the user's selected language | Manual test per language |
| AC-007-2 | FR-007 | If a category has no translation, the English title is used as fallback | Test with untranslated category |
| AC-007-3 | FR-007 | Categories with no published content are hidden | Test with empty category |
| AC-008-1 | FR-008 | Navigation is hierarchical: Category → Subcategory → Content item | Navigation flow test |
| AC-008-2 | FR-008 | Each level provides back navigation | Navigation test |
| AC-008-3 | FR-008 | Long descriptions are delivered readably within Telegram limits | Test with 4000+ char content |
| AC-009-1 | FR-009 | API content endpoints filter by `status = 'PUBLISHED'` | API integration test |
| AC-009-2 | FR-009 | Content in draft/review/rejected/archived status never appears in bot | Negative test |
| AC-010-1 | FR-010 | Title is displayed in bold or emphasized formatting | Visual inspection |
| AC-010-2 | FR-010 | Description text follows the title | Visual inspection |
| AC-010-3 | FR-010 | Media links are shown as clickable "▶ Watch Video" buttons | Manual test |
| AC-010-4 | FR-010 | Content without media links omits the video button | Test contentw/o media |
| AC-011-1 | FR-011 | Every content screen has "⬅ Back" and "🏠 Main Menu" buttons | Visual inspection |
| AC-011-2 | FR-011 | "Back" returns to the previous navigation level | Navigation test |
| AC-011-3 | FR-011 | "Main Menu" returns to the top-level persistent keyboard | Navigation test |
| AC-012-1 | FR-012 | Message is shown in the user's language when content is unavailable | Language-specific test |
| AC-012-2 | FR-012 | The message names the language and states content is coming soon | Visual inspection |

---

## 3. Questions & Assistance

| ID | FR | Criterion | Verification Method |
|---|---|---|---|
| AC-013-1 | FR-013 | Question text is stored in the `questions` table via the API | Database query |
| AC-013-2 | FR-013 | User receives a confirmation message after submitting | Manual test |
| AC-013-3 | FR-013 | Oversized questions are handled gracefully | Edge case test |
| AC-014-1 | FR-014 | Stored questions include the user's selected language code | Database query |
| AC-014-2 | FR-014 | Category context is recorded if the user was browsing a category | Context tracking test |
| AC-015-1 | FR-015 | Request text is stored in the `assistance_requests` table | Database query |
| AC-015-2 | FR-015 | User receives a confirmation message | Manual test |
| AC-015-3 | FR-015 | Requests appear in the admin dashboard queue | Dashboard test |
| AC-016-1 | FR-016 | Bot sends a Telegram message to the user with the response text | End-to-end test |
| AC-016-2 | FR-016 | Response includes a health disclaimer | Message content check |
| AC-016-3 | FR-016 | If delivery fails, the failure is logged | Log inspection |
| AC-018-1 | FR-018 | Disclaimer text is configurable by Super Administrator | Admin config test |
| AC-018-2 | FR-018 | Disclaimer is shown once per question flow | Manual test |
| AC-018-3 | FR-018 | Minimum disclaimer content includes medical advice warning | Content verification |

---

## 4. Content Management

| ID | FR | Criterion | Verification Method |
|---|---|---|---|
| AC-020-1 | FR-020 | Invalid lifecycle transitions are rejected by the API | API negative test |
| AC-020-2 | FR-020 | Each transition is logged in the audit system | Audit log query |
| AC-020-3 | FR-020 | Only reviewers can approve/reject | RBAC test |
| AC-020-4 | FR-020 | Only content managers/admins can publish | RBAC test |
| AC-022-1 | FR-022 | Categories can be created with names in each supported language | Dashboard test |
| AC-022-2 | FR-022 | Categories can be reordered | Dashboard test |
| AC-022-3 | FR-022 | Deleting a category with published content is prevented | API negative test |
| AC-023-1 | FR-023 | Unpublished content is immediately removed from bot | Bot test after unpublish |
| AC-025-1 | FR-025 | Dashboard shows visual status badges with correct colors | Visual inspection |
| AC-025-2 | FR-025 | Content list is filterable by status | Dashboard filter test |

---

## 5. Multilingual Content

| ID | FR | Criterion | Verification Method |
|---|---|---|---|
| AC-026-1 | FR-026 | Each content item has a base language record | Schema verification |
| AC-026-2 | FR-026 | Translation records are linked to the base content item | Relationship test |
| AC-027-1 | FR-027 | Translators see only content for their assigned language(s) | RBAC test |
| AC-028-1 | FR-028 | Each translation has its own review status | Schema verification |
| AC-029-1 | FR-029 | English is shown when user's language content is unavailable | Fallback test |
| AC-029-2 | FR-029 | Fallback notice is displayed | Visual inspection |
| AC-030-1 | FR-030 | Dashboard shows content vs. language translation matrix | Dashboard test |

---

## 6. RBAC & Security

| ID | FR/SEC | Criterion | Verification Method |
|---|---|---|---|
| AC-036-1 | FR-036 | Users can only access features permitted by their role(s) | RBAC test per role |
| AC-037-1 | FR-037 | Staff accounts can be created with role assignments | Admin dashboard test |
| AC-037-2 | FR-037 | Deactivated accounts cannot log in | Auth test |
| AC-039-1 | FR-039 | Direct API calls without authorization return 403 | API test (missing/wrong token) |
| AC-SEC-001 | SEC-001 | Unauthenticated requests to protected endpoints return 401 | API test |
| AC-SEC-002 | SEC-002 | Stored passwords are bcrypt hashes | Database inspection |
| AC-SEC-004 | SEC-004 | Malformed input is rejected with appropriate error | Fuzzing / validation test |
| AC-SEC-006 | SEC-006 | Login rate limited to 10 attempts per IP per 15 min | Rate limit test |
| AC-SEC-012 | SEC-012 | PostgreSQL port not exposed publicly | Network scan |

---

## 7. Audit Logging

| ID | FR | Criterion | Verification Method |
|---|---|---|---|
| AC-045-1 | FR-045 | Content lifecycle transitions are logged | Database query after transitions |
| AC-046-1 | FR-046 | Role changes are logged with timestamps | Database query after role change |
| AC-047-1 | FR-047 | Auth events are logged including failed attempts | Auth failure test + log check |
| AC-048-1 | FR-048 | Audit logs are searchable and filterable | Dashboard search test |
| AC-049-1 | FR-049 | Audit log entries cannot be modified via API | API negative test (PUT/DELETE) |

---

## 8. Non-Functional

| ID | NFR | Criterion | Verification Method |
|---|---|---|---|
| AC-NFR-001 | NFR-001 | p95 API response ≤ 500ms for content GET endpoints | Load test |
| AC-NFR-002 | NFR-002 | Bot responds within 3 seconds for 95% of interactions | Timing test |
| AC-NFR-004 | NFR-004 | System stable at 500 concurrent users | Load test |
| AC-NFR-006 | NFR-006 | New language addable without code deployment | Admin config test |
| AC-NFR-008 | NFR-008 | Bot retries failed API calls 3 times with backoff | Unit test |
| AC-NFR-013 | NFR-013 | Logs produced in structured JSON format | Log output inspection |
| AC-NFR-015 | NFR-015 | Ethiopic script characters stored and retrieved correctly | UTF-8 round-trip test |

# Functional Requirements — Detailed Specification

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21  
> **Cross-Reference:** [SRS.md](./SRS.md) for summary table

---

## 1. User Onboarding (FR-001 — FR-006)

### FR-001 — Welcome Message and Language Selection

**Description:** When a new or returning user sends the `/start` command to the Telegram bot, the system SHALL present a welcome message and a language selection interface.

**Reason:** First interaction must set the language context for all subsequent interactions. Users who speak different Ethiopian languages need immediate access to a language selector.

**Priority:** Must Have

**Related Role:** End User

**Detailed Behavior:**
1. User sends `/start` to the bot
2. Bot sends a welcome message in English and Amharic: "Welcome to TenaLink / እንኳን ወደ ቴናሊንክ በደህና መጡ"
3. Bot displays an inline keyboard with one button per active language, showing the native language name
4. The welcome image (`tena.jpg`) is sent if available; graceful fallback if not
5. Buttons are arranged vertically or in rows of 2 for readability

**Acceptance Criteria:**
- AC-001-1: User sees the welcome message within 3 seconds of sending `/start`
- AC-001-2: All languages with `isActive: true` in the database appear as options
- AC-001-3: Language buttons display native script names (e.g., "አማርኛ" not "Amharic")
- AC-001-4: If the welcome image fails to load, the welcome message still appears

**Dependencies:** Language configuration data must exist in the database

---

### FR-002 — Language Selection Processing

**Description:** When a user selects a language, the system SHALL save the preference and confirm the selection.

**Priority:** Must Have

**Detailed Behavior:**
1. User taps a language button
2. Backend API receives the selection via the bot
3. User record is created (if new) or updated with the language preference
4. Bot confirms the selection in the chosen language
5. Main menu is displayed in the chosen language

**Acceptance Criteria:**
- AC-002-1: Language preference is persisted to PostgreSQL via the API
- AC-002-2: Confirmation message is shown in the selected language
- AC-002-3: Subsequent interactions use the selected language

---

### FR-003 — Language Persistence

**Description:** The user's language preference SHALL persist across bot sessions.

**Priority:** Must Have

**Detailed Behavior:**
1. When a user interacts with the bot, the system checks their stored language preference
2. If a preference exists, the bot uses it without re-prompting
3. If no preference exists (new user), the bot shows the language selection

**Acceptance Criteria:**
- AC-003-1: After closing and reopening the bot, the previously selected language is active
- AC-003-2: Language data is stored server-side (not in Telegram client or in-memory)

---

### FR-004 — Change Language

**Description:** Users SHALL be able to change their language at any time.

**Priority:** Must Have

**Detailed Behavior:**
1. A persistent keyboard button "🌐 Language / ቋንቋ" is always visible
2. Tapping it shows the inline language selection keyboard
3. The user selects a new language; the preference is updated
4. All subsequent interactions use the new language

**Acceptance Criteria:**
- AC-004-1: The language change button is accessible from any screen
- AC-004-2: Changing the language updates the stored preference immediately

---

### FR-005 — Optional Profile Collection

**Description:** The system SHALL optionally collect gender and relationship context information, only when ethically justified for content relevance.

**Priority:** Should Have

**Detailed Behavior:**
1. After language selection, the bot may ask: "Who is this health information for?" with options like: Myself, My partner, My child, A family member
2. The bot may ask gender when relevant to content filtering
3. Each prompt includes a "Skip" option
4. Skipping does not limit access to any content

**Acceptance Criteria:**
- AC-005-1: Each profile prompt has a clear "Skip" option
- AC-005-2: No content is gated behind profile completion
- AC-005-3: Profile data is stored with purpose documentation

---

### FR-006 — User Registration

**Description:** The system SHALL create a user record via the backend API on first interaction.

**Priority:** Must Have

**Detailed Behavior:**
1. When a Telegram user first interacts with the bot, the bot calls the API to register the user
2. The API creates a record with: Telegram chat ID, selected language, registration timestamp
3. If the user already exists, the API returns the existing record
4. No Telegram profile data (name, phone, photo) is stored without explicit consent

**Acceptance Criteria:**
- AC-006-1: A record exists in the `users` table with the Telegram chat ID and language code
- AC-006-2: Duplicate registration attempts are handled gracefully (idempotent)

---

## 2. Health Content Browsing (FR-007 — FR-012)

### FR-007 — Display Categories in User Language

**Description:** The bot SHALL show health content categories with titles in the user's selected language.

**Priority:** Must Have

**Detailed Behavior:**
1. When the user taps "📚 Learn" or navigates to content browsing
2. The bot calls the API for categories in the user's language
3. Categories are displayed as inline keyboard buttons with localized titles
4. Categories are ordered by configured display order

**Acceptance Criteria:**
- AC-007-1: Category titles are shown in the user's selected language
- AC-007-2: If a category has no translation in the user's language, the English title is used
- AC-007-3: Categories with no published content are hidden

---

### FR-008 — Browse Subcategories and Content

**Description:** Users SHALL be able to navigate from categories through subcategories to individual content items.

**Priority:** Must Have

**Detailed Behavior:**
1. User taps a category button
2. Bot shows subcategories within that category as buttons
3. User taps a subcategory to see the content item
4. Content items display title, description text, and optional media link

**Acceptance Criteria:**
- AC-008-1: Navigation is hierarchical: Category → Subcategory → Content item
- AC-008-2: Each level provides back navigation
- AC-008-3: Long descriptions are delivered in a readable format within Telegram limits (4096 chars)

---

### FR-009 — Content Publication Filter

**Description:** Only published, approved content SHALL appear in the bot.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-009-1: API content endpoints filter by `status = 'PUBLISHED'`
- AC-009-2: Content in draft, under review, rejected, or archived status never appears
- AC-009-3: Verification test confirms non-published content is not returned

---

### FR-010 — Content Item Display

**Description:** Each content item SHALL include a title, description, and optional media link.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-010-1: Title is displayed in bold or emphasized formatting
- AC-010-2: Description text follows the title
- AC-010-3: Media links (e.g., YouTube) are shown as clickable buttons labeled "▶ Watch Video"
- AC-010-4: Content without media links omits the video button

---

### FR-011 — Navigation Controls

**Description:** The bot SHALL provide back, main menu, and category re-selection controls.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-011-1: Every content screen has "⬅ Back" and "🏠 Main Menu" buttons
- AC-011-2: "Back" returns to the previous navigation level
- AC-011-3: "Main Menu" returns to the top-level persistent keyboard

---

### FR-012 — No Content Available Message

**Description:** When a category has no content in the user's language, a clear message SHALL be shown.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-012-1: Message is shown in the user's language (or English if unavailable)
- AC-012-2: The message names the language and states content is coming soon
- AC-012-3: The user is offered navigation back to categories

---

## 3. Questions & Assistance (FR-013 — FR-018)

### FR-013 — Submit Text Questions

**Description:** Users SHALL be able to submit health-related questions as text messages.

**Priority:** Must Have

**Detailed Behavior:**
1. User selects a "Ask a Question" option from a menu or command
2. Bot displays a health disclaimer (FR-018)
3. User types their question
4. Bot sends the question to the API with user context (language, active category)
5. Bot confirms receipt to the user

**Acceptance Criteria:**
- AC-013-1: Question text is stored in the `questions` table via the API
- AC-013-2: User receives a confirmation message
- AC-013-3: Questions longer than the API limit are handled gracefully

---

### FR-014 — Question Categorization

**Description:** Questions SHALL be tagged with the user's current language and topic context.

**Priority:** Should Have

**Acceptance Criteria:**
- AC-014-1: Stored questions include the user's selected language code
- AC-014-2: If the user was browsing a specific category when they asked, that category is recorded

---

### FR-015 — Assistance Requests

**Description:** Users SHALL be able to submit general assistance requests.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-015-1: Request text is stored in the `assistance_requests` table
- AC-015-2: User receives a confirmation message
- AC-015-3: Requests appear in the admin dashboard queue

---

### FR-016 — Response Notification

**Description:** Users SHALL be notified via Telegram when staff respond to their question.

**Priority:** Should Have

**Acceptance Criteria:**
- AC-016-1: Bot sends a Telegram message to the user with the response text
- AC-016-2: Response includes a health disclaimer (SAF-004)
- AC-016-3: If message delivery fails, the failure is logged

---

### FR-017 — Voice Message Submission (Future)

**Description:** Users SHALL be able to submit voice messages as questions.

**Priority:** Could Have (future phase)

---

### FR-018 — Health Disclaimer

**Description:** A health disclaimer SHALL be shown before question submission.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-018-1: Disclaimer text is configurable by Super Administrator
- AC-018-2: Disclaimer is shown once per question flow
- AC-018-3: Minimum disclaimer content: "This is not medical advice. For urgent health concerns, contact a healthcare professional or your local emergency service."

---

## 4. Content Management (FR-019 — FR-025)

*These requirements define the admin dashboard content management capabilities. See [SRS.md](./SRS.md) Section 6.4 for the summary table. Detailed acceptance criteria are in [AcceptanceCriteria.md](./AcceptanceCriteria.md).*

### FR-019 — Create Content

**Description:** Content Managers SHALL create content items with title, body text, category assignment, and optional media references.

**Detailed Behavior:**
1. Content Manager navigates to "Content" → "Create New"
2. Fills in: title (required), body text (required, supports rich text), category (required), media URLs (optional)
3. Saves as draft
4. Draft appears in their content list

**Priority:** Must Have

---

### FR-020 — Content Lifecycle Enforcement

**Description:** The system SHALL enforce the following content lifecycle:

```
Draft → Under Review → Approved → Published
                    ↘ Rejected → Draft (revised)
Published → Unpublished
Published → Archived
```

**Priority:** Must Have

**Acceptance Criteria:**
- AC-020-1: Invalid transitions (e.g., Draft → Published) are rejected by the API with an error
- AC-020-2: Each transition is logged in the audit system with actor and timestamp
- AC-020-3: Only reviewers can transition from "Under Review" to "Approved" or "Rejected"
- AC-020-4: Only content managers or admins can transition from "Approved" to "Published"

---

### FR-021 — Assign Content to Categories

**Priority:** Must Have

**Acceptance Criteria:**
- AC-021-1: Content can be assigned to one or more categories
- AC-021-2: Category assignment is editable until content is published

---

### FR-022 — Category Management

**Priority:** Must Have

**Acceptance Criteria:**
- AC-022-1: Categories can be created with a name in each supported language
- AC-022-2: Categories can be reordered to control display position in the bot
- AC-022-3: Deleting a category with published content is prevented

---

### FR-023 — Unpublish Content

**Priority:** Must Have

**Acceptance Criteria:**
- AC-023-1: Unpublished content is immediately removed from bot responses
- AC-023-2: The action is recorded in the audit log

---

### FR-024 — Archive Content

**Priority:** Should Have

**Acceptance Criteria:**
- AC-024-1: Archived content is removed from bot responses
- AC-024-2: Archived content is preserved in the database for historical reference
- AC-024-3: Archive date is recorded

---

### FR-025 — Content Status Display

**Priority:** Must Have

**Acceptance Criteria:**
- AC-025-1: Dashboard shows visual status badges: Draft (gray), Under Review (yellow), Approved (blue), Published (green), Archived (gray strikethrough)
- AC-025-2: Content list is filterable by status

---

## 5. Multilingual Content (FR-026 — FR-030)

### FR-026 — Base Language + Translations Model

**Description:** Content is created in a base language (English) with separate translation records for each supported language.

**Priority:** Must Have

**Acceptance Criteria:**
- AC-026-1: Each content item has a base language record
- AC-026-2: Translation records are linked to the base content item
- AC-026-3: A content item can exist with zero translations (English only)

---

### FR-027 — Translator Content Access

**Priority:** Must Have

**Acceptance Criteria:**
- AC-027-1: Translators see only content for their assigned language(s)
- AC-027-2: Translators can create and edit translations but not the base content

---

### FR-028 — Independent Translation Review

**Priority:** Should Have

**Acceptance Criteria:**
- AC-028-1: Each translation has its own review status
- AC-028-2: Approving an Amharic translation does not affect the status of other translations

---

### FR-029 — Language Fallback

**Priority:** Must Have

**Acceptance Criteria:**
- AC-029-1: When content is unavailable in the user's language, English is shown
- AC-029-2: The bot indicates that the content is being shown in English as a fallback

---

### FR-030 — Translation Coverage Report

**Priority:** Should Have

**Acceptance Criteria:**
- AC-030-1: Dashboard shows a table with content items as rows and languages as columns
- AC-030-2: Each cell shows translation status (not started, in progress, completed, published)

---

## 6. Question & Request Management (FR-031 — FR-035)

### FR-031 — Question Queue

**Priority:** Must Have

**Acceptance Criteria:**
- AC-031-1: Support agents see pending questions sorted by submission date (oldest first)
- AC-031-2: Filters available: status (pending, answered, escalated), language, date range
- AC-031-3: Each question shows submitter's language, category context, and submission timestamp

---

### FR-032 — Respond to Questions

**Priority:** Must Have

**Acceptance Criteria:**
- AC-032-1: Support agent can type a response and submit it
- AC-032-2: Response is delivered to the user via the Telegram bot
- AC-032-3: Question status changes to "Answered"
- AC-032-4: Health disclaimer is appended to the response

---

### FR-033 — Assistance Request Queue

**Priority:** Must Have

**Acceptance Criteria:**
- AC-033-1: Dashboard shows assistance requests with user context
- AC-033-2: Requests can be marked as "In Progress" or "Resolved"

---

### FR-034 — Question Escalation

**Priority:** Should Have

**Acceptance Criteria:**
- AC-034-1: Agents can flag a question as "Escalated" with a reason
- AC-034-2: Escalated questions appear in a separate view for administrators

---

### FR-035 — Response Time Tracking

**Priority:** Should Have

**Acceptance Criteria:**
- AC-035-1: Time from submission to response is recorded and displayed
- AC-035-2: Average response time is available in reports

---

## 7. RBAC, Notifications, Audit Logging (FR-036 — FR-049)

*Detailed specifications for these requirements are documented in the [SRS](./SRS.md) Sections 6.7–6.9 and the [Authentication & Authorization](../api/AuthenticationAndAuthorization.md) document. Acceptance criteria are in [AcceptanceCriteria.md](./AcceptanceCriteria.md).*

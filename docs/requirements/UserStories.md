# User Stories

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## Story Format

Each story follows the format:

> **As a** [role], **I want to** [action], **so that** [benefit].

Stories reference related Functional Requirements (FR-xxx) from the [SRS](./SRS.md).

---

## 1. End User Stories (Telegram Bot)

### US-001 — Language Selection
**As an** end user, **I want to** select my preferred language when I first start the bot, **so that** I receive health information in a language I understand.

- **Priority:** Must Have
- **Related FRs:** FR-001, FR-002, FR-003
- **Acceptance Criteria:**
  - On `/start`, I see a list of active languages with native labels
  - After selection, all bot messages and content appear in my chosen language where available
  - My language preference persists across sessions

### US-002 — Change Language
**As an** end user, **I want to** change my language at any time, **so that** I can switch languages without restarting the bot.

- **Priority:** Must Have
- **Related FRs:** FR-004
- **Acceptance Criteria:**
  - A persistent keyboard button or command allows me to access language selection
  - Changing the language immediately affects subsequent messages and content

### US-003 — Browse Health Categories
**As an** end user, **I want to** see a list of health topic categories in my language, **so that** I can find relevant health information.

- **Priority:** Must Have
- **Related FRs:** FR-007, FR-008
- **Acceptance Criteria:**
  - I see categories (e.g., Family Planning, Maternal Health) in my selected language
  - I can tap a category to see subcategories or content items

### US-004 — Read Health Content
**As an** end user, **I want to** read detailed health information on a specific topic, **so that** I can learn about health subjects that concern me.

- **Priority:** Must Have
- **Related FRs:** FR-009, FR-010, FR-011
- **Acceptance Criteria:**
  - Content displays title, description, and optional video link
  - I can navigate back to the category or main menu
  - Only published and approved content is shown

### US-005 — Content Unavailable Notice
**As an** end user browsing in a language with incomplete content, **I want to** see a clear message when content is not yet available in my language, **so that** I understand the gap and am not confused.

- **Priority:** Must Have
- **Related FRs:** FR-012, FR-029
- **Acceptance Criteria:**
  - I see a message such as "Content in [Language] is coming soon"
  - I am offered the option to view content in English as a fallback

### US-006 — Submit a Health Question
**As an** end user, **I want to** submit a health-related question through the bot, **so that** I can receive guidance from a qualified support agent.

- **Priority:** Must Have
- **Related FRs:** FR-013, FR-014, FR-018
- **Acceptance Criteria:**
  - I see a health disclaimer before submitting my question
  - I receive confirmation that my question was submitted
  - The question is stored with my language and topic context

### US-007 — Receive Response to My Question
**As an** end user, **I want to** be notified when my question is answered, **so that** I can read the response without repeatedly checking.

- **Priority:** Should Have
- **Related FRs:** FR-016
- **Acceptance Criteria:**
  - I receive a Telegram message with the response
  - The response includes a standard health disclaimer

### US-008 — Submit an Assistance Request
**As an** end user, **I want to** submit a general assistance request, **so that** I can ask for help beyond reading content.

- **Priority:** Must Have
- **Related FRs:** FR-015
- **Acceptance Criteria:**
  - I can write a request and submit it
  - I receive confirmation that the request was received

### US-009 — Provide Profile Information
**As an** end user, **I want to** optionally provide gender and relationship context, **so that** the bot can show me more relevant health content.

- **Priority:** Should Have
- **Related FRs:** FR-005
- **Acceptance Criteria:**
  - I am asked for profile information with an explanation of why it's being collected
  - I can skip the prompt and still use the bot fully
  - My profile information is stored securely

### US-010 — Request Data Deletion
**As an** end user, **I want to** request deletion of my personal data, **so that** I have control over my information.

- **Priority:** Should Have
- **Related FRs:** PRV-005
- **Acceptance Criteria:**
  - I can send a command or select an option to request data deletion
  - I receive confirmation that my request was processed

---

## 2. Super Administrator Stories

### US-011 — Manage Staff Accounts
**As a** super administrator, **I want to** create, modify, and deactivate staff accounts, **so that** I control who has access to the admin dashboard.

- **Priority:** Must Have
- **Related FRs:** FR-037, FR-038, FR-040
- **Acceptance Criteria:**
  - I can create a new staff account with email, password, and role assignment
  - I can deactivate accounts; deactivated users cannot log in
  - Deactivated accounts are preserved for audit purposes

### US-012 — Assign Roles
**As a** super administrator, **I want to** assign one or more roles to each staff member, **so that** each person has only the permissions they need.

- **Priority:** Must Have
- **Related FRs:** FR-036, FR-038
- **Acceptance Criteria:**
  - I can assign multiple roles to a single staff member
  - Changes to roles take effect immediately
  - Role changes are recorded in the audit log

### US-013 — View Audit Logs
**As a** super administrator, **I want to** view audit logs of all important platform actions, **so that** I can monitor activity and investigate issues.

- **Priority:** Must Have
- **Related FRs:** FR-045, FR-046, FR-047, FR-048
- **Acceptance Criteria:**
  - I can view logs filtered by date range, actor, and action type
  - Logs show who performed an action, what was done, and when
  - Logs are immutable and cannot be modified

### US-014 — Manage Languages
**As a** super administrator, **I want to** add, enable, or disable supported languages, **so that** language availability is controlled centrally.

- **Priority:** Must Have
- **Related FRs:** NFR-006
- **Acceptance Criteria:**
  - I can add a new language with its ISO code and native name
  - I can enable/disable languages; disabled languages are hidden from the bot
  - No code deployment is needed to add a new language

### US-015 — Manage System Configuration
**As a** super administrator, **I want to** configure system settings (e.g., disclaimer text, session timeout), **so that** the platform behavior can be adjusted without code changes.

- **Priority:** Should Have
- **Acceptance Criteria:**
  - I can edit configurable system settings through the dashboard
  - Changes take effect within minutes

---

## 3. Content Manager Stories

### US-016 — Create Health Content
**As a** content manager, **I want to** create new health content items with title, body, category, and optional media links, **so that** new health information is available for review and publication.

- **Priority:** Must Have
- **Related FRs:** FR-019, FR-021
- **Acceptance Criteria:**
  - I can enter a title, rich text body, select a category, and add media URLs
  - The content is saved as a draft
  - I can see the draft in my content list

### US-017 — Edit Draft Content
**As a** content manager, **I want to** edit health content that is in draft status, **so that** I can refine content before submitting it for review.

- **Priority:** Must Have
- **Related FRs:** FR-020
- **Acceptance Criteria:**
  - I can edit title, body, category, and media links of my own drafts
  - Edits are saved and reflected in the draft view

### US-018 — Submit Content for Review
**As a** content manager, **I want to** submit content for health review, **so that** it can be verified by a qualified reviewer before publication.

- **Priority:** Must Have
- **Related FRs:** FR-020
- **Acceptance Criteria:**
  - I can change content status from "Draft" to "Under Review"
  - The Health Content Reviewer is notified
  - I cannot publish content that has not been through review

### US-019 — Publish Approved Content
**As a** content manager, **I want to** publish content that has been approved by a reviewer, **so that** users can access it through the bot.

- **Priority:** Must Have
- **Related FRs:** FR-023
- **Acceptance Criteria:**
  - Only content with "Approved" status can be published
  - Published content appears in the bot within 5 minutes
  - Publication is recorded in the audit log

### US-020 — Manage Categories
**As a** content manager, **I want to** create, edit, and reorder health content categories, **so that** content is organized logically for users.

- **Priority:** Must Have
- **Related FRs:** FR-022
- **Acceptance Criteria:**
  - I can create new categories with multilingual names
  - I can reorder categories to control display order
  - Changes appear in the bot within 5 minutes

### US-021 — View Translation Coverage
**As a** content manager, **I want to** see which content has been translated into which languages, **so that** I can identify translation gaps and prioritize work.

- **Priority:** Should Have
- **Related FRs:** FR-030
- **Acceptance Criteria:**
  - I see a matrix showing content items vs. languages with translation status
  - I can filter by category

---

## 4. Translator Stories

### US-022 — Add Translation
**As a** translator, **I want to** add a translation of a content item in my assigned language, **so that** users in that language can access the content.

- **Priority:** Must Have
- **Related FRs:** FR-026, FR-027
- **Acceptance Criteria:**
  - I can see content items that need translation in my assigned language(s)
  - I can enter the translated title and body text
  - The translation is saved and marked for review

### US-023 — Edit Translation
**As a** translator, **I want to** edit a translation I previously submitted, **so that** I can correct errors or improve the text.

- **Priority:** Must Have
- **Related FRs:** FR-027
- **Acceptance Criteria:**
  - I can edit translations I authored
  - Edits reset the translation to "pending review" status

---

## 5. Health Content Reviewer Stories

### US-024 — Review Content for Accuracy
**As a** health content reviewer, **I want to** review health content submitted for approval, **so that** only accurate and safe information is published to users.

- **Priority:** Must Have
- **Related FRs:** FR-020, SAF-002
- **Acceptance Criteria:**
  - I see a queue of content items with "Under Review" status
  - I can read the full content and any associated translations
  - I can approve or reject with written feedback

### US-025 — Approve or Reject Content
**As a** health content reviewer, **I want to** approve or reject content with feedback, **so that** content managers know what needs to change.

- **Priority:** Must Have
- **Related FRs:** FR-020
- **Acceptance Criteria:**
  - Approved content becomes available for publication
  - Rejected content returns to "Draft" with my feedback visible to the content manager
  - My decision is recorded in the audit log

---

## 6. Support Agent Stories

### US-026 — View User Questions
**As a** support agent, **I want to** see incoming user questions with relevant context, **so that** I can prepare appropriate responses.

- **Priority:** Must Have
- **Related FRs:** FR-031
- **Acceptance Criteria:**
  - I see a list of unanswered questions sorted by submission date
  - Each question shows the user's language, topic context, and submission time
  - I can filter by language and status

### US-027 — Respond to User Questions
**As a** support agent, **I want to** compose and send responses to user questions, **so that** users receive helpful information.

- **Priority:** Must Have
- **Related FRs:** FR-032, SAF-004
- **Acceptance Criteria:**
  - I can write a response and submit it
  - A health disclaimer is automatically appended to the response
  - The response is delivered to the user via Telegram
  - The question is marked as "Answered"

### US-028 — Escalate a Question
**As a** support agent, **I want to** escalate a question I cannot answer, **so that** it receives attention from a more qualified person.

- **Priority:** Should Have
- **Related FRs:** FR-034
- **Acceptance Criteria:**
  - I can flag a question as "Escalated" with a reason
  - Escalated questions appear in the administrator's queue

---

## 7. Analyst Stories

### US-029 — View Usage Reports
**As an** analyst, **I want to** view platform usage data and reports, **so that** I can understand user behavior and content effectiveness.

- **Priority:** Should Have
- **Acceptance Criteria:**
  - I see aggregated data on active users, popular topics, questions submitted, and language distribution
  - Data is presented in charts and tables
  - I cannot modify any data

### US-030 — View Audit Logs (Read-Only)
**As an** analyst, **I want to** view audit logs, **so that** I can analyze platform activity for reporting purposes.

- **Priority:** Should Have
- **Related FRs:** FR-048
- **Acceptance Criteria:**
  - I have read-only access to the same audit logs as the Super Administrator
  - I can search and filter logs
  - I cannot modify any records

# Software Requirements Specification (SRS)

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21  
> **Status:** Draft — Pending Stakeholder Review

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Purpose](#2-purpose)
3. [Scope](#3-scope)
4. [Stakeholders](#4-stakeholders)
5. [User Types and Roles](#5-user-types-and-roles)
6. [Functional Requirements](#6-functional-requirements)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [Security Requirements](#8-security-requirements)
9. [Health-Safety Requirements](#9-health-safety-requirements)
10. [Privacy and Data-Retention Requirements](#10-privacy-and-data-retention-requirements)
11. [System Constraints](#11-system-constraints)
12. [Risks and Mitigations](#12-risks-and-mitigations)
13. [Assumptions](#13-assumptions)
14. [References](#14-references)

---

## 1. Introduction

This Software Requirements Specification defines the requirements for **TenaLink**, a multilingual health information and assistance platform. TenaLink delivers curated health education content through a Telegram bot and provides administrative tools through a React web dashboard. Both interfaces communicate exclusively through a central Node.js/Express.js backend API.

This document uses the MoSCoW prioritization method:
- **Must Have (M):** Essential for MVP launch
- **Should Have (S):** Important but not blocking launch
- **Could Have (C):** Desirable if time and resources permit

---

## 2. Purpose

### 2.1 Document Purpose

This SRS serves as the authoritative specification for TenaLink's functional behavior, quality attributes, security constraints, and health-safety requirements. It provides:

- A contract between stakeholders and development teams
- A basis for test planning and acceptance criteria
- A reference for architecture and design decisions

### 2.2 Platform Purpose

TenaLink aims to:

1. Provide accessible, accurate health information in underserved Ethiopian languages
2. Enable community members to seek health guidance through a familiar messaging interface (Telegram)
3. Empower health organizations to manage and distribute multilingual content at scale
4. Create a feedback loop where user questions inform future content development
5. Maintain strict health-safety boundaries (no diagnosis, no treatment recommendations)

---

## 3. Scope

### 3.1 In Scope

- Telegram bot for end users to browse health content, select language, ask questions, and submit assistance requests
- React admin dashboard for content management, user question review, and platform administration
- Node.js/Express.js backend API serving both interfaces
- PostgreSQL database managed through Prisma ORM
- Role-based access control for administrative functions
- Content lifecycle management (draft → review → published → archived)
- Audit logging for administrative actions
- Multilingual support infrastructure for 7+ languages

### 3.2 Out of Scope

- Medical diagnosis or treatment recommendation engine
- Integration with electronic health record systems (EHR)
- E-commerce or payment processing
- Social media features (user-to-user messaging, forums)
- Mobile native applications (iOS/Android)
- SMS/USSD channels (future phase)
- AI-powered chatbot responses

---

## 4. Stakeholders

| Stakeholder | Interest | Involvement |
|---|---|---|
| **Project Owner** | Overall platform vision and direction | Approve requirements, prioritize features |
| **End Users** | Access to reliable health information in their language | Use Telegram bot, provide feedback |
| **Health Content Experts** | Accuracy of health information | Review and approve health content |
| **Development Team** | Clear, implementable requirements | Build and maintain the platform |
| **Content Translators** | Translation workflow efficiency | Translate content across languages |
| **Health Organizations** | Content distribution channel | Potentially provide or review content |

---

## 5. User Types and Roles

### 5.1 Role Definitions

| Role | Description | Access Channel |
|---|---|---|
| **End User** | General public accessing health information through Telegram | Telegram Bot |
| **Super Administrator** | Full platform access; manages roles, configuration, and system settings | Admin Dashboard |
| **Content Manager** | Creates, edits, and organizes health content; manages categories | Admin Dashboard |
| **Translator** | Translates content into assigned languages; submits translations for review | Admin Dashboard |
| **Health Content Reviewer** | Reviews and approves health content for accuracy and safety before publication | Admin Dashboard |
| **Support Agent** | Reviews and responds to user questions and assistance requests | Admin Dashboard |
| **Analyst** | Read-only access to reports, usage data, and platform metrics | Admin Dashboard |

### 5.2 Permission Matrix

| Action | End User | Super Admin | Content Manager | Translator | Health Reviewer | Support Agent | Analyst |
|---|---|---|---|---|---|---|---|
| Browse published content | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Select language | ✅ | — | — | — | — | — | — |
| Submit question | ✅ | — | — | — | — | — | — |
| Submit assistance request | ✅ | — | — | — | — | — | — |
| Create content (draft) | — | ✅ | ✅ | — | — | — | — |
| Edit own draft content | — | ✅ | ✅ | — | — | — | — |
| Edit any content | — | ✅ | — | — | — | — | — |
| Submit translation | — | ✅ | — | ✅ | — | — | — |
| Review content for accuracy | — | ✅ | — | — | ✅ | — | — |
| Approve/reject content | — | ✅ | — | — | ✅ | — | — |
| Publish content | — | ✅ | ✅* | — | — | — | — |
| Unpublish content | — | ✅ | ✅* | — | — | — | — |
| Archive content | — | ✅ | ✅ | — | — | — | — |
| Respond to user questions | — | ✅ | — | — | — | ✅ | — |
| Manage categories | — | ✅ | ✅ | — | — | — | — |
| View reports & analytics | — | ✅ | — | — | — | — | ✅ |
| Manage user roles | — | ✅ | — | — | — | — | — |
| View audit logs | — | ✅ | — | — | — | — | ✅ |
| Manage system settings | — | ✅ | — | — | — | — | — |
| Manage languages | — | ✅ | — | — | — | — | — |

> *\* Content Managers can only publish/unpublish content that has been approved by a Health Content Reviewer.*

### 5.3 Principle of Least Privilege

- Each role is granted the minimum permissions necessary for its responsibilities
- No role should have write access to data outside its domain
- Super Administrator is the only role that can escalate privileges
- All elevated actions are recorded in the audit log

---

## 6. Functional Requirements

### 6.1 Telegram Bot — User Onboarding

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-001 | The bot SHALL present a welcome message with language selection when a user sends `/start` | M | End User | User sees welcome message and language options within 3 seconds of sending `/start` |
| FR-002 | The bot SHALL support language selection from the list of active languages configured in the system | M | End User | All languages marked as active in the database appear as selectable options |
| FR-003 | The bot SHALL persist the user's language preference across sessions | M | End User | After selecting a language and restarting the bot, the previously selected language is still active |
| FR-004 | The bot SHALL allow users to change their language preference at any time using a persistent keyboard button or command | M | End User | User can access language selection from any point in the conversation |
| FR-005 | The bot SHALL collect optional profile information (gender, who the information is for) where ethically justified for content relevance | S | End User | Profile prompts are optional and can be skipped; the bot functions without this data |
| FR-006 | The bot SHALL register new users in the system via the backend API on first interaction | M | End User | A user record is created in PostgreSQL with Telegram chat ID and selected language |

### 6.2 Health Content Browsing

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-007 | The bot SHALL display health content categories based on the user's selected language | M | End User | Categories are shown with titles in the user's language; fallback to English if translation is unavailable |
| FR-008 | The bot SHALL allow users to browse subcategories and individual content items within categories | M | End User | Users can navigate category → subcategory → content item and back |
| FR-009 | The bot SHALL display only content that has been published and approved | M | End User | Draft, pending review, or archived content never appears in the bot |
| FR-010 | Each content item SHALL include a title, description, and optional media link (e.g., video URL) | M | End User | Content items display title, description text, and a clickable video link when available |
| FR-011 | The bot SHALL support navigation controls: back, main menu, and category selection | M | End User | Users can navigate backward and to the main menu from any content screen |
| FR-012 | The bot SHALL display a message when no content is available for the selected language in a category | M | End User | User sees a clear message like "Content in [Language] is coming soon" instead of an empty screen |

### 6.3 User Questions & Assistance Requests

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-013 | The bot SHALL allow users to submit text questions | M | End User | User can type a question and receive confirmation that it was submitted |
| FR-014 | The bot SHALL categorize questions by topic and language | S | End User | Submitted questions are tagged with the user's current language and active category context |
| FR-015 | The bot SHALL allow users to submit general assistance requests | M | End User | User can request assistance and receive confirmation; request details are stored |
| FR-016 | The bot SHALL send a notification to the user when a staff member responds to their question | S | End User | User receives a Telegram message with the staff response |
| FR-017 | The bot SHALL support voice message submission for questions (future) | C | End User | Voice messages are stored and flagged for staff review |
| FR-018 | The bot SHALL display a health disclaimer before accepting user questions | M | End User | Disclaimer states that responses are not medical advice and urgent cases should contact healthcare professionals |

### 6.4 Content Management

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-019 | The admin dashboard SHALL allow Content Managers to create new health content items with title, body text, category, and optional media references | M | Content Manager | A new content item is saved as a draft with all specified fields |
| FR-020 | The admin dashboard SHALL enforce a content lifecycle: Draft → Under Review → Approved → Published → Archived | M | Content Manager, Health Reviewer | Content status transitions follow the defined workflow; invalid transitions are rejected |
| FR-021 | The admin dashboard SHALL allow Content Managers to assign content to one or more categories | M | Content Manager | Content items can be linked to categories; categories appear in the bot navigation |
| FR-022 | The admin dashboard SHALL allow Content Managers to add, edit, and remove categories | M | Content Manager | Categories are reflected in the bot within 5 minutes of changes being saved |
| FR-023 | The admin dashboard SHALL allow Content Managers to unpublish active content | M | Content Manager | Unpublished content immediately stops appearing in the bot |
| FR-024 | The admin dashboard SHALL allow Content Managers to archive content that is no longer relevant | S | Content Manager | Archived content is hidden from the bot and marked with archive timestamp |
| FR-025 | The admin dashboard SHALL display content status indicators (draft, under review, published, archived) | M | Content Manager | Each content item shows its current lifecycle status with a visual indicator |

### 6.5 Multilingual Content

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-026 | The system SHALL support creating content in a base language (English) and adding translations for each supported language | M | Content Manager, Translator | A content item can have translations in 0 to N languages |
| FR-027 | The admin dashboard SHALL allow Translators to add or edit translations for content they are assigned to | M | Translator | Translators see only content assigned to their language(s) |
| FR-028 | Each translation SHALL be independently reviewable and publishable | S | Health Reviewer | A translation can be approved even if other language translations for the same content are pending |
| FR-029 | The system SHALL fall back to a default language (English) when content is not available in the user's selected language | M | End User | Users always see content; gaps are filled with English versions with a notice |
| FR-030 | The admin dashboard SHALL show translation coverage reports per language and category | S | Content Manager, Analyst | Dashboard displays percentage of content translated for each active language |

### 6.6 Question & Request Management

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-031 | The admin dashboard SHALL display incoming user questions with filters for status, language, and date | M | Support Agent | Support Agents can view, filter, and sort the question queue |
| FR-032 | Support Agents SHALL be able to compose and send responses to user questions through the dashboard | M | Support Agent | Response is delivered to the user via Telegram and the question is marked as answered |
| FR-033 | The admin dashboard SHALL display incoming assistance requests with appropriate context | M | Support Agent | Each request shows user language, submission date, and request text |
| FR-034 | Support Agents SHALL be able to escalate questions they cannot answer | S | Support Agent | Escalated questions are flagged and visible to administrators |
| FR-035 | The system SHALL track question response times | S | Support Agent, Analyst | Time from submission to response is recorded and reportable |

### 6.7 Role-Based Access Control

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-036 | The system SHALL enforce role-based access control for all admin dashboard operations | M | Super Admin | Users can only access features permitted by their assigned role(s) |
| FR-037 | The Super Administrator SHALL be able to create, modify, and deactivate staff accounts | M | Super Admin | Staff accounts can be created with role assignments; deactivated accounts cannot log in |
| FR-038 | The Super Administrator SHALL be able to assign one or more roles to each staff member | M | Super Admin | A staff member can hold multiple roles (e.g., Content Manager + Translator) |
| FR-039 | The system SHALL validate permissions on every API request, not only at the UI level | M | All staff | Direct API calls without proper authorization are rejected with 403 status |
| FR-040 | The system SHALL support deactivating staff accounts without deleting them (soft delete) | M | Super Admin | Deactivated accounts are preserved for audit purposes but cannot authenticate |

### 6.8 Notifications

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-041 | The system SHALL notify Support Agents when new user questions arrive | S | Support Agent | Agents see new question indicators in the dashboard |
| FR-042 | The system SHALL notify Health Reviewers when content is submitted for review | S | Health Reviewer | Reviewers see pending review count in the dashboard |
| FR-043 | The system SHALL notify Content Managers when their content is approved or rejected | S | Content Manager | Managers receive notification with reviewer feedback |
| FR-044 | The system SHALL notify users via Telegram when their question is answered | S | End User | User receives a message in Telegram with the response |

### 6.9 Audit Logging

| ID | Requirement | Priority | Role | Acceptance Criteria |
|---|---|---|---|---|
| FR-045 | The system SHALL log all content lifecycle transitions (create, edit, review, publish, unpublish, archive) | M | All staff | Each transition records: who, what, when, previous state, new state |
| FR-046 | The system SHALL log all role and permission changes | M | Super Admin | Role assignments and revocations are recorded with timestamps |
| FR-047 | The system SHALL log authentication events (login, logout, failed login) | M | All staff | Auth events are recorded; failed attempts include source details |
| FR-048 | The system SHALL make audit logs viewable by Super Administrators and Analysts | M | Super Admin, Analyst | Audit logs can be searched and filtered by date, actor, and action type |
| FR-049 | Audit log entries SHALL be immutable (append-only) | M | System | Existing audit log entries cannot be modified or deleted through the API |

---

## 7. Non-Functional Requirements

### 7.1 Performance

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| NFR-001 | The API SHALL respond to content browsing requests within 500ms under normal load | M | p95 response time ≤ 500ms for GET content endpoints |
| NFR-002 | The Telegram bot SHALL respond to user interactions within 3 seconds | M | User sees a response within 3 seconds of pressing a button or sending a message |
| NFR-003 | The admin dashboard SHALL load initial page content within 2 seconds | S | Dashboard pages render within 2 seconds on a standard broadband connection |
| NFR-004 | The system SHALL support at least 500 concurrent Telegram users without degradation | S | Load testing confirms stable performance at 500 concurrent users |

### 7.2 Scalability

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| NFR-005 | The database schema SHALL be designed to handle 100,000+ content items across all languages | M | Schema and indexes support efficient queries at this scale |
| NFR-006 | The system SHALL support adding new languages without code changes | M | A new language can be added through the admin dashboard configuration |

### 7.3 Availability

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| NFR-007 | The API server SHALL be designed for 99.5% uptime | S | Architecture supports graceful restarts without data loss |
| NFR-008 | The Telegram bot SHALL recover automatically from transient API failures | M | Bot retries failed API calls up to 3 times with exponential backoff |

### 7.4 Usability

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| NFR-009 | The bot interaction SHALL require no more than 3 taps to reach any content item from the main menu | M | Content is accessible within 3 navigation steps |
| NFR-010 | The admin dashboard SHALL be usable on screens 1024px wide or larger | M | All dashboard features are accessible on 1024px+ screens |
| NFR-011 | Bot messages SHALL use clear, simple language appropriate for users with basic digital literacy | M | Messages reviewed for clarity by non-technical stakeholders |

### 7.5 Maintainability

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| NFR-012 | The codebase SHALL follow documented coding standards with consistent formatting | M | Code passes ESLint checks with the project's configuration |
| NFR-013 | The system SHALL use structured logging (JSON format) for all server-side components | M | Log entries include timestamp, level, context, and message in parseable JSON |
| NFR-014 | The backend SHALL have at least 60% test coverage for business logic (services layer) | S | Coverage reports confirm ≥60% branch coverage for service modules |

### 7.6 Internationalization

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| NFR-015 | The system SHALL store and serve text in UTF-8 encoding | M | All database columns, API responses, and bot messages use UTF-8 |
| NFR-016 | The system SHALL support right-to-left and left-to-right content without layout issues | C | Content in any script renders correctly in both Telegram and the dashboard |
| NFR-017 | The database SHALL use ISO 639 language codes as identifiers | M | All language references use verified ISO 639-1 or ISO 639-3 codes |

---

## 8. Security Requirements

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| SEC-001 | All admin dashboard API endpoints SHALL require authentication (JWT or equivalent) | M | Unauthenticated requests to protected endpoints return 401 |
| SEC-002 | Staff passwords SHALL be hashed using bcrypt with a cost factor ≥ 12 | M | Stored passwords are bcrypt hashes; plaintext is never stored or logged |
| SEC-003 | API endpoints SHALL validate authorization on every request using the staff member's role(s) | M | Role-permission checks are enforced at the middleware layer; bypassing the UI does not bypass authorization |
| SEC-004 | The backend SHALL validate and sanitize all input before processing or storage | M | Malformed or malicious input is rejected with appropriate error messages |
| SEC-005 | Database credentials, API keys, and secrets SHALL never be committed to source control | M | `.env` files are in `.gitignore`; secrets are loaded from environment variables |
| SEC-006 | The API SHALL implement rate limiting on authentication endpoints | M | Login endpoints are limited to 10 attempts per IP per 15-minute window |
| SEC-007 | The API SHALL implement CORS restrictions to allow only the admin dashboard origin | M | Requests from unauthorized origins are rejected |
| SEC-008 | The Telegram bot token SHALL be rotated if it is ever exposed in source control or logs | M | Token rotation procedure is documented; the current exposed token is marked for rotation |
| SEC-009 | All API communication SHALL use HTTPS in production | M | HTTP connections are redirected to HTTPS; no plaintext API traffic in production |
| SEC-010 | Staff sessions SHALL expire after a configurable idle timeout (default: 30 minutes) | S | After 30 minutes of inactivity, the dashboard requires re-authentication |
| SEC-011 | The system SHALL log security-relevant events (failed logins, permission violations, token anomalies) | M | Security events are captured in audit logs with sufficient detail for investigation |
| SEC-012 | The database server SHALL be accessible only from the application server, not from the public internet | M | PostgreSQL port is not exposed in firewall rules; only the application connection is permitted |

---

## 9. Health-Safety Requirements

| ID | Requirement | Priority | Acceptance Criteria | Reason |
|---|---|---|---|---|
| SAF-001 | The system SHALL NOT present health information as medical diagnosis or treatment advice | M | All health content includes a disclaimer that it is educational, not medical advice | Legal liability and user safety |
| SAF-002 | All health content SHALL be reviewed and approved by a Health Content Reviewer before publication | M | No content transitions from draft to published without a reviewer approval record in the audit log | Prevent unverified health claims |
| SAF-003 | The system SHALL display a prominent health disclaimer on first use and before question submission | M | Users see a disclaimer before interacting with health content or submitting questions | Informed use expectations |
| SAF-004 | Staff responses to user questions SHALL include a standard disclaimer that the response is not medical advice | M | Every response includes the disclaimer text, either manually or auto-appended | Legal and ethical safety |
| SAF-005 | The system SHALL provide guidance to contact local emergency services for urgent health situations | M | Emergency contact information is accessible from the main menu and displayed when emergency-related topics are browsed | Escalation for critical situations |
| SAF-006 | The system SHALL NOT allow unreviewed content to appear as if it has been medically verified | M | Draft and pending content are clearly labeled; only reviewed+approved content is shown to end users | Prevent false authority |
| SAF-007 | Content categories SHALL be defined by qualified health content experts, not by the development team | S | Category structure is documented as approved by health content stakeholders | Subject matter accuracy |

---

## 10. Privacy and Data-Retention Requirements

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| PRV-001 | The system SHALL collect only the minimum personal data necessary for defined platform functions | M | Each data field has a documented purpose; no extraneous personal data is collected |
| PRV-002 | User Telegram IDs SHALL be stored as opaque identifiers, not linked to real-world identity without explicit consent | M | No user names, phone numbers, or other Telegram profile data are stored without consent |
| PRV-003 | User profile data (gender, relationship context) SHALL be collected only when explicitly relevant to content delivery and with user awareness | M | Profile prompts explain why the data is requested; users can skip without penalty |
| PRV-004 | The system SHALL implement a data retention policy that defines how long different categories of data are kept | S | Retention periods are defined per data category; automated or manual cleanup procedures exist |
| PRV-005 | Users SHALL have the ability to request deletion of their data | S | A `/deletedata` command or equivalent is available; deletion is confirmed within 72 hours |
| PRV-006 | Audit logs SHALL NOT contain sensitive personal health information | M | Audit logs reference content IDs and user IDs, not the content of health questions |
| PRV-007 | User questions and personal data SHALL be encrypted at rest if the hosting environment supports it | C | Database-level or volume-level encryption is enabled for production deployment |

---

## 11. System Constraints

| Constraint | Description |
|---|---|
| **SC-001** | The platform is built with JavaScript (not TypeScript) per project decision |
| **SC-002** | Telegram Bot API imposes message size limits (4096 characters for text messages) |
| **SC-003** | Telegram callback data is limited to 64 bytes per button |
| **SC-004** | The project uses ES modules (`"type": "module"` in package.json) |
| **SC-005** | The database must be PostgreSQL accessed through Prisma ORM |
| **SC-006** | The admin dashboard must be a separate React application, not server-rendered |
| **SC-007** | The backend API is the sole gateway to the database; no direct DB access from clients |
| **SC-008** | Content must currently be reviewed manually; automated content moderation is out of scope |

---

## 12. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Health content inaccuracy leading to user harm | Medium | Critical | Mandatory review workflow (SAF-002); disclaimers (SAF-001, SAF-003) |
| Exposure of sensitive user health data | Medium | High | Minimal data collection (PRV-001); encryption (PRV-007); access controls (SEC-003) |
| Bot token exposure | Already occurred | High | Immediate rotation (SEC-008); ensure `.env` is in `.gitignore` |
| Insufficient translation quality | Medium | Medium | Translator + reviewer workflow; community review when available |
| Telegram API rate limiting or downtime | Low | Medium | Queuing, retry logic (NFR-008); graceful error messages |
| Scope creep delaying MVP delivery | Medium | Medium | Clear MVP scope definition; strict priority adherence |
| Low user adoption due to limited language support at launch | Medium | Medium | Prioritize English and Amharic for MVP; add languages incrementally |
| Staff dashboard usability issues | Low | Medium | User testing with staff stakeholders before launch |

---

## 13. Assumptions

| # | Assumption |
|---|---|
| A-001 | The project owner has legal authority to distribute health information in Ethiopia |
| A-002 | Health content will be provided or written by qualified health professionals |
| A-003 | The development team has access to native speakers for translation quality assurance |
| A-004 | Users have basic Telegram literacy and a smartphone with internet access |
| A-005 | The hosting environment supports Node.js 18+ and PostgreSQL 15+ |
| A-006 | The project will initially be deployed on a single server; horizontal scaling is a future concern |
| A-007 | Content volume for MVP is manageable by 1–3 Content Managers |
| A-008 | The existing bot token in `.env` will be rotated before any public deployment |

---

## 14. References

| Document | Location |
|---|---|
| Functional Requirements (detailed) | [FunctionalRequirements.md](./FunctionalRequirements.md) |
| Non-Functional Requirements (detailed) | [NonFunctionalRequirements.md](./NonFunctionalRequirements.md) |
| User Stories | [UserStories.md](./UserStories.md) |
| Acceptance Criteria | [AcceptanceCriteria.md](./AcceptanceCriteria.md) |
| Architecture Overview | [../architecture/ArchitectureOverview.md](../architecture/ArchitectureOverview.md) |
| Security Plan | [../security/SecurityPlan.md](../security/SecurityPlan.md) |
| Health Safety | [../security/HealthSafety.md](../security/HealthSafety.md) |

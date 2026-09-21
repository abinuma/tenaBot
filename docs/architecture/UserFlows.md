# User Flows

## TenaLink — Multilingual Health Information & Assistance Platform

> **Document Version:** 1.0.0-draft  
> **Last Updated:** 2026-09-21

---

## 1. End User — First-Time Onboarding Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────────────┐
│ User opens  │     │ Bot sends   │     │ Bot shows language   │
│ Telegram    │────►│ welcome     │────►│ selection menu       │
│ sends /start│     │ message +   │     │ (inline keyboard)    │
│             │     │ image       │     │                      │
└─────────────┘     └─────────────┘     └──────────┬──────────┘
                                                    │
                                        User taps language
                                                    │
                                                    ▼
                                        ┌─────────────────────┐
                                        │ API registers user   │
                                        │ with chat ID +       │
                                        │ language preference   │
                                        └──────────┬──────────┘
                                                    │
                                                    ▼
                                        ┌─────────────────────┐
                           (optional)   │ Bot asks profile     │
                           ┌───────────►│ info (gender,        │
                           │            │ who info is for)     │
                           │            └──────────┬──────────┘
                           │                       │
                           │            User answers or skips
                           │                       │
                           │                       ▼
                           │            ┌─────────────────────┐
                           └────────────│ Bot shows main menu  │
                                        │ with persistent      │
                                        │ keyboard:            │
                                        │ [🌐 Language]        │
                                        │ [📚 Learn]           │
                                        │ [❓ Ask a Question]  │
                                        │ [📋 Request Help]    │
                                        └─────────────────────┘
```

---

## 2. End User — Browse Health Content Flow

```
┌─────────────┐     ┌─────────────────┐     ┌──────────────────┐
│ User taps   │     │ API returns     │     │ Bot shows         │
│ "📚 Learn"  │────►│ categories in   │────►│ categories as     │
│             │     │ user's language  │     │ inline keyboard   │
└─────────────┘     └─────────────────┘     └────────┬─────────┘
                                                      │
                                              User taps category
                                                      │
                                                      ▼
                                            ┌──────────────────┐
                                            │ API returns      │
                                            │ subcategories    │
                                            │ for category     │
                                            └────────┬─────────┘
                                                      │
                                            User taps subcategory
                                                      │
                                                      ▼
                                            ┌──────────────────┐
                                            │ Bot displays:    │
                                            │ • Title (bold)   │
                                            │ • Description    │
                                            │ • Video button   │
                                            │ • ⬅ Back        │
                                            │ • 🏠 Main Menu  │
                                            └──────────────────┘
```

**Alternative: Content not in user's language**

```
User taps category → No content in selected language
                                    │
                                    ▼
                          ┌──────────────────────┐
                          │ "Content in [Language]│
                          │ is coming soon.       │
                          │ View in English?"     │
                          │ [Yes] [⬅ Back]       │
                          └──────────────────────┘
```

---

## 3. End User — Submit Question Flow

```
┌─────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ User taps   │     │ Bot shows health │     │ User confirms    │
│ "❓ Ask a   │────►│ disclaimer:      │────►│ they understand  │
│ Question"   │     │ "This is not     │     │ by tapping       │
│             │     │ medical advice.  │     │ [I understand]   │
│             │     │ For emergencies  │     │                  │
│             │     │ contact..."      │     │                  │
└─────────────┘     └──────────────────┘     └────────┬─────────┘
                                                       │
                                                       ▼
                                             ┌──────────────────┐
                                             │ Bot: "Please     │
                                             │ type your        │
                                             │ question:"       │
                                             └────────┬─────────┘
                                                       │
                                              User types question
                                                       │
                                                       ▼
                                             ┌──────────────────┐
                                             │ API stores       │
                                             │ question with    │
                                             │ user context     │
                                             └────────┬─────────┘
                                                       │
                                                       ▼
                                             ┌──────────────────┐
                                             │ Bot: "Your       │
                                             │ question has     │
                                             │ been submitted.  │
                                             │ We'll respond    │
                                             │ soon."           │
                                             └──────────────────┘
                                                       │
                                              ── Later ──
                                                       │
                                                       ▼
                                             ┌──────────────────┐
                                             │ Staff responds   │
                                             │ via dashboard    │
                                             │                  │
                                             │ Bot sends        │
                                             │ response +       │
                                             │ disclaimer to    │
                                             │ user             │
                                             └──────────────────┘
```

---

## 4. Admin — Content Creation and Publication Flow

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────────┐
│ Content Manager │     │ Creates content  │     │ Content saved    │
│ logs into       │────►│ with title,      │────►│ as DRAFT         │
│ dashboard       │     │ body, category,  │     │ Audit log entry  │
│                 │     │ media links      │     │                  │
└─────────────────┘     └─────────────────┘     └────────┬─────────┘
                                                          │
                                                Submit for Review
                                                          │
                                                          ▼
                                                ┌──────────────────┐
                                                │ Status changes   │
                                                │ to UNDER_REVIEW  │
                                                │ Health Reviewer  │
                                                │ notified         │
                                                └────────┬─────────┘
                                                          │
                                              Reviewer reads content
                                                          │
                                            ┌─────────────┴──────────────┐
                                            │                            │
                                      Approve                        Reject
                                            │                            │
                                            ▼                            ▼
                                  ┌──────────────┐            ┌──────────────┐
                                  │ Status:      │            │ Status back  │
                                  │ APPROVED     │            │ to DRAFT     │
                                  │ CM notified  │            │ CM sees      │
                                  └──────┬───────┘            │ feedback     │
                                         │                    └──────────────┘
                                   CM publishes
                                         │
                                         ▼
                                  ┌──────────────┐
                                  │ Status:      │
                                  │ PUBLISHED    │
                                  │ Audit logged │
                                  │ Visible in   │
                                  │ bot within   │
                                  │ 5 minutes    │
                                  └──────────────┘
```

---

## 5. Admin — Translation Flow

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────────┐
│ Translator      │     │ Views content   │     │ Adds translation │
│ logs into       │────►│ needing         │────►│ in assigned      │
│ dashboard       │     │ translation     │     │ language         │
│                 │     │ in their lang   │     │                  │
└─────────────────┘     └─────────────────┘     └────────┬─────────┘
                                                          │
                                                    Save + Submit
                                                          │
                                                          ▼
                                                ┌──────────────────┐
                                                │ Translation      │
                                                │ saved as PENDING │
                                                │ Health Reviewer  │
                                                │ notified         │
                                                └────────┬─────────┘
                                                          │
                                                    Review
                                                          │
                                                ┌─────────┴────────┐
                                                │                  │
                                          Approve              Reject
                                                │                  │
                                                ▼                  ▼
                                      ┌──────────────┐  ┌──────────────┐
                                      │ Translation  │  │ Translation  │
                                      │ APPROVED     │  │ returned to  │
                                      │ Available    │  │ translator   │
                                      │ to publish   │  │ with notes   │
                                      └──────────────┘  └──────────────┘
```

---

## 6. Admin — Question Response Flow

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ Support Agent   │     │ Views pending    │     │ Selects a        │
│ logs into       │────►│ question queue   │────►│ question to      │
│ dashboard       │     │ sorted by age    │     │ respond to       │
└─────────────────┘     └──────────────────┘     └────────┬─────────┘
                                                           │
                                                   Types response
                                                           │
                                                           ▼
                                                 ┌──────────────────┐
                                                 │ API stores       │
                                                 │ response         │
                                                 │ + auto-appends   │
                                                 │ health disclaimer│
                                                 └────────┬─────────┘
                                                           │
                                                           ▼
                                                 ┌──────────────────┐
                                                 │ Bot sends        │
                                                 │ response to user │
                                                 │ via Telegram     │
                                                 └────────┬─────────┘
                                                           │
                                                           ▼
                                                 ┌──────────────────┐
                                                 │ Question status: │
                                                 │ ANSWERED         │
                                                 │ Response time    │
                                                 │ recorded         │
                                                 │ Audit logged     │
                                                 └──────────────────┘
```

**Escalation Path:**

```
Agent selects "Escalate"
        │
        ▼
┌──────────────────┐
│ Question status: │
│ ESCALATED        │
│ Reason recorded  │
│ Admin notified   │
└──────────────────┘
```

---

## 7. Admin — Staff Management Flow

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ Super Admin     │     │ Navigates to     │     │ Creates new      │
│ logs into       │────►│ Staff Management │────►│ staff account:   │
│ dashboard       │     │ page             │     │ email, temp      │
│                 │     │                  │     │ password, roles  │
└─────────────────┘     └──────────────────┘     └────────┬─────────┘
                                                           │
                                                           ▼
                                                 ┌──────────────────┐
                                                 │ Account created  │
                                                 │ Password hashed  │
                                                 │ Roles assigned   │
                                                 │ Audit logged     │
                                                 └──────────────────┘
```

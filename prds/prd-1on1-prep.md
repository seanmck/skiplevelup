# Product Requirements Document: Skip Level Up

**Relationship Intelligence for People Leaders**

Version 1.0 | March 2026
Author: [Your Name]
Status: Draft

---

## 1. Overview

### 1.1 Problem Statement

Leaders managing large extended teams (50–200+ people) face a fundamental preparation problem: they meet with most individuals infrequently enough that critical context gets lost between conversations. Career aspirations, personal circumstances, performance trends, manager feedback, and open commitments all live in the leader's head or scattered across multiple systems. The result is 1:1 meetings that feel generic, disconnected, and transactional — exactly the opposite of what makes people feel seen by leadership.

The gap between "I care about my people" and "My people feel cared about" is almost always a preparation gap, not an empathy gap.

### 1.2 Product Vision

Skip Level Up is a relationship intelligence tool that helps people leaders walk into every conversation informed, intentional, and prepared. It consolidates the full picture of each person — their role, level, tenure, performance, compensation, manager context, personal life, meeting history, and engagement trends — into a single preparation view. Combined with AI-powered conversation prompts and a lightweight post-meeting capture flow, it creates a compounding cycle: every conversation makes the next one better.

### 1.3 Target User

- Senior leaders (Directors, VPs, SVPs) managing extended teams of 50–200+ people
- Primary use case: skip-level 1:1 preparation, but also useful for direct report conversations
- Users who currently prepare with a mix of memory, scattered notes, and pre-meeting scrambling
- Leaders who have 5–10 minutes of prep time per person, not 30

### 1.4 Success Metrics

| Metric | Baseline | Target | How Measured |
|--------|----------|--------|-------------|
| Prep card viewed before meeting | 0% | >80% of scheduled 1:1s | View event within 30min before calendar event |
| Post-meeting capture rate | 0% | >70% of completed 1:1s | Capture submitted within 24h of meeting |
| Follow-up completion rate | Unknown | >85% | Commitments marked done before next meeting |
| Team engagement score | Current baseline | +10% within 6 months | Engagement survey delta |
| User retention (leader) | N/A | Weekly active use after 30 days | Login + view/capture activity |

---

## 2. Data Model

### 2.1 Person Record

Each person in the system has a composite profile built from structured fields and accumulated qualitative data. Fields are grouped by data source.

#### Identity & Role (from HRIS or manual entry)

| Field | Type | Required | Source |
|-------|------|----------|--------|
| name | String | Yes | Manual / HRIS |
| email | String | No | Manual / HRIS / Graph |
| role / job title | String | No | Manual / HRIS |
| team / department | String | No | Manual / HRIS |
| level | Enum (IC2–IC8, M1–M4, D3–D6, PM2–PM5) | No | Manual / HRIS |
| levelSince | Month-Year | No | Manual / HRIS |
| since (org join date) | Month-Year | No | Manual / HRIS |
| photo | Image URL | No | Graph / Manual |

#### Organizational Relationships

| Field | Type | Notes |
|-------|------|-------|
| managerId | Foreign key → Person | Enables full org tree traversal. Set via org structure view or enrichment flow. |
| managerNote | Free text | Context from the person's direct manager. Updated by the user before meetings. |
| relationship type | Enum: direct / skip-level / dotted-line | Auto-calculated from org tree depth relative to user. |

#### Personal Context (manual entry only)

| Field | Type | Notes |
|-------|------|-------|
| location | String | City, remote/hybrid/in-office status |
| family | Free text | Partner, kids, parents — whatever the person has shared |
| hobbies / interests | Free text | What they care about outside work |
| notes / reminders | Free text | Dietary preferences, cultural observances, scheduling preferences |

#### Performance & Compensation (from HRIS or manual entry)

| Field | Type | Notes |
|-------|------|-------|
| perfReview | Object: rating, date, strengths, devAreas, goals | Most recent review. Historical reviews stored as array. |
| rewards[] | Array of { type, date, note } | Types: Spot Bonus, Perf Rating, Equity Refresh, Promotion, Signing Bonus |
| priorities[] | Array of strings | Current OKRs or focus areas. Editable. |
| wins[] | Array of { text, date } | Key accomplishments. Added during post-meeting capture or manually. |

#### 1:1 Tracking (accumulated through use)

| Field | Type | Notes |
|-------|------|-------|
| lastMeeting | Date | Auto-updated when post-meeting capture is completed |
| nextMeeting | Date | From calendar integration or manual entry |
| notes[] | Array of { date, text } | Free-text notes from each conversation |
| mood[] | Array of { date, score 1–5 } | Engagement reading: Struggling → Thriving |
| themes[] | Array of theme keys | Which conversation themes have been covered |
| followUps[] | Array of { text, done, owner, date } | Commitments with owner tracking (you vs. them) |

### 2.2 Theme Taxonomy

Themes track which conversation topics have been covered with each person over time. The system flags themes not discussed recently to prompt more balanced coverage.

| Theme | Description |
|-------|-------------|
| Career Growth | Promotion paths, aspirations, long-term trajectory |
| Blockers | Obstacles, dependencies, frustrations slowing them down |
| Wellbeing | Energy, stress, work-life balance, personal health |
| Team Dynamics | Peer relationships, team culture, collaboration quality |
| Recognition | Feeling seen, visibility to leadership, credit for work |
| Development | Learning, stretch projects, mentorship, skill building |
| Onboarding | Ramping up, adjusting to role or culture (newer employees) |
| Engagement | Motivation, energy, emotional connection to the work |
| Cross-functional | Working across team boundaries, influence beyond their org |
| Retention | Flight risk signals, what keeps them, what might push them out |
| Workload / Capacity | Bandwidth, staffing needs, feeling overwhelmed or underutilized |
| Feedback / Performance | Giving or receiving feedback, review discussions |
| Innovation / Ideas | New proposals, creative projects, R&D interests |
| Manager Relationship | How they're doing with their direct manager |
| Role Clarity | Expectations, scope, responsibilities — especially post-reorg |

---

## 3. Core Experiences

### 3.1 Dashboard

The landing page. Answers: "Where should I focus my attention today?"

**Components:**

- **Stats bar:** Team size, upcoming meetings (7-day window), people needing attention, open follow-up count
- **Engagement distribution:** Bar chart showing how many people are at each mood level (Struggling through Thriving) across the full team
- **Needs Attention list:** People with declining mood trends (score ≤ 2) or overdue for a meeting (>21 days). Red left-border accent. Sorted by urgency.
- **Upcoming This Week:** Chronologically sorted list of people with meetings in the next 7 days. Each row shows name, role, team, mood sparkline, and meeting date.

### 3.2 Team Roster

A filterable directory of all team members.

**Components:**

- **Team filter tabs:** All, plus one tab per team. Counts in each tab.
- **Person rows:** Avatar, name, level badge, role, team, days since last met (red if >21d), mood sparkline, current mood indicator dot.
- Click any row to open their person view.

### 3.3 Person View (Prep Mode)

The core experience. Organized into three tabs: Prep, Profile, and History. The Prep tab is the default — it's what you see in the 5–10 minutes before walking in.

#### Person Header (all tabs)

- Avatar, name, level badge (e.g., IC6), role, team
- Tenure: "On team since [month year] · In level [duration]"
- Manager: "Reports to [name]" (clickable to navigate)
- Next meeting date / last met duration
- Location (from personal context)

#### Prep Tab

Surfaces the most actionable context, in priority order:

- **Manager Context** (top of page): What their direct manager has told you recently. Purple left-border accent. Only appears when populated — high signal.
- **Personal Quick Glance:** Family, interests, and special notes (e.g., "Vegetarian", "Observes Ramadan") in an amber highlight. One-line scannable format.
- **Engagement Trend:** Sparkline chart of mood scores over recent meetings with date labels.
- **Themes Covered:** Colored tags for themes discussed. Below: "Not covered: [list]" showing themes you haven't touched recently.
- **Recent Wins:** Chronological list of accomplishments. Walk in ready to acknowledge their work.
- **Core Priorities + Development Areas:** Side-by-side. Priorities are their current OKRs/goals. Dev areas pulled from last perf review, with stated career goals below.
- **Open Follow-ups:** Checkbox list of commitments from previous meetings, with owner (you vs. them) and date. Inline input to add new ones.
- **Log Today's Mood:** 5-point scale buttons (Struggling through Thriving). One click, done.
- **AI Conversation Prompts:** Toggle button that calls Claude API to generate 5 personalized questions based on the full person context. Each prompt includes a "why this matters now" rationale.

#### Profile Tab

- **Personal Context:** Location, family, interests, notes in a 2×2 grid
- **Last Performance Review:** Rating badge (color-coded), strengths, development areas, stated goals. Or "No review on record" for new hires.
- **Rewards History:** Color-coded timeline. Types: Spot Bonus (amber), Perf Rating (blue), Equity Refresh (green), Promotion (purple), Signing Bonus (cyan).
- **Level & Tenure:** Three large stat blocks — current level, time in level (turns amber at 2+ years), org tenure.

#### History Tab

- **Meeting Notes:** Reverse-chronological. Inline textarea to add new notes.
- **All Wins:** Complete log of accomplishments with dates.
- **Engagement History:** Reverse-chronological list of mood entries with colored dots and labels.

### 3.4 Post-Meeting Capture

A guided 5-step flow designed to take approximately 2 minutes. Appears after a meeting is completed (manual trigger or calendar-aware auto-prompt).

| Step | Time | What's Captured | UX Pattern |
|------|------|----------------|------------|
| 1. Mood | 5 sec | One-click engagement score (1–5) | Large emoji + label buttons. Tap and auto-advance. |
| 2. Notes | 45 sec | Free-text brain dump of what happened | Textarea. Separate "personal context update" callout auto-routes to profile. |
| 3. Follow-ups | 30 sec | Commitments made (yours and theirs) | Labeled input. Owner toggle (you/them). Inline add. |
| 4. Themes | 10 sec | Topic tags for what was covered | Toggleable tag buttons. Optional win capture field. |
| 5. Review | 10 sec | Quick scan and save | Summary card. One-click save. Confirmation with "what this just did" explainer. |

### 3.5 Org Structure View

Dual-mode visualization of the team hierarchy. Used both for initial setup and ongoing reference.

#### Tree View

- Indented list with expand/collapse. Shows direct and total report counts per node.
- Level badges inline. Days-since-met for each person.
- Unassigned people collected at bottom with amber "No manager" tag.
- Expand All / Collapse All controls.

#### Chart View

- Visual org chart with connected boxes flowing top-down.
- Click badge on any node to expand/collapse children.
- Horizontal scroll for wide orgs.

#### Interactions

- Click any person to open detail sidebar showing: level, team, reports-to (clickable), full manager chain, and direct reports list.
- **Assign Manager:** Search-and-select panel. Prevents circular assignments.
- **Change Manager:** Reassign with one click.
- **Stats bar:** Total people, assigned count, unassigned count, org depth, average span of control.

---

## 4. Onboarding & Data Entry Strategy

The tool is only as valuable as the data in it. The onboarding flow is designed around one principle: **never present a user with a blank form for 90 people.** Instead, data entry is decomposed into three progressive passes.

### 4.1 Pass 1: Quick Add (~15 min for 90 people)

- Only name is required. Role and team are optional at this stage.
- Rapid-fire single entry: type name, press Enter, repeat. Tab between fields.
- Bulk paste: Copy rows from Excel or Sheets (Name, Role, Team — comma or tab separated). Detected and parsed automatically.
- Team autocomplete: Suggestions build as you add people. Previous entries become suggestions.
- Visual feedback: People appear as chips grouped by team as you add them.

### 4.2 Pass 2: Enrich (~2 min per person, skippable)

- Steps through each person with a focused form: level, level-since, join date, reports-to, location, family, interests, notes.
- Reports-to field autocompletes from the roster. "You (direct)" is a shortcut option.
- Every field is optional. Skip button advances to next person. "Skip remaining" exits the flow entirely.
- Progress bar shows completion. Enriched count updates in real time.
- **Recommended approach:** Don't try to enrich all 90 at once. Enrich 1–2 people right before each 1:1. Within a few months of regular meetings, every active profile is complete.

### 4.3 Pass 3: Through Use (ongoing, ~2 min per meeting)

- Post-meeting capture adds notes, mood, follow-ups, themes, and wins after each conversation.
- Personal context updates captured during notes flow automatically route to the profile.
- Manager context is updated manually when you get intel from someone's direct manager.
- The data compounds: after 2–3 conversations, any profile is richer than an HRIS export because it contains the qualitative context no system captures.

> **Design Principle:** Optimize for the person who has 90 people and zero data today. Every screen should feel achievable, never overwhelming. The tool should be useful after entering just 5 names, not only after completing all 90 profiles.

---

## 5. AI-Powered Features

### 5.1 Conversation Prompts

When the user clicks "Generate Conversation Prompts" on a person's prep card, the tool calls the Claude API (claude-sonnet-4-20250514) with the person's full context and returns 5 personalized questions.

#### Context Sent to Claude

- Person: name, role, team, level, time in level, org tenure
- Manager context: manager name, latest manager note
- Personal context: location, family, hobbies, special notes
- Performance: last review rating, strengths, development areas, stated goals
- Recent wins: list of accomplishments with dates
- Priorities: current focus areas
- Meeting history: recent notes, open follow-ups
- Themes covered (and not covered) from the 15-theme taxonomy
- Mood trend: engagement scores over recent meetings
- Rewards history: type, date, and note for each reward

#### System Prompt Behavior

- Generates exactly 5 prompts with "why this matters now" rationale for each
- Prompts must feel personal and informed — not generic
- Considers: themes NOT recently covered, mood trajectory, open follow-ups, time in level, recognition gaps, personal context worth following up on, manager intelligence
- Returns structured JSON: `[{ prompt, why }]`

### 5.2 Future AI Capabilities (Not in V1)

- **Auto-summarize:** Generate a 3-sentence prep summary from all person data
- **Pattern detection:** Flag when someone's mood has declined 3+ meetings in a row
- **Org-wide insights:** "4 people on Platform have mentioned burnout in the last month"
- **Meeting debrief assistant:** Voice-to-text capture that auto-extracts follow-ups and mood
- **Pre-meeting briefing email:** Auto-sent 30 minutes before each 1:1 with the prep card summary

---

## 6. Integrations

The tool can operate fully standalone with manual data entry (see Section 4). Integrations reduce data entry burden but are not required for core functionality.

### 6.1 Integration Priority

| Priority | System | What It Provides | Effort |
|----------|--------|-----------------|--------|
| P0 | None (manual) | Full functionality via manual entry. Viable for V1. | N/A |
| P1 | SAP SuccessFactors | Employee profiles, org hierarchy, levels, compensation, perf ratings, goals. Covers ~70–80% of structured data. | Medium — OData V2 API, requires SF admin to create API user + permission role |
| P1 | Calendar (Outlook/Google) | Auto-detect upcoming 1:1s and last meeting dates. Trigger post-meeting capture prompts. | Low — standard OAuth calendar APIs |
| P2 | Microsoft Graph | Names, emails, photos (with User.ReadBasic.All). Full profiles + org tree with User.Read.All. | Low-Medium — depends on approved permission scope |
| P3 | Slack | Surface recent DM context or channel activity for conversation prep | Medium — requires Slack app approval |

### 6.2 SAP SuccessFactors Integration Detail

If the organization uses SAP SuccessFactors as its HRIS, this is the highest-value integration. It auto-populates the majority of structured fields.

#### Required API Access

- **Employee Central Foundation OData API (read-only):** PerPerson, PerPersonal, PerEmail, EmpEmployment, EmpJob, FOJobCode, FODepartment, FOLocation
- **Employee Central HRIS OData API (read-only):** EmpCompensation, EmpPayCompRecurring, EmpCompensationCalculated
- **MDF OData API (read-only):** Performance ratings, goal plan entries

#### Scoping & Security

- Dedicated technical API user with read-only permissions
- Target population scoped to the leader's reporting hierarchy via RBP dynamic group
- Field-level restrictions excluding SSN, national ID, bank details, benefits, emergency contacts
- OAuth 2.0 authentication with SAML 2.0 Bearer Assertion grant type
- All API calls use `$select` to retrieve only required fields

### 6.3 Microsoft Graph Integration Detail

Useful as a supplement or alternative to SuccessFactors. Value depends heavily on approved permission scope.

| Permission | What You Get | What's Missing |
|-----------|-------------|---------------|
| User.ReadBasic.All | Name, email, photo, display name | No job title, department, manager, location, or org hierarchy |
| User.Read.All (preferred) | Full profile including job title, department, office location, manager chain, direct reports | Compensation, level, perf reviews (HRIS data) |
| GroupMember.Read.All | List members of security groups — useful as a workaround for org scoping | Only basic profile properties per member |

---

## 7. Technical Architecture

### 7.1 Frontend

- React single-page application
- Persistent storage API for cross-session data retention
- Responsive design: optimized for desktop (primary) and tablet (secondary)
- Offline-capable: core prep and capture flows work without connectivity

### 7.2 AI Layer

- Claude API (claude-sonnet-4-20250514) for conversation prompt generation
- Requests made client-side via Anthropic API with structured JSON output
- No conversation data sent to Claude beyond the person's profile context for that specific prompt generation
- Rate-limited to prevent excessive API usage

### 7.3 Data Storage

- V1: Browser-based persistent storage (cross-session key-value store)
- V2: Server-side database for multi-device access and backup
- All data encrypted at rest. No data shared with third parties.
- Export capability: full data export as JSON for portability

### 7.4 Security Considerations

- This tool handles sensitive employee data: performance ratings, compensation signals, manager assessments, and personal information.
- Access must be restricted to the individual leader — no shared access or team views of sensitive data.
- Personal context (family, hobbies, etc.) is entered voluntarily by the leader based on what employees have shared in conversation. It is not sourced from surveillance or monitoring.
- AI prompts are generated per-session and not stored or used for model training.

---

## 8. Roadmap

### 8.1 V1: Manual + AI (Launch)

- Full onboarding flow (quick add + enrichment)
- Dashboard, roster, person prep/profile/history views
- Org structure builder (tree + chart views)
- Post-meeting capture (5-step guided flow)
- AI conversation prompts via Claude API
- 15-theme taxonomy with gap tracking
- Persistent storage across sessions

### 8.2 V2: Integrations

- SAP SuccessFactors integration (employee profiles, org hierarchy, perf, comp)
- Calendar integration (Outlook / Google) for auto-detecting 1:1s
- Microsoft Graph integration for photos and basic profile data
- Meeting cadence tracking: target vs. actual frequency per person

### 8.3 V3: Intelligence

- Org-wide analytics dashboard: engagement heatmaps, theme coverage gaps, retention risk scoring
- AI prep summaries: auto-generated 3-sentence briefing per person
- Pattern detection: automated alerts for declining mood trends, overdue recognition, stale follow-ups
- Flight risk scoring: composite signal from mood, time-in-level, recognition gap, and manager context
- Multi-device sync with server-side storage

### 8.4 V4: Scale

- Multi-user: allow managers at different levels to maintain their own views while rolling up data
- Delegated entry: enable executive assistants to capture meeting notes on behalf of leaders
- Voice capture: post-meeting audio recording with auto-transcription and follow-up extraction
- Pre-meeting briefing emails: auto-sent 30 minutes before each scheduled 1:1
- Team health reports: exportable summaries for leadership reviews and board preparation

---

## 9. Appendix

### 9.1 Sample Conversation: Disengaged Senior Engineer

**Scenario:** Carlos Vega, IC6, Payments. In level 3.5 years, two consecutive "Meets" ratings, last spot bonus 3 years ago, no PTO in 8 months. Manager (James) reports disengagement.

**Without prep:** "How's everything going, Carlos?" — "Fine." (5-minute meeting, nothing surfaces.)

**With prep:** Opens with Mustang restoration (from personal notes). Asks what's lost its spark. Surfaces interest in fraud detection ML and tech leadership. Commits to rotation, tech lead opportunity, and spot bonus. Carlos leaves visibly re-engaged.

### 9.2 Sample Conversation: Top Performer Retention

**Scenario:** Fatima Al-Rashid, IC5, Growth. Recently promoted, "Greatly Exceeds" rating. Manager (Rachel) flagging retention concern. Three major wins in 6 months.

**Without prep:** Generic career development conversation. Misses the NeurIPS paper opportunity, Amit as rising talent, and the Ramadan scheduling need.

**With prep:** Opens with follow-up on research intro (from follow-ups). Discovers NeurIPS paper opportunity. Identifies Amit for recognition (tests delegation). Shows cultural awareness about Ramadan. Closes with retention question directly shaped by manager intel. Four specific commitments made.

### 9.3 Design Principles

| Principle | What It Means in Practice |
|-----------|--------------------------|
| Prep-first | Every design decision optimizes for the 5–10 minutes before a meeting. The tool is a preparation aid, not a note-taking app. |
| Compounding value | Small inputs (2-min capture) create large outputs (rich prep cards over time). The tool gets more valuable with every conversation. |
| Never overwhelming | 90 people with zero data should feel achievable, not intimidating. Progressive disclosure at every level. |
| Relationship memory | The tool remembers what the leader's brain can't. Personal details, open commitments, mood patterns, and manager context — all surfaced at the right moment. |
| AI as coach, not replacement | AI suggests questions; the leader has the conversation. The tool enhances human judgment, never replaces it. |
| Data dignity | Employee data is handled with care. Personal context is only what people have voluntarily shared. No surveillance, no monitoring, no data shared externally. |

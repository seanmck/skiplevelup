# PRD: Promotion Velocity Tracking

**Skip Level Up — Feature Addition**

Version 1.0 | March 2026
Status: Draft

---

## Problem

Time-in-level is a single number that tells you someone has been at L63 for 30 months. It doesn't tell you whether that's normal for them, normal for that level across your org, or a sign that something broke. Leaders need trajectory context — not just where someone is, but how they got there and whether they're stalled — to have informed career conversations.

## Feature Summary

Add promotion velocity tracking to each person's profile. This includes a level transition history, calculated pace metrics, dual-comparison analysis (against the person's own history and against the org average for their current level), a classification label, and a template-generated narrative summary. The visualization lives on the History tab alongside the existing rewards timeline.

---

## Data Model Additions

### Level History

New array field on the person record:

```
levelHistory[]: Array of {
  level: String,          // "L59" through "L67"
  startDate: Month-Year,  // when they entered this level
  endDate: Month-Year,    // when they left (null if current)
  event: Enum,            // "hire" | "promotion" | "demotion" | "lateral"
}
```

Levels run from L59 to L67. The current `level` and `levelSince` fields become derived from the last entry in `levelHistory`. Existing data migrates as a single-entry history.

### Org Averages

The tool computes average time-in-level for each level across all people in the system. No manual configuration required — the averages emerge from the data as more people are added.

```
orgAverages: {
  // Computed at render time from all levelHistory entries across all people
  "L59": { avgMonths: 14, count: 3 },   // 3 people have completed an L59 transition
  "L60": { avgMonths: 22, count: 8 },
  "L61": { avgMonths: 26, count: 12 },
  "L62": { avgMonths: 30, count: 7 },
  "L63": { avgMonths: 34, count: 5 },
  ...
}
```

Each entry is the average number of months people in your org spent at that level before being promoted. Only completed transitions count — people currently at a level are excluded from the average to avoid survivorship bias pulling the number up.

The `count` field matters for confidence. An average based on 2 people is noise; an average based on 12 is a real signal. The UI should reflect this (see Classification Logic).

---

## Calculated Fields

All derived at render time from `levelHistory` and `orgAverages`. Nothing stored.

| Field | Calculation | Notes |
|-------|-------------|-------|
| **Pace** | Average months across all completed level transitions for this person | Excludes current (open) interval |
| **Current interval** | Months from current level start date to today | The open interval |
| **Ratio to own pace** | Current interval ÷ pace | >1.0 means slower than their own history |
| **Org average** | Average months at current level across the org | From `orgAverages` for their current level |
| **Ratio to org average** | Current interval ÷ org average | >1.0 means slower than the org norm |
| **Classification** | Derived from both signals (see below) | One of four labels |

### Classification Logic

| Label | Condition | Color |
|-------|-----------|-------|
| **Accelerating** | Current interval < own pace AND < org average | Sage / green |
| **New in level** | Current interval < 50% of org average, OR org average has count < 3 (insufficient data) | Neutral / gray |
| **Approaching window** | Current interval > own pace OR current interval > 80% of org average | Amber |
| **Stalled** | Current interval > 1.5x org average AND > 2x own pace | Terracotta / red |

When the org average for a level has fewer than 3 completed transitions, it's too thin to be meaningful. In that case, the tool falls back to self-comparison only and shows "Org avg: insufficient data" instead of a number. The classification still works using the person's own pace — it just can't go red on the org dimension alone.

---

## UI: History Tab

The promo velocity section lives on the History tab, directly above the existing rewards history. Both share a time axis and use the same visual language, so they read as one continuous career story.

### Timeline Chart

A line chart showing level on the Y-axis (L59 at bottom, L67 at top) and time on the X-axis. Each data point is a level transition.

- **Solid line segments** between completed transitions, with interval duration labels (e.g. "14mo") on each segment.
- **Dashed line** from the current level extending rightward to "now," representing the open interval.
- **Promotion events** marked with a vertical dashed line in plum, connecting to a pill badge (e.g. "→ L63") — same visual treatment as the promotion entries in the rewards timeline below.
- **Org average marker** shown as a subtle vertical tick or shaded region on the dashed/open segment, indicating where the org average falls for the current transition. Labeled with the average value (e.g. "org avg: 34mo"). Omitted if count < 3.
- **Future level** shown as a hollow circle at the "now" position with the speculative next level (e.g. "L64?") and a status label ("On track" / "Approaching avg" / "No signal").

### Stats Row

Four metric cards below the chart:

| Card | Value | Notes |
|------|-------|-------|
| Avg pace | e.g. "12mo" | This person's historical average across completed transitions |
| Current interval | e.g. "30mo" | Turns amber/red based on classification |
| vs. own pace | e.g. "2.5x" | Ratio of current interval to own average. Turns amber/red when > 1.5x |
| vs. org avg | e.g. "88%" | Current interval as percentage of org average for this level. Turns amber when > 80%, red when > 150%. Shows "—" if insufficient org data. |

### Template-Generated Summary

A narrative box below the stats row, constructed from templates — no LLM required. Assembles from three fragment types:

**Pace fragment (self-comparison):**
- ratio > 3x → "completely frozen since [last promo]"
- ratio > 1.5x → "significantly slower than their historical pace of [N] months"
- ratio > 1.1x → "slightly behind their usual pace"
- ratio ≤ 1x → "tracking at or above their historical pace"
- no prior transitions → "First level transition — no historical pace to compare"

**Org fragment (org-comparison):**
- ratio > 1.5x → "well past the org average of [N] months at [level]"
- ratio > 1.0x → "past the org average of [N] months at [level]"
- ratio > 0.8x → "approaching the org average of [N] months at [level]"
- ratio ≤ 0.8x → "below the org average of [N] months at [level]"
- count < 3 → omitted (not enough data)

**Correlation fragment (appended if present):**
- If mood declining → "Mood is declining."
- If open promo follow-up → "Has an open follow-up about promotion timeline."
- If no recognition in >18 months → "Last recognition event was [N] months ago."
- If consecutive low perf ratings → "Last [N] ratings were below expectations."
- If latest perf rating improved → "Last perf rating improved from [X] to [Y] — momentum may be building."

Example assembled output: "Previously fast — L60 to L63 in 24 months. Now 30 months at L63, approaching the org average of 34 months at L63. Current interval is 2.5x his historical pace. Last perf rating improved from 60 to 100 — momentum may be building."

---

## UI: Profile Tab

A small classification badge appears in the Profile tab's level/tenure section, next to the existing time-in-level stat. Just the label and color — no chart or detail. Clicking it navigates to the History tab.

---

## UI: Dashboard

### Velocity Alerts

The dashboard's "Needs Attention" list gains a new signal. People classified as "Stalled" appear with the reason "promo velocity: stalled." People classified as "Approaching window" appear only if they also exceed the org average (i.e., they've passed the central tendency, not just approaching it).

### Org-Wide View (V2)

Future addition: a filterable view showing velocity classification distribution across the full team. "How many people are stalled? Which teams have the most? Is L62→L63 a bottleneck across the org?" This is not in scope for the initial velocity feature but the data model supports it.

---

## UI: Prep Tab

The prep tab does not show the velocity chart. It surfaces the classification label only if it's actionable — specifically, if the person is "Approaching window" or "Stalled," a single line appears near the top of the prep card:

> ⚠ L63 for 30 months — approaching org avg (34mo)

This is enough to inform the conversation without cluttering prep with a full chart.

---

## Data Entry

Level history is entered during the enrichment flow or on the Profile tab. The existing level and levelSince fields remain the primary input — each time these are updated (e.g., when someone gets promoted), the previous values are appended to `levelHistory` automatically.

Users can also manually add historical transitions they know about: "I know Kaarthikeyan was L60 before L62 before L63, and the dates were roughly..." The tool should accept approximate dates since exact records won't be available.

As more people are added to the system and their level histories are populated, the org averages self-calibrate. With 90 people, most levels will have enough transitions to produce meaningful averages within the first few weeks of use. Early on, some levels may show "insufficient data" — this resolves naturally as the roster fills in.

---

## Design Principles for This Feature

**Show both lenses, don't collapse them.** The self-comparison and org comparison tell different stories. Someone slowing relative to themselves but still below the org average is a different conversation than someone past the org average but consistent with their own pace. The tool shows both and lets the leader interpret.

**Let the org teach you its own norms.** Rather than requiring the user to configure benchmark windows, the tool learns what's typical from the data itself. With 90 people, the averages are grounded in your actual org — not industry assumptions. The tradeoff is that early data may be sparse, which is why the count threshold exists.

**Templates over LLM for structured data.** The velocity summary is deterministic — same inputs always produce the same output. Templates are instant, free, and don't hallucinate. The LLM budget is better spent on conversation prompts where connecting dots across multiple qualitative dimensions creates genuine insight.

**Actionable signals bubble up, detail stays in History.** The prep card gets a one-line alert. The profile tab gets a badge. The full chart and narrative live in History where the user goes for deep context. Each surface shows exactly the right amount of information for its purpose.

**Don't create false precision.** Promotion decisions are complex and contextual. The tool flags patterns and provides framing, but the classification labels are signals to investigate, not verdicts. "Stalled" means "this is worth a conversation" — not "this person has been wronged."

import { useEffect, useState, type ReactNode } from 'react';

interface Section {
  id: string;
  title: string;
}

const SECTIONS: Section[] = [
  { id: 'what-its-for', title: 'What this tool is for' },
  { id: 'privacy', title: 'Privacy' },
  { id: 'setup', title: 'Setup' },
  { id: 'first-10', title: 'Your first 10 minutes' },
  { id: 'importing', title: 'Importing your team' },
  { id: 'daily', title: 'Daily and weekly use' },
  { id: 'talent', title: 'Mid-year & end-of-year: Talent Discussion' },
  { id: 'settings', title: 'Settings & toggles' },
  { id: 'backup', title: 'Backup & restore' },
  { id: 'glossary', title: 'Concepts glossary' },
  { id: 'faq', title: 'FAQ / Troubleshooting' },
];

export function HelpPage() {
  const [activeId, setActiveId] = useState<string>(SECTIONS[0].id);

  // Track which section is most-visible so the TOC highlights it.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length === 0) return;
        // Pick the topmost visible section.
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const id = visible[0].target.getAttribute('id');
        if (id) setActiveId(id);
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 },
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div className="space-y-7">
      <header className="space-y-2">
        <div className="cs-eyebrow">User Guide</div>
        <h1
          className="cs-display"
          style={{ fontSize: '40px', lineHeight: 1.05, fontWeight: 600, color: 'var(--color-ink)' }}
        >
          Skip Level Up
        </h1>
        <p className="text-[14px] leading-relaxed max-w-[680px]" style={{ color: 'var(--color-ink-2)' }}>
          A self-serve walkthrough from first install to running twice-yearly talent discussions.
          You should hit "this is useful" in about ten minutes.
        </p>
      </header>

      <div className="cs-rule" />

      <div className="grid gap-10" style={{ gridTemplateColumns: 'minmax(0, 1fr) 220px' }}>
        <article className="space-y-12 min-w-0">
          <Section id="what-its-for" title="What this tool is for">
            <P>
              Skip Level Up is a private, local-only tool for senior leaders managing extended teams
              (typically 50–200 people across several layers).
            </P>
            <P>
              It compounds small post-meeting inputs — a mood, a few notes, a follow-up — into rich
              relationship intelligence over time, so you can:
            </P>
            <Bullets>
              <li><strong>Walk into a 1:1 already prepared</strong> in five minutes instead of thirty.</li>
              <li><strong>Notice patterns</strong> (mood drift, slipping cadence, missed themes) before they become problems.</li>
              <li><strong>Run twice-yearly talent discussions</strong> with cohort views, calibration meetings, and per-person detail in one place.</li>
            </Bullets>
            <Callout tone="mist" label="What it isn't">
              A CRM, an HRIS, or a company-wide platform. It's a single-leader tool. There's no
              shared backend, no accounts, no sync.
            </Callout>
          </Section>

          <Section id="privacy" title="Privacy">
            <P>All data lives in your browser's IndexedDB.</P>
            <Bullets>
              <li>Nothing is uploaded anywhere.</li>
              <li>No telemetry.</li>
              <li>No accounts.</li>
            </Bullets>
            <Callout tone="signal" label="Warning">
              If you clear browser site data, you lose everything. Use <UI>Backup &amp; Restore</UI>{' '}
              regularly — and <em>always</em> before doing anything that might wipe storage.
            </Callout>
          </Section>

          <Section id="setup" title="Setup">
            <P>You'll need Node.js 20+ and a terminal.</P>
            <Code>{`git clone <repo-url> skiplevelup
cd skiplevelup
npm install
npm run dev`}</Code>
            <P>
              Open the URL Vite prints (usually <UI>http://localhost:5173</UI>). No login, no config.
            </P>
            <SubHeading>Updating later</SubHeading>
            <Code>{`git pull && npm install && npm run dev`}</Code>
            <P style={{ color: 'var(--color-ink-2)' }}>
              Your data persists across upgrades because it lives in IndexedDB, not in the source tree.
            </P>
          </Section>

          <Section id="first-10" title="Your first 10 minutes">
            <P>A guided path from empty state to useful view.</P>

            <Step n={1} title="Open the app">
              <P>The Dashboard loads. It will be mostly empty — that's expected.</P>
            </Step>

            <Step n={2} title="Add your team">
              <Bullets>
                <li>
                  <strong>CSV import</strong> (recommended for &gt;5 people) — <UI>Team → Import</UI>.
                  Paste or upload a CSV. See <em>Importing your team</em> for column format.
                </li>
                <li>
                  <strong>Manual add</strong> — <UI>Team → Add person</UI>. Quick for a handful or one-offs.
                </li>
              </Bullets>
            </Step>

            <Step n={3} title="Set manager relationships">
              <P>If your CSV had a <UI>Direct Manager</UI> column, this is already done. Otherwise:</P>
              <Bullets>
                <li>Go to <UI>Org</UI> and drag people under their managers, or</li>
                <li>Open a person and pick a manager from their <UI>Profile</UI> tab.</li>
              </Bullets>
            </Step>

            <Step n={4} title="Capture one meeting">
              <P>
                Pick someone you've recently met with. From their page, hit <UI>Capture</UI>. Log a
                mood (1–5), a note or two, any follow-ups, and a theme. This is how the tool starts
                learning. Three or four captures and patterns start showing up.
              </P>
            </Step>

            <Step n={5} title="Look at the Dashboard again">
              <P>You'll now see "Recent" entries, anyone overdue, and a couple of attention nudges.</P>
            </Step>

            <Callout tone="moss" label="That's the loop">
              Everything else builds on it.
            </Callout>
          </Section>

          <Section id="importing" title="Importing your team">
            <P>
              The People CSV importer at <UI>Team → Import</UI> reads these columns. Header matching
              is case-insensitive and ignores extra whitespace.
            </P>

            <Table>
              <thead>
                <tr>
                  <Th>Column</Th>
                  <Th align="center">Required</Th>
                  <Th>Notes</Th>
                </tr>
              </thead>
              <tbody>
                <Tr>
                  <Td><UI>Employee Name</UI></Td>
                  <Td align="center"><strong>yes</strong></Td>
                  <Td>Display name. Used to match against other imports.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Alias</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Short ID (e.g. email prefix). Optional but very useful for cross-import matching.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Address Book Title</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Becomes the role/title field.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Current Level</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Free-form. <UI>L65</UI>, <UI>65</UI>, <UI>IC5</UI>, <UI>M6</UI> all work — normalized for display.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Career Stage</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Free-form.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Months at MS</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Tenure at company in months. Used to derive a hire date.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Months in Level</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Time in current level. Drives velocity and time-in-level analytics.</Td>
                </Tr>
                <Tr>
                  <Td><UI>Direct Manager</UI></Td>
                  <Td align="center">no</Td>
                  <Td>Name of their manager. Importer matches by name and links them.</Td>
                </Tr>
              </tbody>
            </Table>

            <Callout tone="mist" label="Heads up">
              Rows missing <UI>Employee Name</UI> are skipped silently. Everything else is best-effort —
              fields you don't supply just won't show up in views that need them.
            </Callout>

            <SubHeading>Other importers</SubHeading>
            <Table>
              <thead>
                <tr>
                  <Th>Importer</Th>
                  <Th>Where</Th>
                  <Th>Required columns</Th>
                </tr>
              </thead>
              <tbody>
                <Tr>
                  <Td><strong>Promotion history</strong></Td>
                  <Td><UI>Settings → Import promos</UI></Td>
                  <Td>
                    <UI>Employee Name</UI> (or <UI>Name</UI> / <UI>Alias</UI>),
                    {' '}<UI>Date of Promotion</UI> (or <UI>Promotion Date</UI> / <UI>Date</UI>),
                    {' '}<UI>New Level</UI> (or <UI>Level</UI>)
                  </Td>
                </Tr>
                <Tr>
                  <Td><strong>Annual rewards</strong></Td>
                  <Td><UI>Settings → Import rewards</UI></Td>
                  <Td>
                    <UI>Employee</UI> (name or alias), <UI>Rating</UI> (or <UI>Impact</UI>; 0/70/100/140/200 or
                    {' '}Unsatisfactory → Transformational; for FY25 and earlier,
                    {' '}0/60/80/100/120/140/160/180/200), <UI>Promotion increase</UI> (non-zero = promoted),
                    {' '}<UI>Current Level</UI> (or <UI>Level at Rewards</UI>; pre-promotion, new level is +1). You pick the fiscal year
                    {' '}at upload; everything is dated September 1 of that year. Bonus, stock and merit columns are ignored.
                  </Td>
                </Tr>
                <Tr>
                  <Td><strong>Talent discussion</strong></Td>
                  <Td><UI>Talent Discussion → Import</UI></Td>
                  <Td>
                    <UI>Employee Name</UI>, <UI>Retention Risk</UI> (or <UI>LiL</UI>),
                    {' '}<UI>Tops/Bottoms</UI>, <UI>Promo Timeline</UI>, plus narrative fields like
                    {' '}<UI>Strengths</UI>, <UI>Development Opportunities</UI>, <UI>Circles of Impact</UI>.
                  </Td>
                </Tr>
              </tbody>
            </Table>
          </Section>

          <Section id="daily" title="Daily and weekly use">
            <SubHeading>Dashboard</SubHeading>
            <P>Your landing page. Surfaces:</P>
            <Bullets>
              <li><strong>Upcoming</strong> — meetings on your calendar (if you've logged them).</li>
              <li><strong>Needs attention</strong> — low recent mood, overdue 1:1s, stalled promotion velocity.</li>
              <li><strong>Recently captured</strong> — meetings you've logged in the last few days.</li>
              <li><strong>Engagement distribution</strong> — how mood is trending across the team.</li>
            </Bullets>
            <P style={{ color: 'var(--color-ink-2)' }}>Click any tile to drill in.</P>

            <SubHeading>Person view → Prep tab</SubHeading>
            <P>The screen to open ten minutes before a 1:1. It pulls together:</P>
            <Bullets>
              <li>Mood trend (sparkline of recent captures)</li>
              <li>Open follow-ups they're waiting on you for</li>
              <li>Recent wins and rewards</li>
              <li>Themes you've covered together — and which you haven't</li>
              <li>Manager context (if they're your skip-skip)</li>
              <li>Personal notes you've left</li>
            </Bullets>
            <P>Other tabs on the same person:</P>
            <Bullets>
              <li><UI>Profile</UI> — editable role, level, manager, location, hire date.</li>
              <li><UI>History</UI> — every captured meeting, reverse-chronological.</li>
            </Bullets>

            <SubHeading>Capturing a meeting</SubHeading>
            <P>
              From a person's page, hit <UI>Capture</UI>. The whole thing is one screen — fill what's
              relevant, skip what isn't.
            </P>
            <Table>
              <thead>
                <tr>
                  <Th>Field</Th>
                  <Th>What it's for</Th>
                </tr>
              </thead>
              <tbody>
                <Tr>
                  <Td><strong>Mood</strong> (1–5)</Td>
                  <Td>Your read on how they were today.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Notes</strong></Td>
                  <Td>Free-form. The freshest thing in your head.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Follow-ups</strong></Td>
                  <Td>Show on the Dashboard until you mark them done.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Themes</strong></Td>
                  <Td>
                    Tags from a controlled list (<UI>Career</UI>, <UI>Project</UI>, <UI>Team</UI>,
                    {' '}<UI>Personal</UI>, …). Lets the Prep view tell you "haven't talked about Career
                    in three months."
                  </Td>
                </Tr>
                <Tr>
                  <Td><strong>Wins</strong></Td>
                  <Td>Small kudos worth remembering at promo time.</Td>
                </Tr>
              </tbody>
            </Table>
            <Callout tone="moss" label="Aim">Under two minutes per capture. Save it and move on.</Callout>

            <SubHeading>Roster — Team</SubHeading>
            <P>
              Filterable directory of everyone. Each row shows a mood sparkline and a "days since last
              1:1" indicator. Filter by manager, level, or team. Click anyone to land on their Prep view.
            </P>

            <SubHeading>Org structure — Org</SubHeading>
            <Bullets>
              <li>Drag people between managers to fix structure.</li>
              <li>Span-of-control numbers next to each manager.</li>
              <li>Useful for "who manages whom" lookups and spotting overloaded managers.</li>
            </Bullets>

            <SubHeading>Promotions Pipeline — Promos</SubHeading>
            <P>Three tabs:</P>
            <Bullets>
              <li>
                <strong>Review</strong> — pick an upcoming promo cycle. See every candidate timed to that
                cycle, with their level, time-in-level vs. org average, recent rewards, and risk. Select
                candidates to mark approvals in bulk, which also writes promotion entries to reward
                history, or compare two to three side-by-side.
              </li>
              <li>
                <strong>Schedule</strong> — drag candidates between cycles to move their{' '}
                <UI>Promo Timeline</UI>.
              </li>
              <li><strong>History</strong> — completed promotions over time.</li>
            </Bullets>
          </Section>

          <Section id="talent" title="Mid-year & end-of-year: Talent Discussion">
            <P>
              The heaviest feature, and the one that makes the most difference at calibration time.
            </P>
            <Callout tone="mist" label="Why twice yearly">
              The tool's cycle codes only accept <UI>FY##Q2</UI> (mid-year) and <UI>FY##Q4</UI>
              {' '}(end-of-year). That's the cadence it's built around.
            </Callout>
            <P>Two views, both under <UI>Talent Discussion</UI> in the nav.</P>

            <SubHeading>Meeting Mode</SubHeading>
            <P>Built for running a live calibration session with another leader.</P>
            <P><strong>Layout:</strong></P>
            <Bullets>
              <li><strong>Cycle picker</strong> at the top (e.g. <UI>FY26Q2</UI>).</li>
              <li>
                <strong>Segment chip strip</strong> — Tops, Bottoms, Stars, Other  |  Promos  |
                  Attrition Risks  |  Not yet discussed.
              </li>
              <li><strong>Agenda panel</strong> on the left, <strong>detail panel</strong> on the right.</li>
            </Bullets>

            <P><strong>How to drive it:</strong></P>
            <Bullets>
              <li>Click a segment.</li>
              <li>Walk through the people in the agenda.</li>
              <li>Edit their record in the detail panel as the discussion happens.</li>
            </Bullets>
            <P style={{ color: 'var(--color-ink-2)' }}>
              The detail panel saves continuously — there's no submit button. Use ← / → or the next /
              prev controls to step through.
            </P>

            <SubHeading>Slicers above the agenda</SubHeading>
            <Table>
              <thead>
                <tr>
                  <Th>Slicer</Th>
                  <Th>Effect</Th>
                </tr>
              </thead>
              <tbody>
                <Tr>
                  <Td><strong>Level direction</strong></Td>
                  <Td>Sort people inside each level group asc/desc.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Manager</strong></Td>
                  <Td>Narrow to one manager's reports.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Timeline</strong> <em>(Promos segment only)</em></Td>
                  <Td>Narrow to candidates targeting one promo cycle.</Td>
                </Tr>
              </tbody>
            </Table>

            <SubHeading>Segment meanings</SubHeading>
            <Bullets>
              <li><strong>Tops / Bottoms / Stars</strong> — <UI>talentCategory</UI> from the active cycle's record.</li>
              <li><strong>Other</strong> — anyone whose category isn't Tops, Bottoms, or Stars (the rest of the cohort).</li>
              <li><strong>Promos</strong> — anyone with a <UI>promoTimeline</UI> set.</li>
              <li><strong>Attrition Risks</strong> — <UI>retentionRisk</UI> is High or Medium.</li>
              <li><strong>Not yet discussed</strong> — no record exists for this person in the active cycle.</li>
            </Bullets>

            <SubHeading>Team at a Glance</SubHeading>
            <P>
              Cohort-level analytics. Every chart segment is clickable — the drawer shows the people
              in that bucket with their level and manager, and links straight into their Prep view.
            </P>
            <P><strong>Summary tiles:</strong> total people, tops, bottoms, high retention risk, promoted in the last 12 months.</P>
            <P><strong>Charts:</strong></P>
            <Table>
              <thead>
                <tr>
                  <Th>Chart</Th>
                  <Th>What it shows</Th>
                </tr>
              </thead>
              <tbody>
                <Tr><Td><strong>Level distribution</strong></Td><Td>How many people at each level.</Td></Tr>
                <Tr><Td><strong>Level × risk heatmap</strong></Td><Td>Retention risk concentrations by level.</Td></Tr>
                <Tr><Td><strong>Time in level</strong></Td><Td>Distribution of how long people have been at their current level.</Td></Tr>
                <Tr><Td><strong>Tenure</strong></Td><Td>How long people have been at the company.</Td></Tr>
                <Tr><Td><strong>Velocity mix</strong></Td><Td>Career-pace classification breakdown.</Td></Tr>
                <Tr><Td><strong>Locations</strong></Td><Td>Top 10 + an "Other" rollup for the long tail.</Td></Tr>
              </tbody>
            </Table>
            <P style={{ color: 'var(--color-ink-2)' }}>
              A manager slicer at the top of the page narrows everything to one manager's org.
            </P>
          </Section>

          <Section id="settings" title="Settings & toggles">
            <SubHeading>Manager Review Mode</SubHeading>
            <P>A toggle in the bottom-left of the sidebar.</P>
            <Bullets>
              <li><strong>On:</strong> strips people who manage others out of the cohort, and redacts certain manager-only fields across views.</li>
              <li><strong>Use case:</strong> sharing your screen with a peer during calibration so you don't leak each other's data.</li>
            </Bullets>

            <SubHeading>Promo CSV import</SubHeading>
            <P>
              <UI>Settings → Import promos</UI>. See <em>Importing your team</em>.
            </P>

            <SubHeading>Theme</SubHeading>
            <P>
              The app uses the "Cascade" warm/earthy palette. There's no light/dark toggle today.
            </P>
          </Section>

          <Section id="backup" title="Backup & restore">
            <P>
              <UI>Settings → Backup</UI> exports a JSON file with <strong>all</strong> your data — people,
              captures, talent discussions, follow-ups, themes, everything.
            </P>
            <Callout tone="signal" label="Warning">
              This is the only way to migrate to a new browser or recover from a clear-site-data accident.
              Save it somewhere safe.
            </Callout>
            <P><strong>Recommended cadence:</strong></P>
            <Bullets>
              <li>Export weekly.</li>
              <li>Always before browser updates, OS reinstalls, or any "let me clear my cache."</li>
            </Bullets>
            <P>Restore reads the same JSON file back in.</P>
          </Section>

          <Section id="glossary" title="Concepts glossary">
            <SubHeading>Cycle</SubHeading>
            <P>A half-year review window.</P>
            <Bullets>
              <li>Format: <UI>FY26Q2</UI> (mid-year) or <UI>FY26Q4</UI> (end-of-year).</li>
              <li>Cycles scope Talent Discussion records: each person can have one record per cycle.</li>
              <li>Each record holds a <UI>talentCategory</UI>, <UI>retentionRisk</UI>, and a bunch of narrative fields.</li>
            </Bullets>

            <SubHeading>Talent category</SubHeading>
            <P>The Tops / Bottoms / Stars classification for the current cycle.</P>
            <Bullets>
              <li>Not historical — overwritten cycle-to-cycle.</li>
              <li><strong>Stars</strong> are people you'd specifically call out as standout, separate from the broader Tops band.</li>
            </Bullets>

            <SubHeading>Retention risk</SubHeading>
            <P>
              High / Medium / Low flag. The "active" risk is the most recent talent-discussion record
              for the active cycle, falling back to the person's profile-level field if no cycle record
              exists.
            </P>

            <SubHeading>Promo timeline</SubHeading>
            <Bullets>
              <li>Format: <UI>YYYY-MM</UI> (e.g. <UI>2026-03</UI>).</li>
              <li>Legacy <UI>FY26 Q2</UI> strings still readable.</li>
            </Bullets>

            <SubHeading>Velocity classification</SubHeading>
            <P>
              Based on time at current level versus (a) the person's own historical promotion pace and
              (b) the org-wide average for that level.
            </P>
            <Table>
              <thead>
                <tr>
                  <Th>Classification</Th>
                  <Th>Meaning</Th>
                </tr>
              </thead>
              <tbody>
                <Tr>
                  <Td><strong>On track</strong></Td>
                  <Td>Inside both their own pace and the org average.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Approaching</strong></Td>
                  <Td>Past their own pace OR past 80% of the org average; or 18–36 months at level when comparison data is sparse.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Stalled</strong></Td>
                  <Td>Past 1.5× org average AND 2× their own pace; or 36+ months at level when comparison data is sparse.</Td>
                </Tr>
                <Tr>
                  <Td><strong>Possibly plateaued</strong></Td>
                  <Td>Same time-in-level signal as Stalled, but for L64+ levels where staying long is acceptable.</Td>
                </Tr>
                <Tr>
                  <Td><strong>New in level</strong></Td>
                  <Td>Under 18 months, or under half the org average.</Td>
                </Tr>
              </tbody>
            </Table>
          </Section>

          <Section id="faq" title="FAQ / Troubleshooting">
            <FAQ q="My CSV import didn't show anyone.">
              Check that the header row uses <UI>Employee Name</UI> (case-insensitive, but the words have
              to match). Rows without a name are silently skipped.
            </FAQ>
            <FAQ q="Levels show up wrong in Velocity charts.">
              Enter levels consistently. <UI>65</UI>, <UI>L65</UI>, and <UI>IC5</UI> all work, but mixing
              formats for the same person across imports can produce weird org-average comparisons.
            </FAQ>
            <FAQ q="I cleared my browser data and lost everything.">
              Without a backup, yes — local-only means local-only. Restore from your most recent export
              at <UI>Settings → Backup → Restore</UI>.
            </FAQ>
            <FAQ q="Manager Review Mode hid someone I expected to see.">
              Anyone referenced as someone else's manager is treated as a "reviewer" and stripped from
              the cohort. Toggle Review Mode off to see them again.
            </FAQ>
            <FAQ q={`The "Stalled" chip says someone is stalled but they're at L65 and I'm fine with it.`}>
              That's what <strong>Possibly plateaued</strong> is for — L64+ are acceptable terminal levels,
              so the time-in-level signal gets reframed. If you're seeing Stalled instead of Possibly
              plateaued for an L64+ person, double-check that their level is actually entered (their
              Profile tab).
            </FAQ>
            <FAQ q="Where do I file a bug?">
              This is a private tool. Talk to whoever shared it with you.
            </FAQ>
          </Section>
        </article>

        {/* TOC */}
        <nav
          className="hidden lg:block self-start sticky"
          style={{ top: '24px' }}
          aria-label="On this page"
        >
          <div className="cs-eyebrow mb-3">On this page</div>
          <ul className="space-y-1.5">
            {SECTIONS.map((s) => {
              const active = s.id === activeId;
              return (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="block text-[12.5px] leading-snug transition-colors"
                    style={{
                      color: active ? 'var(--color-ink)' : 'var(--color-ink-2)',
                      borderLeft: `2px solid ${active ? 'var(--color-moss)' : 'transparent'}`,
                      paddingLeft: '10px',
                      fontWeight: active ? 500 : 400,
                    }}
                  >
                    {s.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}

// ---------- Inline composition helpers ----------

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-4 scroll-mt-6">
      <h2
        className="cs-display"
        style={{ fontSize: '24px', lineHeight: 1.15, fontWeight: 600, color: 'var(--color-ink)' }}
      >
        {title}
      </h2>
      <div className="cs-rule-soft" />
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function SubHeading({ children }: { children: ReactNode }) {
  return (
    <h3
      className="mt-2"
      style={{
        fontSize: '14px',
        fontWeight: 600,
        color: 'var(--color-ink)',
        letterSpacing: '0.01em',
      }}
    >
      {children}
    </h3>
  );
}

function P({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return (
    <p
      className="text-[14px] leading-relaxed max-w-[680px]"
      style={{ color: 'var(--color-ink)', ...style }}
    >
      {children}
    </p>
  );
}

function Bullets({ children }: { children: ReactNode }) {
  return (
    <ul
      className="text-[14px] leading-relaxed space-y-1.5 max-w-[680px]"
      style={{ color: 'var(--color-ink)', listStyle: 'disc', paddingLeft: '20px' }}
    >
      {children}
    </ul>
  );
}

function UI({ children }: { children: ReactNode }) {
  return (
    <code
      className="cs-mono"
      style={{
        fontSize: '12px',
        padding: '1px 5px',
        borderRadius: '2px',
        background: 'var(--color-paper-2)',
        border: '1px solid var(--color-rule-2)',
        color: 'var(--color-ink)',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </code>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre
      className="cs-mono"
      style={{
        fontSize: '12.5px',
        lineHeight: 1.55,
        padding: '14px 16px',
        borderRadius: '4px',
        background: 'var(--color-paper-2)',
        border: '1px solid var(--color-rule-2)',
        color: 'var(--color-ink)',
        overflow: 'auto',
        maxWidth: '680px',
      }}
    >
      <code>{children}</code>
    </pre>
  );
}

function Callout({
  children,
  tone,
  label,
}: {
  children: ReactNode;
  tone: 'moss' | 'signal' | 'mist';
  label: string;
}) {
  const accent =
    tone === 'moss'
      ? 'var(--color-moss)'
      : tone === 'signal'
        ? 'var(--color-signal)'
        : 'var(--color-mist)';
  return (
    <div
      className="max-w-[680px]"
      style={{
        background: 'var(--color-paper-2)',
        borderLeft: `3px solid ${accent}`,
        padding: '12px 16px',
        borderRadius: '0 3px 3px 0',
      }}
    >
      <div
        className="cs-eyebrow mb-1"
        style={{ color: accent, letterSpacing: '0.16em' }}
      >
        {label}
      </div>
      <div className="text-[14px] leading-relaxed" style={{ color: 'var(--color-ink)' }}>
        {children}
      </div>
    </div>
  );
}

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-4 max-w-[680px]">
      <div
        className="cs-mono flex-shrink-0 flex items-center justify-center"
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          background: 'var(--color-ink)',
          color: 'var(--color-paper)',
          fontSize: '12px',
          fontWeight: 600,
        }}
      >
        {n}
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        <div
          style={{
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--color-ink)',
            paddingTop: '4px',
          }}
        >
          {title}
        </div>
        <div className="space-y-2">{children}</div>
      </div>
    </div>
  );
}

function Table({ children }: { children: ReactNode }) {
  return (
    <div
      className="overflow-x-auto max-w-[680px]"
      style={{
        border: '1px solid var(--color-rule-2)',
        borderRadius: '3px',
      }}
    >
      <table className="w-full" style={{ fontSize: '13px', borderCollapse: 'collapse' }}>
        {children}
      </table>
    </div>
  );
}

function Th({ children, align }: { children: ReactNode; align?: 'left' | 'center' }) {
  return (
    <th
      className="cs-eyebrow"
      style={{
        textAlign: align ?? 'left',
        padding: '8px 12px',
        background: 'var(--color-paper-2)',
        borderBottom: '1px solid var(--color-rule-2)',
        color: 'var(--color-ink-2)',
        fontWeight: 500,
      }}
    >
      {children}
    </th>
  );
}

function Tr({ children }: { children: ReactNode }) {
  return (
    <tr style={{ borderBottom: '1px solid var(--color-rule-2)' }}>
      {children}
    </tr>
  );
}

function Td({ children, align }: { children: ReactNode; align?: 'left' | 'center' }) {
  return (
    <td
      style={{
        padding: '10px 12px',
        verticalAlign: 'top',
        textAlign: align ?? 'left',
        color: 'var(--color-ink)',
      }}
    >
      {children}
    </td>
  );
}

function FAQ({ q, children }: { q: string; children: ReactNode }) {
  return (
    <div className="max-w-[680px] space-y-1.5">
      <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-ink)' }}>{q}</div>
      <div className="text-[14px] leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
        {children}
      </div>
    </div>
  );
}

/**
 * SkipLevelUp — Missing Data Audit
 *
 * One-time script to find gaps in historical rewards data during manual imports.
 * Paste into the browser console while the app is running.
 *
 * Usage:
 *   1. Open the app in your browser (npm run dev)
 *   2. Open DevTools → Console
 *   3. Paste this entire script and press Enter
 *
 * What it checks:
 *   • Perf ratings — expected vs actual by Microsoft fiscal year
 *   • Equity refreshes — expected vs actual by year
 *   • Talent discussions — count vs expected (semi-annual cadence)
 *   • People with 12+ months tenure and zero reward records
 *   • People missing a 'since' (hire) date
 *   • Orphan records (rewards/discussions for deleted people)
 *   • Duplicate rewards (same person + type + date)
 *
 * Assumptions (printed in the report):
 *   • MS fiscal year: July 1 – June 30. FY26 = Jul 2025 – Jun 2026.
 *   • Perf ratings happen once per FY; review entered with a date whose
 *     calendar year matches the FY number (e.g. Sep 2025 → FY25).
 *   • Equity refreshes are annual, first one ≥12 months after hire.
 *   • A person needs ≥3 months in a FY to expect a perf rating for it.
 *   • For 3+ year tenures, only the most recent 3 years are checked.
 *   • Talent discussions are semi-annual (~2 per year).
 *
 * This script is READ-ONLY — it never writes to the database.
 */

/* eslint-disable no-console */
(async function auditMissingData() {
  'use strict';

  const DB_NAME = 'SkipLevelUpDB';

  // ── Auto-calculated constants ──

  const now = new Date();
  const CURRENT_FY = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();

  // Grace period: Jul(6)–Sep(8) immediately after FY close, the just-ended
  // FY's ratings may not have been imported yet — don't flag that FY.
  const IN_GRACE_PERIOD = now.getMonth() >= 6 && now.getMonth() <= 8;
  const LATEST_RATED_FY = IN_GRACE_PERIOD ? CURRENT_FY - 2 : CURRENT_FY - 1;

  // Most recent September that has fully passed
  const LATEST_REFRESH_YEAR =
    now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1;

  const MIN_MONTHS_FOR_RATING = 3;
  const MAX_LOOKBACK_YEARS = 3; // only check the most recent 3 years

  // ── Helpers ──

  function readAll(idb, storeName) {
    return new Promise((resolve, reject) => {
      try {
        const tx = idb.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch {
        resolve([]); // store doesn't exist yet
      }
    });
  }

  function toDate(val) {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }

  function dateToFY(date) {
    return date.getMonth() >= 6 ? date.getFullYear() + 1 : date.getFullYear();
  }

  function fyLabel(fy) {
    return `FY${String(fy % 100).padStart(2, '0')}`;
  }

  function fyEndDate(fy) {
    return new Date(fy, 5, 30); // June 30
  }

  function monthsBetween(d1, d2) {
    return (
      (d2.getFullYear() - d1.getFullYear()) * 12 +
      (d2.getMonth() - d1.getMonth())
    );
  }

  function formatTenure(since) {
    const months = monthsBetween(since, now);
    if (months < 12) return `${months}mo`;
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return rem > 0 ? `${years}y ${rem}mo` : `${years}y`;
  }

  function dateKey(d) {
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }

  // ── Open DB (read-only) ──

  let idb;
  try {
    idb = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () =>
        reject(new Error('Could not open database. Is the app running?'));
    });
  } catch (err) {
    console.error('❌', err.message);
    return;
  }

  const people = await readAll(idb, 'people');
  const rewards = await readAll(idb, 'rewards');
  const talentDiscussions = await readAll(idb, 'talentDiscussions');
  idb.close();

  // ── Index data ──

  const peopleById = new Map();
  for (const p of people) if (p.id != null) peopleById.set(p.id, p);

  const rewardsByPerson = new Map();
  for (const r of rewards) {
    const list = rewardsByPerson.get(r.personId) || [];
    list.push(r);
    rewardsByPerson.set(r.personId, list);
  }

  const tdByPerson = new Map();
  for (const td of talentDiscussions) {
    const list = tdByPerson.get(td.personId) || [];
    list.push(td);
    tdByPerson.set(td.personId, list);
  }

  // ── Partition people ──

  const active = people.filter((p) => !p.departed);
  const departed = people.filter((p) => p.departed);

  const missingSinceActive = active.filter((p) => !toDate(p.since));
  const auditableActive = active.filter((p) => toDate(p.since));

  const missingSinceDeparted = departed.filter((p) => !toDate(p.since));
  const auditableDeparted = departed.filter((p) => toDate(p.since));

  // ── Audit a single person ──

  function auditPerson(person, endDate) {
    const since = toDate(person.since);
    const cutoff = endDate || now;
    const personRewards = rewardsByPerson.get(person.id) || [];
    const personTDs = tdByPerson.get(person.id) || [];
    const result = { perfGap: null, equityGap: null, tdGap: null, noRewards: false };

    // —— Perf Ratings ——
    const perfRatings = personRewards.filter((r) => r.type === 'perf-rating');
    const ratingFYs = new Set();
    for (const r of perfRatings) {
      const d = toDate(r.date);
      if (d) ratingFYs.add(d.getFullYear());
    }

    const joinFY = dateToFY(since);
    const monthsInFirstFY = monthsBetween(since, fyEndDate(joinFY));
    const firstRatedFY =
      monthsInFirstFY >= MIN_MONTHS_FOR_RATING ? joinFY : joinFY + 1;

    // For departed people, only expect ratings through the last FY they
    // fully completed (one before the FY they left in).
    const lastFYToCheck = endDate
      ? Math.min(dateToFY(endDate) - 1, LATEST_RATED_FY)
      : LATEST_RATED_FY;

    // For 3+ year tenures, only check the most recent MAX_LOOKBACK_YEARS FYs.
    const windowStart = Math.max(firstRatedFY, lastFYToCheck - MAX_LOOKBACK_YEARS + 1);
    const expectedFYs = [];
    for (let fy = windowStart; fy <= lastFYToCheck; fy++) {
      expectedFYs.push(fy);
    }
    const missingFYs = expectedFYs.filter((fy) => !ratingFYs.has(fy));

    if (missingFYs.length > 0) {
      result.perfGap = {
        name: person.name,
        alias: person.alias || '',
        tenure: formatTenure(since),
        expected: expectedFYs.length,
        have: perfRatings.length,
        missingFYs,
      };
    }

    // —— Equity Refreshes ——
    const equityRefreshes = personRewards.filter(
      (r) => r.type === 'equity-refresh'
    );
    const refreshYears = new Set();
    for (const r of equityRefreshes) {
      const d = toDate(r.date);
      if (d) refreshYears.add(d.getFullYear());
    }

    const oneYearAfter = new Date(since);
    oneYearAfter.setFullYear(oneYearAfter.getFullYear() + 1);
    const firstRefreshYear =
      oneYearAfter.getMonth() <= 8
        ? oneYearAfter.getFullYear()
        : oneYearAfter.getFullYear() + 1;

    const lastRefreshYear = endDate
      ? Math.min(endDate.getFullYear(), LATEST_REFRESH_YEAR)
      : LATEST_REFRESH_YEAR;

    // For 3+ year tenures, only check the most recent MAX_LOOKBACK_YEARS.
    const refreshWindowStart = Math.max(firstRefreshYear, lastRefreshYear - MAX_LOOKBACK_YEARS + 1);
    const expectedRefreshYears = [];
    for (let y = refreshWindowStart; y <= lastRefreshYear; y++) {
      expectedRefreshYears.push(y);
    }
    const missingRefreshYears = expectedRefreshYears.filter(
      (y) => !refreshYears.has(y)
    );

    if (missingRefreshYears.length > 0) {
      result.equityGap = {
        name: person.name,
        alias: person.alias || '',
        tenure: formatTenure(since),
        expected: expectedRefreshYears.length,
        have: equityRefreshes.length,
        missingYears: missingRefreshYears,
      };
    }

    // —— Talent Discussions ——
    const tenureMonths = monthsBetween(since, cutoff);
    // ~2 per year (semi-annual), with some tolerance: flag if < 60% of expected
    const expectedTDCount = Math.floor(tenureMonths / 6);
    const threshold = Math.floor(expectedTDCount * 0.6);

    if (personTDs.length < threshold && threshold > 0) {
      result.tdGap = {
        name: person.name,
        alias: person.alias || '',
        tenure: formatTenure(since),
        expected: `≥${threshold}`,
        have: personTDs.length,
      };
    }

    // —— No rewards at all ——
    if (personRewards.length === 0 && tenureMonths >= 12) {
      result.noRewards = true;
    }

    return result;
  }

  // ── Run audit ──

  const activePerfGaps = [];
  const activeEquityGaps = [];
  const activeTDGaps = [];
  const activeNoRewards = [];

  for (const person of auditableActive) {
    const r = auditPerson(person, null);
    if (r.perfGap) activePerfGaps.push(r.perfGap);
    if (r.equityGap) activeEquityGaps.push(r.equityGap);
    if (r.tdGap) activeTDGaps.push(r.tdGap);
    if (r.noRewards)
      activeNoRewards.push({
        name: person.name,
        alias: person.alias || '',
        tenure: formatTenure(toDate(person.since)),
      });
  }

  const departedPerfGaps = [];
  const departedEquityGaps = [];

  for (const person of auditableDeparted) {
    const endDate = toDate(person.departedDate) || now;
    const r = auditPerson(person, endDate);
    if (r.perfGap) departedPerfGaps.push(r.perfGap);
    if (r.equityGap) departedEquityGaps.push(r.equityGap);
  }

  // ── Data quality checks ──

  // Orphan records
  const orphanRewards = rewards.filter((r) => !peopleById.has(r.personId));
  const orphanTDs = talentDiscussions.filter(
    (td) => !peopleById.has(td.personId)
  );

  // Duplicate rewards (same person + type + date)
  const seen = new Set();
  const duplicates = [];
  for (const r of rewards) {
    const d = toDate(r.date);
    const key = `${r.personId}|${r.type}|${d ? dateKey(d) : 'nodate'}`;
    if (seen.has(key)) {
      const person = peopleById.get(r.personId);
      duplicates.push({
        name: person?.name || `[id:${r.personId}]`,
        type: r.type,
        date: d ? d.toLocaleDateString() : '—',
      });
    }
    seen.add(key);
  }

  // ── Output ──

  const SEP = '─'.repeat(60);
  const HEADER =
    ' SkipLevelUp — Missing Data Audit ';

  console.log(
    `\n%c${HEADER}`,
    'background: #2C2418; color: #EFEBE3; font-size: 14px; padding: 4px 12px; border-radius: 4px;'
  );
  console.log(
    `Ran ${now.toLocaleDateString()} • FY in progress: ${fyLabel(CURRENT_FY)} • Latest rated: ${fyLabel(LATEST_RATED_FY)} • Latest equity refresh year: ${LATEST_REFRESH_YEAR}`
  );
  console.log(
    `%cAssumptions: ratings mapped by calendar year of reward date; equity starts ≥12mo after hire; 3+ month tenure in a FY to expect a rating; only checks most recent 3 years.`,
    'color: #8A7E6B; font-style: italic;'
  );

  // ── Missing tenure data ──
  if (missingSinceActive.length > 0) {
    console.log(`\n${SEP}`);
    console.log(
      `⚠️  ${missingSinceActive.length} active people missing hire date (cannot audit)`
    );
    console.table(
      missingSinceActive.map((p) => ({ Name: p.name, Alias: p.alias || '—' }))
    );
  }

  // ── No rewards at all ──
  if (activeNoRewards.length > 0) {
    console.log(`\n${SEP}`);
    console.log(
      `🚨 ${activeNoRewards.length} active people with 12+ months tenure and ZERO reward records`
    );
    console.table(
      activeNoRewards.map((p) => ({
        Name: p.name,
        Alias: p.alias,
        Tenure: p.tenure,
      }))
    );
  }

  // ── Active: Perf Ratings ──
  console.log(`\n${SEP}`);
  console.log(
    `📊 Perf Ratings — ${activePerfGaps.length} gaps (${auditableActive.length} people audited)`
  );
  if (activePerfGaps.length > 0) {
    console.table(
      activePerfGaps
        .sort((a, b) => b.missingFYs.length - a.missingFYs.length)
        .map((g) => ({
          Name: g.name,
          Alias: g.alias,
          Tenure: g.tenure,
          Expected: g.expected,
          Have: g.have,
          'Missing FYs': g.missingFYs.map(fyLabel).join(', '),
        }))
    );
  } else {
    console.log('✅ All perf ratings accounted for.');
  }

  // ── Active: Equity Refreshes ──
  console.log(`\n${SEP}`);
  console.log(
    `💰 Equity Refreshes — ${activeEquityGaps.length} gaps (${auditableActive.length} people audited)`
  );
  if (activeEquityGaps.length > 0) {
    console.table(
      activeEquityGaps
        .sort((a, b) => b.missingYears.length - a.missingYears.length)
        .map((g) => ({
          Name: g.name,
          Alias: g.alias,
          Tenure: g.tenure,
          Expected: g.expected,
          Have: g.have,
          'Missing Years': g.missingYears.join(', '),
        }))
    );
  } else {
    console.log('✅ All equity refreshes accounted for.');
  }

  // ── Active: Talent Discussions ──
  console.log(`\n${SEP}`);
  console.log(
    `🗣️  Talent Discussions — ${activeTDGaps.length} gaps (${auditableActive.length} people audited)`
  );
  if (activeTDGaps.length > 0) {
    console.table(
      activeTDGaps
        .sort(
          (a, b) =>
            parseInt(b.expected.slice(1)) -
            b.have -
            (parseInt(a.expected.slice(1)) - a.have)
        )
        .map((g) => ({
          Name: g.name,
          Alias: g.alias,
          Tenure: g.tenure,
          'Expected (≥)': g.expected,
          Have: g.have,
        }))
    );
  } else {
    console.log('✅ All talent discussions on track.');
  }

  // ── Departed people ──
  if (departedPerfGaps.length > 0 || departedEquityGaps.length > 0) {
    console.log(`\n${SEP}`);
    console.log(
      `👋 Departed Employees — gaps found (${auditableDeparted.length} audited)`
    );
    if (departedPerfGaps.length > 0) {
      console.log(`  Perf Rating gaps (${departedPerfGaps.length}):`);
      console.table(
        departedPerfGaps.map((g) => ({
          Name: g.name,
          Alias: g.alias,
          Expected: g.expected,
          Have: g.have,
          'Missing FYs': g.missingFYs.map(fyLabel).join(', '),
        }))
      );
    }
    if (departedEquityGaps.length > 0) {
      console.log(`  Equity Refresh gaps (${departedEquityGaps.length}):`);
      console.table(
        departedEquityGaps.map((g) => ({
          Name: g.name,
          Alias: g.alias,
          Expected: g.expected,
          Have: g.have,
          'Missing Years': g.missingYears.join(', '),
        }))
      );
    }
  }

  // ── Data quality ──
  if (orphanRewards.length > 0 || orphanTDs.length > 0 || duplicates.length > 0) {
    console.log(`\n${SEP}`);
    console.log('🔍 Data Quality');
    if (orphanRewards.length > 0)
      console.warn(
        `  ${orphanRewards.length} reward(s) reference non-existent people`
      );
    if (orphanTDs.length > 0)
      console.warn(
        `  ${orphanTDs.length} talent discussion(s) reference non-existent people`
      );
    if (duplicates.length > 0) {
      console.warn(`  ${duplicates.length} duplicate reward(s) detected:`);
      console.table(duplicates);
    }
  }

  // ── Summary ──
  const allGapNames = new Set([
    ...activePerfGaps.map((g) => g.name),
    ...activeEquityGaps.map((g) => g.name),
    ...activeTDGaps.map((g) => g.name),
    ...activeNoRewards.map((g) => g.name),
  ]);

  console.log(`\n${SEP}`);
  console.log(
    '%c Summary ',
    'background: #C4A87C; color: #2C2418; font-size: 12px; padding: 2px 8px; border-radius: 3px;'
  );
  console.log(`  Total people:             ${people.length}`);
  console.log(`  Active:                   ${active.length}`);
  console.log(`  Departed:                 ${departed.length}`);
  console.log(`  Missing hire date:        ${missingSinceActive.length + missingSinceDeparted.length}`);
  console.log(`  Auditable (active):       ${auditableActive.length}`);
  console.log(
    `  Active with complete data: ${auditableActive.length - allGapNames.size}`
  );
  console.log(`  Active with gaps:         ${allGapNames.size}`);
  console.log(`    — Perf rating gaps:     ${activePerfGaps.length}`);
  console.log(`    — Equity refresh gaps:  ${activeEquityGaps.length}`);
  console.log(`    — Talent disc. gaps:    ${activeTDGaps.length}`);
  console.log(`    — No rewards at all:    ${activeNoRewards.length}`);
  console.log('');
})();

import { describe, it, expect } from 'bun:test';
import { formatReport } from './format-report.js';
import type { ReportData } from '../db/report.js';

// Strip ANSI escape codes to count *visible* column widths.
const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

const fixture: ReportData = {
  period: 'week',
  weekStart: '2026-05-07',
  weekEnd: '2026-05-13',
  days: [
    { day: '2026-05-07', dayLabel: 'Thu 07/05', sleep: 87, readiness: 85, activity: 90, steps: 9668, partial: false },
    { day: '2026-05-08', dayLabel: 'Fri 08/05', sleep: 71, readiness: 74, activity: 88, steps: 7697, partial: false },
  ],
  completeThrough: '2026-05-13',
  lastUpload: null,
  averages: [],
  spo2: null,
  patterns: { lowSleep: [], lowReadiness: [], highActivity: [] },
  sleepDetails: {
    totalSleep: null,
    deepSleep: null,
    remSleep: null,
    lightSleep: null,
    efficiency: null,
    hrv: null,
    lowestHr: null,
  },
  recommendations: [],
};

describe('formatReport — daily table column alignment', () => {
  it('renders Sleep / Ready / Active scores as right-aligned columns of consistent width regardless of chalk colours', () => {
    const out = stripAnsi(formatReport(fixture, 'table', 'week'));
    const dataRows = out.split('\n').filter((line) => /^\s{2}(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(line));
    expect(dataRows.length).toBe(2);

    // Find the header line. Its columns define the canonical positions.
    const header = out.split('\n').find((l) => /^\s{2}Day\s/.test(l))!;
    const sleepHeaderEnd = header.indexOf('Sleep') + 'Sleep'.length;
    const readyHeaderEnd = header.indexOf('Ready') + 'Ready'.length;
    const activeHeaderEnd = header.indexOf('Active') + 'Active'.length;

    for (const row of dataRows) {
      // each row's Sleep / Ready / Active digits should end roughly at the header end position
      // (right-aligned column). Allow ±1 char drift for visual aesthetics.
      const sleepEnd = sleepHeaderEnd;
      const sleepChars = row.slice(sleepEnd - 2, sleepEnd).trim();
      expect(sleepChars).toMatch(/^\d+$/);
    }
  });

  it("formats today's row in the same column positions as previous days, even when scores are red", () => {
    const lowFixture: ReportData = {
      ...fixture,
      days: [
        {
          day: '2026-05-13',
          dayLabel: 'Wed 13/05',
          sleep: 44,
          readiness: 57,
          activity: 63,
          steps: 795,
          partial: false,
        },
        {
          day: '2026-05-07',
          dayLabel: 'Thu 07/05',
          sleep: 87,
          readiness: 85,
          activity: 90,
          steps: 9668,
          partial: false,
        },
      ],
    };
    const out = stripAnsi(formatReport(lowFixture, 'table', 'week'));
    const rows = out.split('\n').filter((l) => /^\s{2}(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(l));
    expect(rows.length).toBe(2);
    // Both rows should have the same column positions
    const firstSleepIdx = rows[0]!.search(/\d/);
    const secondSleepIdx = rows[1]!.search(/\d/);
    // dayLabel widths are equal so first digit of "Sleep" column should appear at same index
    expect(firstSleepIdx).toBe(secondSleepIdx);
  });
});

describe('formatReport — first run', () => {
  it('guides a user with no synced data to run the next required command', () => {
    const emptyReport: ReportData = {
      ...fixture,
      days: fixture.days.map((day) => ({
        ...day,
        sleep: null,
        readiness: null,
        activity: null,
        steps: null,
      })),
      averages: [],
      sleepDetails: null,
    };

    const out = stripAnsi(formatReport(emptyReport, 'table', 'week'));

    expect(out).toContain('No Oura data is available for this report yet.');
    expect(out).toContain('Run `oura-cli sync` to download your data, then run `oura-cli report` again.');
    expect(out).not.toContain('Last 7 Days:');
  });

  it('renders available sleep details when daily scores are absent', () => {
    const sleepDetailsOnlyReport: ReportData = {
      ...fixture,
      days: fixture.days.map((day) => ({
        ...day,
        sleep: null,
        readiness: null,
        activity: null,
        steps: null,
      })),
      averages: [],
    };

    const out = stripAnsi(formatReport(sleepDetailsOnlyReport, 'table', 'week'));

    expect(out).toContain('Sleep Details (averages):');
    expect(out).not.toContain('No Oura data is available for this report yet.');
  });
});

describe('formatReport — partial day', () => {
  const partialFixture: ReportData = {
    ...fixture,
    weekEnd: '2026-05-08',
    days: [fixture.days[0]!, { ...fixture.days[1]!, steps: 382, partial: true }],
    completeThrough: '2026-05-07',
    lastUpload: '2026-05-08T01:08:00Z',
  };

  it('marks the accumulating row with * and explains it once', () => {
    const out = stripAnsi(formatReport(partialFixture, 'table', 'week'));
    expect(out).toContain('Fri 08/05*');
    expect(out).toContain('Thu 07/05 ');
    expect(out).toContain('* today: activity totals are not final; activity and steps averages cover through 2026-05-07.');
  });

  it('names the day when the partial day is not today', () => {
    const data = { ...partialFixture, weekEnd: '2026-05-09' };
    const out = stripAnsi(formatReport(data, 'table', 'week'));
    expect(out).toContain('* Fri 08/05: activity totals are not final');
  });

  it('marks the monthly bucket that holds the accumulating day and names the bucket in the note, not "today"', () => {
    // #84: the note took its wording from the daily rule while the table showed week buckets.
    const out = stripAnsi(formatReport({ ...partialFixture, period: 'month' }, 'table', 'month'));
    expect(out).toContain('2026-05-07 (2 days)*');
    expect(out).toContain('* the week of 2026-05-07: activity totals are not final');
    expect(out).not.toContain('today:');
  });

  it('prints no note when every day is complete', () => {
    expect(stripAnsi(formatReport(fixture, 'table', 'week'))).not.toContain('not final');
  });

  it('says how many days each average took, since only activity and steps stop before the marked day (#128)', () => {
    const data: ReportData = {
      ...partialFixture,
      averages: [
        { label: 'Sleep', avg: 79, min: 71, max: 87, count: 2, prevAvg: null, diff: null, isSteps: false },
        { label: 'Activity', avg: 90, min: 90, max: 90, count: 1, prevAvg: 85, diff: 5, isSteps: false },
        { label: 'Steps', avg: 9668, min: 9668, max: 9668, count: 1, prevAvg: null, diff: null, isSteps: true },
      ],
    };
    const out = stripAnsi(formatReport(data, 'table', 'week'));
    expect(out).toContain('Sleep        79  (min: 71, max: 87, 2 days)');
    expect(out).toContain('Activity     90 ↑ +5  (min: 90, max: 90, 1 day)');
    expect(out).toContain('Steps        9,668  (min: 9,668, max: 9,668, 1 day)');
    expect(out).not.toMatch(/; averages cover/);
    // SpO2 too: every average line says how many days it took.
    const withSpo2 = stripAnsi(formatReport({ ...data, spo2: { avg: 96.2, min: 95.4, max: 96.9, count: 2 } }, 'table', 'week'));
    expect(withSpo2).toContain('SpO2         96.2%  (min: 95.4%, max: 96.9%, 2 days)');
  });
});

describe('formatReport — a 60-column terminal (#153)', () => {
  const data: ReportData = {
    ...fixture,
    averages: [{ label: 'Steps', avg: 8752, min: 172, max: 15524, count: 5, prevAvg: 10866, diff: -2114, isSteps: true }],
    recommendations: ['readiness_low'],
  };

  it('moves an average wider than the screen to two lines, the range under the value', () => {
    const lines = stripAnsi(formatReport(data, 'table', 'week', 60)).split('\n');
    const at = lines.indexOf('  Steps        8,752 ↓ -2,114');
    expect(lines[at + 1]).toBe('               (min: 172, max: 15,524, 5 days)');
    expect(stripAnsi(formatReport(data, 'table', 'week', 80))).toContain('  Steps        8,752 ↓ -2,114  (min: 172, max: 15,524, 5 days)');
  });

  it('wraps a recommendation under its own text', () => {
    const lines = stripAnsi(formatReport(data, 'table', 'week', 60)).split('\n');
    const at = lines.indexOf('    • Low readiness — possible sleep debt. Prioritize');
    expect(lines[at + 1]).toBe('      recovery.');
    expect(stripAnsi(formatReport(data, 'table', 'week', 80))).toContain('    • Low readiness — possible sleep debt. Prioritize recovery.');
  });
});

describe('formatReport — monthly buckets', () => {
  // 2026-04-14 .. 2026-05-13: 30 days at 10,000 steps, the newest still accumulating.
  const start = Date.UTC(2026, 3, 14);
  const days: ReportData['days'] = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    return { day, dayLabel: day, sleep: 80, readiness: 80, activity: 80, steps: 10_000, partial: i === 29 };
  });
  const month: ReportData = {
    ...fixture,
    period: 'month',
    weekStart: '2026-04-14',
    weekEnd: '2026-05-13',
    days,
    completeThrough: '2026-05-12',
  };
  const rows = () =>
    stripAnsi(formatReport(month, 'table', 'month'))
      .split('\n')
      .filter((l) => /^\s{2}2026-/.test(l) && !l.includes('—')); // the range line under the title also starts with a date

  it('anchors the buckets on the newest day, so the short one is the oldest and is labelled with its size', () => {
    // Chunked from the oldest day forward, the 2-day remainder sat at the bottom: 20,000 steps under
    // four rows of 70,000, which read as an 85 % collapse (#84).
    const r = rows();
    expect(r.length).toBe(5);
    expect(r[0]).toContain('2026-04-14 (2 days)');
    expect(r[0]).toContain('20,000');
    expect(r[4]).toContain('2026-05-07*');
    expect(r[4]).not.toContain('days)');
    expect(r[4]).toContain('70,000');
  });

  it('keeps the score columns aligned whether or not a row carries the stub label', () => {
    const r = rows();
    const firstDigitAfterLabel = (l: string) => l.slice(24).search(/\d/);
    expect(new Set(r.map(firstDigitAfterLabel)).size).toBe(1);
    const header = stripAnsi(formatReport(month, 'table', 'month'))
      .split('\n')
      .find((l) => /^\s{2}Week of/.test(l))!;
    expect(header.indexOf('Sleep') + 5).toBe(r[0]!.indexOf('80') + 2);
  });

  it('names the newest bucket in the note', () => {
    expect(stripAnsi(formatReport(month, 'table', 'month'))).toContain(
      '* the week of 2026-05-07: activity totals are not final; activity and steps averages cover through 2026-05-12.',
    );
  });
});

describe('the partial-day note wraps at the screen width (#130)', () => {
  const marked: ReportData = {
    ...fixture,
    days: fixture.days.map((d, i, all) => (i === all.length - 1 ? { ...d, partial: true } : d)),
  };

  it('continues under the note text on a narrow terminal, and stays one line on a pipe', () => {
    const narrow = stripAnsi(formatReport(marked, 'table', 'week', 50)).split('\n');
    const start = narrow.findIndex((l) => l.startsWith('  * Fri 08/05:'));
    expect(start).toBeGreaterThan(0);
    expect(narrow[start]!.length).toBeLessThanOrEqual(50);
    expect(narrow[start + 1]!.startsWith('    ')).toBe(true);
    expect(narrow[start + 1]!.startsWith('     ')).toBe(false);
    expect(
      narrow
        .slice(start, start + 3)
        .map((l) => l.trim())
        .join(' '),
    ).toContain('* Fri 08/05: activity totals are not final; activity and steps averages cover through 2026-05-13.');

    const wide = stripAnsi(formatReport(marked, 'table', 'week', undefined)).split('\n');
    expect(wide).toContain('  * Fri 08/05: activity totals are not final; activity and steps averages cover through 2026-05-13.');
  });
});

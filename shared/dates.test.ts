import { formatActivityDate, isDateAllowed, isRealDate, recentDateOptions, utcDayOffset, toIsoDate } from './dates';

const now = new Date('2026-12-11T12:00:00Z');

describe('isRealDate', () => {
  it('accepts real dates incl. leap day', () => {
    expect(isRealDate('2026-12-11')).toBe(true);
    expect(isRealDate('2028-02-29')).toBe(true);
  });
  it('rejects impossible dates and garbage', () => {
    for (const bad of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '2026-12-00', '2026-12-32', '', 'garbage', '2026-1-1', '2026-12-11T00:00', ' 2026-12-11'])
      expect(isRealDate(bad)).toBe(false);
  });
});

describe('isDateAllowed', () => {
  it('window is [utcToday - 8, utcToday + 1]', () => {
    expect(isDateAllowed('2026-12-03', now)).toBe(true);
    expect(isDateAllowed('2026-12-02', now)).toBe(false);
    expect(isDateAllowed('2026-12-12', now)).toBe(true);
    expect(isDateAllowed('2026-12-13', now)).toBe(false);
  });
  it('rejects non-dates even inside the window range', () => {
    expect(isDateAllowed('2026-02-30', new Date('2026-03-01T10:00:00Z'))).toBe(false);
    expect(isDateAllowed('garbage', now)).toBe(false);
  });
  it('works across month and year ends', () => {
    const jan1 = new Date('2027-01-01T00:30:00Z');
    expect(isDateAllowed('2026-12-24', jan1)).toBe(true);
    expect(isDateAllowed('2026-12-23', jan1)).toBe(false);
    expect(isDateAllowed('2027-01-02', jan1)).toBe(true);
    expect(isDateAllowed('2027-01-03', jan1)).toBe(false);
    expect(isDateAllowed('2028-02-29', new Date('2028-03-01T23:59:00Z'))).toBe(true);
  });
});

describe('toIsoDate', () => {
  it('uses the local date, zero padded', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 11, 11, 0, 1))).toBe('2026-12-11');
  });
});

describe('recentDateOptions', () => {
  it('lists today and 7 days back with labels', () => {
    const opts = recentDateOptions(new Date(2026, 11, 11));
    expect(opts.map((o) => o.label).slice(0, 3)).toEqual(['Today', 'Yesterday', 'Wed 9 Dec']);
    expect(opts).toHaveLength(8);
    expect(opts[0]!.value).toBe('2026-12-11');
    expect(opts[7]!.value).toBe('2026-12-04');
  });
  it('is correct across month and year ends', () => {
    const opts = recentDateOptions(new Date(2027, 0, 3));
    expect(opts.map((o) => o.value)).toEqual([
      '2027-01-03', '2027-01-02', '2027-01-01', '2026-12-31', '2026-12-30', '2026-12-29', '2026-12-28', '2026-12-27',
    ]);
    expect(opts[3]!.label).toBe('Thu 31 Dec');
  });
  it('handles leap day', () => {
    const opts = recentDateOptions(new Date(2028, 2, 2));
    expect(opts.map((o) => o.value).slice(0, 4)).toEqual(['2028-03-02', '2028-03-01', '2028-02-29', '2028-02-28']);
  });
  it('produces 8 distinct consecutive days across daylight-saving changes', () => {
    // Europe: clocks go forward 2027-03-28 and back 2026-10-25.
    for (const [y, m, d] of [[2027, 2, 29], [2027, 2, 28], [2026, 9, 25], [2026, 9, 26], [2026, 9, 31]] as const) {
      const opts = recentDateOptions(new Date(y, m, d, 0, 30));
      expect(opts[0]!.value).toBe(toIsoDate(new Date(y, m, d)));
      expect(new Set(opts.map((o) => o.value)).size).toBe(8);
      for (let i = 1; i < 8; i++) {
        const prev = Date.UTC(...(opts[i - 1]!.value.split('-').map(Number) as [number, number, number]).map((n, k) => (k === 1 ? n - 1 : n)) as [number, number, number]);
        const cur = Date.UTC(...(opts[i]!.value.split('-').map(Number) as [number, number, number]).map((n, k) => (k === 1 ? n - 1 : n)) as [number, number, number]);
        expect(prev - cur).toBe(86_400_000);
      }
    }
  });
  it('ignores the time of day of the given date', () => {
    expect(recentDateOptions(new Date(2026, 11, 11, 23, 59))[0]!.value).toBe('2026-12-11');
    expect(recentDateOptions(new Date(2026, 11, 11, 0, 0))[7]!.value).toBe('2026-12-04');
  });
});

describe('formatActivityDate', () => {
  const today = new Date(2026, 11, 11);
  it('formats as "Tue 8 Dec" without comma', () => {
    expect(formatActivityDate('2026-12-08', today)).toBe('Tue 8 Dec');
    expect(formatActivityDate('2026-01-01', today)).toBe('Thu 1 Jan');
  });
  it('says Today and Yesterday', () => {
    expect(formatActivityDate('2026-12-11', today)).toBe('Today');
    expect(formatActivityDate('2026-12-10', today)).toBe('Yesterday');
  });
  it('handles year boundary for Yesterday', () => {
    expect(formatActivityDate('2026-12-31', new Date(2027, 0, 1))).toBe('Yesterday');
  });
});

describe('utcDayOffset', () => {
  it('counts days from the UTC today', () => {
    expect(utcDayOffset('2026-12-11', now)).toBe(0);
    expect(utcDayOffset('2026-12-12', now)).toBe(1);
    expect(utcDayOffset('2026-12-01', now)).toBe(-10);
  });
  it('is null for impossible dates', () => {
    expect(utcDayOffset('2026-02-30', now)).toBeNull();
    expect(utcDayOffset('nope', now)).toBeNull();
  });
});

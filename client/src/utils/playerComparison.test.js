import { describe, expect, it } from 'vitest';
import { getComparisonLeaderIndex, getComparisonStats } from './playerComparison';

describe('player comparison statistics', () => {
  it('preserves zero and marks an absent value when the other player has the statistic', () => {
    const first = { position: 'QB', stats: { passing: { yds: 0, td: null, int: 1 } } };
    const second = { position: 'QB', stats: { passing: { yds: 3650, td: 25 } } };

    expect(getComparisonStats(first, second)).toEqual([
      { label: 'Passing yards', category: 'passing', direction: 'higher', firstValue: 0, secondValue: 3650 },
      { label: 'Passing touchdowns', category: 'passing', direction: 'higher', firstValue: null, secondValue: 25 },
      { label: 'Interceptions', category: 'passing', direction: 'lower', firstValue: 1, secondValue: null },
    ]);
  });

  it.each(['K', 'DEF'])('omits unsupported sample statistics for %s', position => {
    const first = { position, stats: { rushing: { yds: 0 } } };
    const second = { position, stats: null };

    expect(getComparisonStats(first, second)).toEqual([]);
  });
});

describe('comparison leaders', () => {
  it.each([
    ['higher values', 4011, 4707, 'higher', 1],
    ['lower values, including zero', 0, 6, 'lower', 0],
    ['fractional average ranks', 3.25, 2.75, 'lower', 1],
    ['ties', 8, 8, 'higher', null],
    ['one missing value', null, 9, 'lower', null],
    ['counts without a direction', 2, 7, undefined, null],
  ])('handles %s', (_label, firstValue, secondValue, direction, expected) => {
    expect(getComparisonLeaderIndex({ firstValue, secondValue, direction })).toBe(expected);
  });
});

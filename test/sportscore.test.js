const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSportScore } = require('../sportscore');

test('SportScore feed normalization shows live matches before fixtures', () => {
  const data = normalizeSportScore({
    updated: '2026-12-27T12:00:00Z',
    matches: [
      { home: 'Next XI', away: 'Later XI', status: 'upcoming', home_score: null, away_score: null },
      { home: 'Playing XI', away: 'Away XI', status: 'live', status_text: 'In play', home_score_text: '72/2', away_score_text: '—', url: '/cricket/match/playing-v-away/' },
      { home: 'Old XI', away: 'Past XI', status: 'finished', home_score_text: '130/8', away_score_text: '131/5' }
    ]
  });
  assert.equal(data.matches[0].home, 'Playing XI');
  assert.equal(data.matches[0].homeScore, '72/2');
  assert.equal(data.matches[0].href, 'https://sportscore.com/cricket/match/playing-v-away/');
  assert.equal(data.matches[1].home, 'Next XI');
  assert.equal(data.updated, '2026-12-27T12:00:00Z');
});

test('SportScore normalization rejects unknown response envelopes', () => {
  assert.throws(() => normalizeSportScore({ data: [] }), /missing matches/);
});


function normalizeSportScore(payload) {
  if (!Array.isArray(payload?.matches)) throw new TypeError('SportScore response is missing matches');
  const matches = payload.matches.map(match => ({
    home: String(match.home || 'Home'),
    away: String(match.away || 'Away'),
    homeScore: match.home_score_text ?? match.home_score ?? '—',
    awayScore: match.away_score_text ?? match.away_score ?? '—',
    status: String(match.status || 'unknown'),
    statusText: String(match.status_text || match.status || 'Status unavailable'),
    competition: String(match.competition || 'Cricket'),
    href: typeof match.url === 'string' && match.url.startsWith('/cricket/match/')
      ? `https://sportscore.com${match.url}` : 'https://sportscore.com/cricket/'
  }));
  const live = matches.filter(match => match.status.toLowerCase() === 'live');
  const upcoming = matches.filter(match => match.status.toLowerCase() === 'upcoming');
  const finished = matches.filter(match => match.status.toLowerCase() === 'finished');
  return { matches: [...live, ...upcoming, ...finished].slice(0, 6), updated: payload.updated || null };
}

module.exports = { normalizeSportScore };


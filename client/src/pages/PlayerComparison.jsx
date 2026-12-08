import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { teamAbbreviations, teamColors } from '../constants/teamColors';
import { fetchPlayers } from '../redux/slices/playerSlice';
import { fetchRankings } from '../redux/slices/rankingSlice';
import { getComparisonLeaderIndex, getComparisonStats } from '../utils/playerComparison';
import { getPlayerHeadshot } from '../utils/playerImages';
import { summarizePlayerRankings } from '../utils/rankingUtils';
import '../style/PlayerComparisonStyle.css';

const statFormatter = new Intl.NumberFormat('en-US');
const formatStat = value => value === null ? 'N/A' : statFormatter.format(value);
const formatAverage = value => value === null ? 'N/A' : value.toFixed(2);
const statCategories = [
  ['passing', 'Passing'],
  ['rushing', 'Rushing'],
  ['receiving', 'Receiving'],
];

function formatComparisonRow(row) {
  const format = row.format ?? formatStat;
  const values = [format(row.firstValue), format(row.secondValue)];
  return {
    ...row,
    values,
    // Avoid marking a leader when the displayed values are equal after rounding.
    leader: values[0] === values[1] ? null : getComparisonLeaderIndex(row),
  };
}

function PlayerComparison() {
  const dispatch = useDispatch();
  // Keep the catalog's filters when updating the comparison URL.
  const { state } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { players, status: playerStatus } = useSelector(state => state.player);
  const { rankings, status: rankingStatus } = useSelector(state => state.ranking);

  const loadComparison = useCallback(() => {
    dispatch(fetchPlayers());
    dispatch(fetchRankings());
  }, [dispatch]);

  useEffect(() => {
    loadComparison();
  }, [loadComparison]);

  const byPosition = new Map();
  for (const player of players) {
    const positionPlayers = byPosition.get(player.position) ?? [];
    positionPlayers.push(player);
    byPosition.set(player.position, positionPlayers);
  }

  const positions = [...byPosition.keys()].filter(position => byPosition.get(position).length >= 2);
  const requestedPosition = searchParams.get('position');
  const position = positions.includes(requestedPosition) ? requestedPosition : '';
  const candidates = [...(byPosition.get(position) ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const first = candidates.find(player => String(player.id) === searchParams.get('first'));
  const second = candidates.find(player => player.id !== first?.id && String(player.id) === searchParams.get('second'));
  const selectedPlayers = first && second ? [first, second] : null;
  const [firstSummary, secondSummary] = selectedPlayers
    ? summarizePlayerRankings(selectedPlayers, rankings)
    : [];
  const communityRows = selectedPlayers ? [
    {
      label: 'Community average rank',
      firstValue: firstSummary.average_rank,
      secondValue: secondSummary.average_rank,
      direction: 'lower',
      format: formatAverage,
    },
    { label: 'Votes', firstValue: firstSummary.vote_count, secondValue: secondSummary.vote_count },
  ].map(formatComparisonRow) : [];
  const stats = selectedPlayers ? getComparisonStats(first, second).map(formatComparisonRow) : [];
  const groups = [
    { label: 'Community rankings', rows: communityRows },
    ...statCategories.map(([category, label]) => ({ label, rows: stats.filter(row => row.category === category) })),
  ].filter(group => group.rows.length > 0);
  const highlights = stats.filter(row => row.leader !== null)
    .map(row => ({ ...row, difference: formatStat(Math.abs(row.firstValue - row.secondValue)) }))
    .filter(row => row.difference !== '0')
    .slice(0, 3);

  const loading = [playerStatus, rankingStatus].some(status => status === 'idle' || status === 'loading');
  const failed = playerStatus === 'failed' || rankingStatus === 'failed';

  function selectPlayers(firstId, secondId) {
    const selection = { position };
    if (firstId) selection.first = firstId;
    if (secondId) selection.second = secondId;
    setSearchParams(selection, { replace: true, state });
  }

  return (
    <main className="container page-shell">
      <header className="comparison-header">
        <Link className="page-back-link" to={{ pathname: '/players', search: state?.catalogSearch ?? '' }}>
          Back to players
        </Link>
        <h1 className="page-title">Compare Players</h1>
        <p className="page-description">Compare sample stats and community rankings for two players at the same position.</p>
      </header>

      {loading ? (
        <p role="status">Loading comparison data…</p>
      ) : failed ? (
        <div className="comparison-error">
          <p role="alert">Could not load comparison data.</p>
          <button type="button" className="ffrh-button ffrh-button--secondary" onClick={loadComparison}>Try again</button>
        </div>
      ) : positions.length === 0 ? (
        <p>There are no players at the same position to compare yet.</p>
      ) : (
        <div className="comparison-controls">
          <label className="comparison-position">
            Position
            <select
              className="ffrh-field"
              value={position}
              onChange={event => setSearchParams({ position: event.target.value }, { replace: true, state })}
            >
              <option value="">Choose a position</option>
              {positions.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label>
            First player
            <select
              className="ffrh-field"
              disabled={!position}
              value={first?.id ?? ''}
              onChange={event => selectPlayers(event.target.value, second?.id)}
            >
              <option value="">Choose a player</option>
              {candidates.filter(player => player.id !== second?.id).map(player => (
                <option key={player.id} value={player.id}>{player.name}</option>
              ))}
            </select>
          </label>
          <label>
            Second player
            <select
              className="ffrh-field"
              disabled={!position}
              value={second?.id ?? ''}
              onChange={event => selectPlayers(first?.id, event.target.value)}
            >
              <option value="">Choose a player</option>
              {candidates.filter(player => player.id !== first?.id).map(player => (
                <option key={player.id} value={player.id}>{player.name}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {!loading && !failed && positions.length > 0 && !selectedPlayers && (
        <p className="comparison-empty">{position
          ? 'Select two players to see the matchup.'
          : 'Choose a position to find players to compare.'}</p>
      )}

      {!loading && !failed && selectedPlayers && (
        <>
          {highlights.length > 0 && (
            <section className="comparison-highlights" aria-labelledby="comparison-highlights-title">
              <header className="comparison-highlights-header">
                <h2 id="comparison-highlights-title">Matchup highlights</h2>
                <span>Sample stats</span>
              </header>
              <ul className="comparison-highlights-list">
                {highlights.map(({ label, leader, direction, difference }) => (
                  <li key={label} className="comparison-highlight">
                    <div>
                      <span className="comparison-highlight-metric">{label}</span>
                      <strong>{selectedPlayers[leader].name}</strong>
                    </div>
                    <span className="comparison-highlight-difference">
                      {difference} {direction === 'lower' ? 'fewer' : 'more'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="comparison-breakdown-title">
            <header className="comparison-breakdown-header">
              <h2 id="comparison-breakdown-title">Full comparison</h2>
              <p>{stats.length > 0
                ? 'Highlighted values lead each row.'
                : 'Sample stats are unavailable for these players.'}</p>
            </header>
            <div className="comparison-results">
              <table aria-label="Player comparison">
                <colgroup>
                  <col className="comparison-metric-column" />
                  <col span={2} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    {selectedPlayers.map(player => {
                      const team = typeof player.team === 'string' ? player.team.trim() : '';
                      const teamCode = teamAbbreviations.get(team) ?? team;
                      const accent = Object.hasOwn(teamColors, team) ? teamColors[team] : undefined;
                      return (
                        <th
                          key={player.id}
                          scope="col"
                          className="comparison-player-column"
                          aria-label={team ? `${player.name}, ${team}` : undefined}
                          style={{ '--comparison-team-accent': accent }}
                        >
                          <Link className="comparison-player-link" to={`/players/${player.id}`} state={state}>
                            <span className="comparison-headshot" aria-hidden="true">
                              <img
                                src={getPlayerHeadshot(player.name)}
                                alt=""
                                decoding="async"
                                onError={event => { event.currentTarget.hidden = true; }}
                              />
                              <span>{player.position}</span>
                            </span>
                            <span className="comparison-player-name">{player.name}</span>
                          </Link>
                          <span className="comparison-team-code" title={team || undefined}>{teamCode || '—'}</span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                {groups.map(({ label, rows }) => (
                  <tbody key={label}>
                    <tr className="comparison-category">
                      <th scope="rowgroup" colSpan={3}>{label}</th>
                    </tr>
                    {rows.map(({ label, values, direction, leader }) => (
                      <tr key={label}>
                        <th scope="row">
                          {label}
                          {direction === 'lower' && <span className="comparison-direction">Lower is better</span>}
                        </th>
                        {values.map((value, index) => (
                          <td key={selectedPlayers[index].id}>
                            <span className={leader === index ? 'comparison-value comparison-value--leader' : 'comparison-value'}>
                              {value}
                              {leader === index && <span className="comparison-sr-only"> leads</span>}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}

export default PlayerComparison;

// src/components/home/WelcomeSection.jsx
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { teamAbbreviations, teamColors } from '../../constants/teamColors';
import { getComparisonStats } from '../../utils/playerComparison';
import { getPlayerHeadshot } from '../../utils/playerImages';
import '../../style/WelcomeSection.css';

const previewStats = new Map([
  ['Passing yards', 'Passing yards'],
  ['Passing touchdowns', 'Passing TDs'],
]);
const statFormatter = new Intl.NumberFormat('en-US');
const formatStat = value => value === null ? '—' : statFormatter.format(value);

const WelcomeSection = () => {
  const signedIn = useSelector((state) => state.auth.isAuthenticated);
  // Reuse the catalog loaded for the Home page's rankings.
  const { players, status } = useSelector((state) => state.player);
  const mahomes = players.find(player => player.position === 'QB' && player.name === 'Patrick Mahomes');
  const allen = players.find(player => player.position === 'QB' && player.name === 'Josh Allen');
  const matchup = mahomes && allen ? [mahomes, allen] : null;
  const comparisonSearch = matchup && new URLSearchParams({
    position: 'QB',
    first: String(mahomes.id),
    second: String(allen.id),
  });
  const stats = matchup
    ? getComparisonStats(mahomes, allen).filter(stat => previewStats.has(stat.label))
    : [];
  const loading = !matchup && (status === 'idle' || status === 'loading');

  return (
    <section className="welcome-section" aria-labelledby="home-title">
      <div className="welcome-copy">
        <h1 className="home-title" id="home-title">Fantasy Football Research Hub</h1>
        <p className="home-subtitle">
          Compare NFL players, build your rankings, and put together your lineup.
        </p>
        <div className="welcome-actions">
          <Link className="ffrh-button" to="/players">
            Browse Players <span aria-hidden="true">→</span>
          </Link>
        </div>
        {!signedIn && (
          <p className="home-guest-note">
            <Link to="/login">Log in</Link> to save rankings and manage your team.
          </p>
        )}
      </div>

      <section className="welcome-matchup" aria-labelledby="welcome-matchup-title">
        <header className="welcome-matchup-header">
          <h2 id="welcome-matchup-title">{matchup ? 'Featured QB matchup' : 'Player comparison'}</h2>
          <span>Sample stats</span>
        </header>
        {matchup ? (
          <>
            <div className="welcome-matchup-players">
              {matchup.map(player => (
                <div
                  className="welcome-matchup-player"
                  key={player.id}
                  style={{ '--matchup-accent': teamColors[player.team] ?? 'var(--color-secondary)' }}
                >
                  <img
                    src={getPlayerHeadshot(player.name)}
                    alt=""
                    width={56}
                    height={52}
                    onError={event => { event.currentTarget.hidden = true; }}
                  />
                  <div>
                    <strong>{player.name}</strong>
                    <span title={player.team}>{teamAbbreviations.get(player.team) ?? player.team} · {player.position}</span>
                  </div>
                </div>
              ))}
            </div>
            {stats.length > 0 && (
              <table className="welcome-matchup-stats" aria-label="Sample quarterback stats">
                <thead className="welcome-matchup-stat-headings">
                  <tr>
                    <th scope="col">{mahomes.name}</th>
                    <th scope="col">Metric</th>
                    <th scope="col">{allen.name}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map(({ label, firstValue, secondValue }) => (
                    <tr key={label}>
                      <td>{formatStat(firstValue)}</td>
                      <th scope="row">{previewStats.get(label)}</th>
                      <td>{formatStat(secondValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        ) : (
          <p className="welcome-matchup-note" role={loading ? 'status' : undefined}>
            {loading ? 'Loading matchup…' : 'Choose two players at the same position.'}
          </p>
        )}
        {!loading && (
          <Link
            className="ffrh-button welcome-matchup-link"
            to={comparisonSearch ? `/players/compare?${comparisonSearch}` : '/players/compare'}
          >
            {matchup ? 'Compare Mahomes vs. Allen' : 'Compare Players'} <span aria-hidden="true">→</span>
          </Link>
        )}
      </section>
    </section>
  );
};

export default WelcomeSection;

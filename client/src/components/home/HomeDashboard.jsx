import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchRoster } from '../../redux/slices/teamSlice';
import FeaturedMatchup from './FeaturedMatchup';
import RankingSidebar from './RankingSidebar';

function HomeDashboard() {
  const dispatch = useDispatch();
  const user = useSelector(state => state.auth.currentUser);
  const userId = user?.id;
  const { roster, rosterUserId, status } = useSelector(state => state.team);

  const loadRoster = useCallback(() => {
    if (userId) dispatch(fetchRoster(userId));
  }, [dispatch, userId]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  if (!userId) return null;

  // The shared roster can belong to the last profile visited.
  const rosterReady = rosterUserId === userId && status === 'succeeded';
  const rosterFailed = rosterUserId === userId && status === 'failed';
  const starterCount = rosterReady ? roster.filter(entry => entry.is_starter).length : 0;
  const profilePath = `/profile/${userId}`;

  return (
    <>
      <header className="dashboard-header">
        <div className="dashboard-account">
          <h1 className="page-title">Welcome back, {user.username}</h1>
          <p>{user.email}</p>
        </div>
        <nav className="dashboard-shortcuts" aria-label="Dashboard shortcuts">
          <Link className="ffrh-button" to={profilePath}>My Team</Link>
          <Link className="ffrh-button ffrh-button--secondary" to={`${profilePath}?tab=rankings`}>My Rankings</Link>
          <Link className="ffrh-button ffrh-button--secondary" to="/players/compare">Compare</Link>
        </nav>
      </header>

      <div className="dashboard-matchup">
        <FeaturedMatchup />
      </div>

      <div className="dashboard-summaries">
        <section className="dashboard-roster" aria-labelledby="dashboard-roster-title">
          <div className="dashboard-roster-header">
            <h2 id="dashboard-roster-title">My Team</h2>
            <Link className="page-back-link" to="/players">Browse players</Link>
          </div>

          {rosterReady ? (
            <>
              <dl className="dashboard-roster-counts">
                <div>
                  <dt>Players</dt>
                  <dd>{roster.length}</dd>
                </div>
                <div>
                  <dt>Starters</dt>
                  <dd>{starterCount}</dd>
                </div>
                <div>
                  <dt>Bench</dt>
                  <dd>{roster.length - starterCount}</dd>
                </div>
              </dl>
              {roster.length > 0 ? (
                <ul className="ranking-list" aria-label="Roster preview" role="list">
                  {roster.slice(0, 3).map(({ id, player, is_starter }) => (
                    <li key={id} className="ranking-item">
                      <div>
                        <Link className="ranking-player-link" to={`/players/${player.id}`}>{player.name}</Link>
                        <p className="ranking-meta">{player.position} · {player.team}</p>
                      </div>
                      <span className="ranking-meta ranking-score">{is_starter ? 'Starter' : 'Bench'}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dashboard-roster-state">Add players from the catalog to start your roster.</p>
              )}
            </>
          ) : rosterFailed ? (
            <div className="dashboard-roster-state">
              <p role="alert">Could not load your roster.</p>
              <button type="button" className="ffrh-button ffrh-button--secondary" onClick={loadRoster}>Try again</button>
            </div>
          ) : (
            <p className="dashboard-roster-state" role="status">Loading your roster…</p>
          )}
        </section>

        <RankingSidebar />
      </div>
    </>
  );
}

export default HomeDashboard;

// src/pages/PlayerList.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import { fetchPlayers } from '../redux/slices/playerSlice';
import { fetchRankings } from '../redux/slices/rankingSlice';
import { fetchRoster, addToRoster } from '../redux/slices/teamSlice';
import TeamDropdown from '../components/player/TeamDropdown';
import SortControls from '../components/player/SortControls';
import { compareCommunityRank, summarizePlayerRankings } from '../utils/rankingUtils';
import '../style/PlayerListStyle.css';

const catalogSortOptions = ['team', 'position', 'ranking'];

const getPlayerHeadshot = (playerName) => {
  const formattedName = playerName.toLowerCase().replace(/ /g, "_");
  return `/images/players/${formattedName}.png`;
};

function withFilters(searchParams, changes) {
  const next = new URLSearchParams(searchParams);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

function PlayerList() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filterParams, setFilterParams] = useState(searchParams);
  const latestFilters = useRef(searchParams);

  const players = useSelector((state) => state.player.players);
  const rankings = useSelector((state) => state.ranking.rankings);
  const team = useSelector((state) => state.team);
  const status = useSelector((state) => state.player.status);
  const currentUser = useSelector((state) => state.auth.currentUser);
  const [rosterError, setRosterError] = useState('');
  const roster = team.rosterUserId === currentUser?.id ? team.roster : [];
  const rosterBusy = team.rosterUserId !== currentUser?.id || team.status === 'loading' || Boolean(team.pendingChange);

  const teams = [...new Set(players.map(player => player.team))].sort();
  const positions = [...new Set(players.map(player => player.position))];
  const searchQuery = filterParams.get('q') ?? '';
  const requestedSort = filterParams.get('sort');
  const requestedTeam = filterParams.get('team');
  const requestedPosition = filterParams.get('position');
  const sortType = catalogSortOptions.includes(requestedSort) ? requestedSort : '';
  const filterTeam = teams.includes(requestedTeam) ? requestedTeam : '';
  const filterPosition = positions.includes(requestedPosition) ? requestedPosition : '';
  const catalogSearch = filterParams.size ? `?${filterParams}` : '';
  const compareSearch = filterPosition ? `?${new URLSearchParams({ position: filterPosition })}` : '';

  useEffect(() => {
    // Back and forward restore the URL's filters. Our own replaces can finish after a newer edit.
    if (navigationType !== 'REPLACE') {
      latestFilters.current = searchParams;
      setFilterParams(searchParams);
    }
  }, [navigationType, searchParams]);

  // initial fetch of players and rankings
  useEffect(() => {
    if (status === 'idle') {
      dispatch(fetchPlayers());
      dispatch(fetchRankings());
    }
  }, [status, dispatch]);

  // fetch roster when user logs in
  useEffect(() => {
    if (currentUser) {
      dispatch(fetchRoster(currentUser.id));
    }
  }, [currentUser, dispatch]);

  const sortedPlayers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = summarizePlayerRankings(players, rankings).filter(player => (
      (!filterTeam || player.team === filterTeam)
      && (!filterPosition || player.position === filterPosition)
      && (!query || player.name.toLowerCase().includes(query))
    ));

    if (sortType === 'team') {
      return filtered.sort((a, b) => a.team.localeCompare(b.team));
    } else if (sortType === 'position') {
      return filtered.sort((a, b) => a.position.localeCompare(b.position));
    } else if (sortType === 'ranking') {
      return filtered.sort(compareCommunityRank);
    }

    return filtered;
  }, [players, rankings, sortType, filterTeam, filterPosition, searchQuery]);

  const updateFilters = (changes) => {
    // Merge edits immediately while the router updates the single catalog history entry.
    const next = withFilters(latestFilters.current, changes);
    latestFilters.current = next;
    setFilterParams(next);
    setSearchParams(next, { replace: true });
  };

  const handleFilterPosition = (position) => {
    const currentSort = latestFilters.current.get('sort');
    updateFilters({
      position: latestFilters.current.get('position') === position ? '' : position,
      sort: catalogSortOptions.includes(currentSort) ? currentSort : 'ranking',
    });
  };

  const handleAddToTeam = async (playerId) => {
    if (!currentUser) {
      navigate('/login');
      return;
    }
    if (rosterBusy || roster.some(entry => entry.player.id === playerId)) return;

    const usedSlots = new Set(roster.map(entry => entry.slot));
    let slot = roster.length + 1;
    while (usedSlots.has(String(slot))) slot += 1;

    setRosterError('');
    try {
      await dispatch(addToRoster({
        userId: currentUser.id,
        playerId,
        slot,
        isStarter: false,
      })).unwrap();
    } catch {
      setRosterError('Could not add the player to your team. Please try again.');
    }
  };

  if (status === 'idle' || status === 'loading') return <div className="loading-message">Loading...</div>;
  if (status === 'failed') return <div className="error-message">Error loading players.</div>;

  return (
    <main className="player-list-page container">
      <header className="player-list-header">
        <h1 className="player-list-title">Player Catalog</h1>
        <p className="player-list-data-note">
          <strong>Portfolio demo.</strong> Player profiles and stats use sample data.
        </p>
        <Link className="ffrh-button player-list-compare" to={`/players/compare${compareSearch}`} state={{ catalogSearch }}>
          Compare Players
        </Link>
      </header>

      <section className="player-list-filters" aria-label="Player filters">
        <div className="player-list-controls">
          <label className="player-list-field player-list-search">
            Search by player name
            <input
              className="ffrh-field"
              type="search"
              value={searchQuery}
              onChange={(event) => updateFilters({ q: event.target.value })}
            />
          </label>
          <TeamDropdown
            teams={teams}
            selectedTeam={filterTeam}
            onChange={(event) => updateFilters({ team: event.target.value })}
          />
          <SortControls
            sortType={sortType}
            onSortChange={(event) => updateFilters({ sort: event.target.value })}
          />
        </div>

        <div className="position-filter-container" role="group" aria-label="Filter by position">
          {positions.map(position => (
            <button
              type="button"
              key={position}
              className="ffrh-button ffrh-button--secondary position-filter-button"
              aria-pressed={position === filterPosition}
              onClick={() => handleFilterPosition(position)}
            >
              {position}
            </button>
          ))}
        </div>

        <div className="player-list-results">
          <p role="status">{sortedPlayers.length} of {players.length} players</p>
          <button
            type="button"
            className="ffrh-button ffrh-button--secondary"
            disabled={!['q', 'team', 'position', 'sort'].some(key => filterParams.has(key))}
            onClick={() => updateFilters({ q: '', team: '', position: '', sort: '' })}
          >
            Clear Filters
          </button>
        </div>
      </section>
      {rosterError && <p className="player-list-roster-error" role="alert">{rosterError}</p>}

      {sortedPlayers.length === 0 ? (
        <p className="player-list-empty">
          {players.length ? 'No players match your filters.' : 'No players available.'}
        </p>
      ) : (
        <div className="player-table-container">
          <table className="player-table" role="table" aria-label="Players">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">Player</th>
                <th scope="col" role="columnheader">Position and team</th>
                <th scope="col" role="columnheader">Avg rank</th>
                <th scope="col" role="columnheader">Roster</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {sortedPlayers.map(player => {
                const added = Boolean(currentUser && roster.some(entry => entry.player.id === player.id));
                return (
                  <tr key={player.id} role="row">
                    <th scope="row" role="rowheader" className="player-table-identity">
                      <div className="player-table-player">
                        <img src={getPlayerHeadshot(player.name)} alt="" className="player-table-avatar" />
                        <Link to={`/players/${player.id}`} state={{ catalogSearch }} className="player-link">
                          {player.name}
                        </Link>
                      </div>
                    </th>
                    <td role="cell" className="player-table-team">
                      <span className="player-table-position">{player.position}</span>
                      {' · '}{player.team}
                    </td>
                    <td role="cell" className="player-table-rank">
                      <span className="player-table-rank-label" aria-hidden="true">Avg rank</span>
                      {player.average_rank === null ? 'N/A' : Number(player.average_rank).toFixed(2)}
                    </td>
                    <td role="cell" className="player-table-action">
                      <button
                        type="button"
                        className="ffrh-button ffrh-button--secondary"
                        onClick={() => handleAddToTeam(player.id)}
                        disabled={added || Boolean(currentUser && rosterBusy)}
                      >
                        {added ? 'Added' : 'Add to Team'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default PlayerList;

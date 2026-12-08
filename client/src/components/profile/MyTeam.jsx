// src/components/profile/MyTeam.jsx
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { teamAbbreviations } from '../../constants/teamColors';
import { fetchRoster, moveRosterEntry, removeFromRoster } from '../../redux/slices/teamSlice';
import { getPlayerHeadshot } from '../../utils/playerImages';
import '../../style/MyTeam.css';

const starterSlotOrder = new Map([
  ['QB', 0],
  ['RB', 1],
  ['WR', 2],
  ['TE', 3],
  ['FLEX', 4],
  ['DEF', 5],
  ['D/ST', 5],
  ['DST', 5],
  ['K', 6],
]);

function compareSlots(first, second) {
  if (first.slot === second.slot) return 0;
  return first.slot < second.slot ? -1 : 1;
}

function rosterSlotLabel(slot, isStarter, position) {
  if (!/^\d+$/.test(slot)) return slot;
  return isStarter ? position || slot : 'BN';
}

function lineupOrder(entry) {
  const label = rosterSlotLabel(entry.slot, true, entry.player.position);
  return starterSlotOrder.get(label.toUpperCase()) ?? starterSlotOrder.size;
}

function MyTeam({ userId }) {
  const dispatch = useDispatch();

  const { roster, rosterUserId, status, error, pendingChange } = useSelector(state => state.team);
  const ownsRoster = useSelector(state => state.auth.currentUser?.id === userId);
  const [changeMessage, setChangeMessage] = useState('');
  const [changeError, setChangeError] = useState('');
  const statusRef = useRef(null);

  // Fetch roster on mount or when userId changes
  useEffect(() => {
    if (userId) {
      dispatch(fetchRoster(userId));
    }
  }, [dispatch, userId]);

  const saveRosterChange = async (button, { request, successMessage, errorMessage }) => {
    if (!ownsRoster || pendingChange) return;

    setChangeMessage('');
    setChangeError('');
    const wasFocused = document.activeElement === button;
    try {
      await dispatch(request).unwrap();
      setChangeMessage(successMessage);
      if (wasFocused && [button, document.body].includes(document.activeElement)) {
        statusRef.current?.focus();
      }
    } catch {
      setChangeError(errorMessage);
    }
  };

  if (rosterUserId !== userId || status === 'loading') {
    return <p className="myteam-message" role="status">Loading your team...</p>;
  }

  if (status === 'failed') {
    // Handle error object safely
    const msg =
      typeof error === 'string'
        ? error
        : error?.message || JSON.stringify(error);
    return <p className="myteam-message myteam-error" role="alert">Error: {msg}</p>;
  }

  const entriesBySlot = [...roster].sort(compareSlots);
  const groups = [
    {
      name: 'Starters',
      headingId: 'myteam-starters',
      entries: entriesBySlot.filter(entry => entry.is_starter)
        .sort((first, second) => lineupOrder(first) - lineupOrder(second)),
      emptyMessage: 'No starters selected',
    },
    {
      name: 'Bench',
      headingId: 'myteam-bench',
      entries: entriesBySlot.filter(entry => !entry.is_starter),
      emptyMessage: 'No bench players',
    },
  ];

  return (
    <div className="myteam-container">
      {ownsRoster && (
        <p className="myteam-change-status myteam-message" role="status" ref={statusRef} tabIndex={-1}>
          {changeMessage}
        </p>
      )}
      {ownsRoster && changeError && (
        <p className="myteam-message myteam-error" role="alert">{changeError}</p>
      )}
      {groups.map(({ name, headingId, entries, emptyMessage }) => (
        <section key={headingId} className="myteam-group">
          <h4 id={headingId} className="myteam-section-title">
            {name} <span>({entries.length})</span>
          </h4>
          {entries.length ? (
            <table className="myteam-table" aria-labelledby={headingId}>
              <thead>
                <tr>
                  <th scope="col" className="myteam-slot">Slot</th>
                  <th scope="col">Player</th>
                  {ownsRoster && <th scope="col" className="myteam-actions">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {entries.map(({ id, slot, is_starter: isStarter, player }) => {
                  const pendingAction = pendingChange?.entryId === id ? pendingChange.type : null;
                  const moveLabel = isStarter ? 'Bench' : 'Start';
                  const moveDestination = isStarter ? 'Bench' : 'Starters';
                  const teamCode = teamAbbreviations.get(player.team) ?? player.team;
                  const averageRank = Number.isFinite(player.average_rank) ? player.average_rank.toFixed(2) : '—';
                  return (
                    <tr key={id}>
                      <td className="myteam-slot">
                        <span className="myteam-slot-label" title={`Roster slot ${slot}`}>
                          {rosterSlotLabel(slot, isStarter, player.position)}
                        </span>
                      </td>
                      <th scope="row">
                        <div className="myteam-player">
                          <span className="myteam-player-photo" aria-hidden="true">
                            {player.position}
                            <img
                              key={player.name}
                              src={getPlayerHeadshot(player.name)}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              onError={event => { event.currentTarget.hidden = true; }}
                            />
                          </span>
                          <div className="myteam-player-details">
                            <Link className="myteam-player-name" to={`/players/${player.id}`}>
                              {player.name}
                            </Link>
                            <span className="myteam-player-meta">
                              <span title={player.team}>{teamCode} · {player.position}</span>
                              <span className="myteam-average-rank" title="Community average rank">Avg {averageRank}</span>
                            </span>
                          </div>
                        </div>
                      </th>
                      {ownsRoster && (
                        <td className="myteam-actions">
                          <div className="myteam-action-buttons">
                            <button
                              type="button"
                              className="ffrh-button myteam-move"
                              aria-label={`${moveLabel} ${player.name}`}
                              aria-disabled={Boolean(pendingChange)}
                              aria-busy={pendingAction === 'move'}
                              onClick={event => saveRosterChange(event.currentTarget, {
                                request: moveRosterEntry({ userId, entryId: id, isStarter: !isStarter }),
                                successMessage: `${player.name} moved to ${moveDestination}.`,
                                errorMessage: `Could not move ${player.name}. Please try again.`,
                              })}
                            >
                              {pendingAction === 'move' ? 'Moving' : moveLabel}
                            </button>
                            <button
                              type="button"
                              className="ffrh-button myteam-remove"
                              aria-label={`Remove ${player.name}`}
                              title={`Remove ${player.name}`}
                              aria-disabled={Boolean(pendingChange)}
                              aria-busy={pendingAction === 'remove'}
                              onClick={event => saveRosterChange(event.currentTarget, {
                                request: removeFromRoster({ userId, entryId: id }),
                                successMessage: `${player.name} removed from your team.`,
                                errorMessage: `Could not remove ${player.name}. Please try again.`,
                              })}
                            >
                              <span className="myteam-remove-symbol" aria-hidden="true">
                                {pendingAction === 'remove' ? '…' : '×'}
                              </span>
                              <span className="myteam-remove-label">
                                {pendingAction === 'remove' ? 'Removing' : 'Remove'}
                              </span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="myteam-empty">{emptyMessage}</p>
          )}
        </section>
      ))}
    </div>
  );
}

export default MyTeam;

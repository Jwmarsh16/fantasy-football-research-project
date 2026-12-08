// src/components/profile/MyTeam.jsx
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRoster, moveRosterEntry, removeFromRoster } from '../../redux/slices/teamSlice';
import '../../style/MyTeam.css';

// Match the API's slot order when an entry changes sections.
function compareSlots(first, second) {
  if (first.slot === second.slot) return 0;
  return first.slot < second.slot ? -1 : 1;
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
      entries: entriesBySlot.filter(entry => entry.is_starter),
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
        <section key={headingId}>
          <h4 id={headingId} className="myteam-section-title">{name} ({entries.length})</h4>
          {entries.length ? (
            <table className={ownsRoster ? 'myteam-table myteam-table--editable' : 'myteam-table'} aria-labelledby={headingId}>
              <thead>
                <tr>
                  <th scope="col">Slot</th>
                  <th scope="col">Player</th>
                  <th scope="col" className="myteam-rank">Avg rank</th>
                  {ownsRoster && <th scope="col" className="myteam-actions">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {entries.map(({ id, slot, is_starter: isStarter, player }) => {
                  const pendingAction = pendingChange?.entryId === id ? pendingChange.type : null;
                  const moveLabel = isStarter ? 'Bench' : 'Start';
                  const moveDestination = isStarter ? 'Bench' : 'Starters';
                  return (
                    <tr key={id}>
                      <td>{slot}</td>
                      <th scope="row">
                        <span className="myteam-player-name">{player.name}</span>
                        <span className="myteam-player-meta">{player.position} · {player.team}</span>
                      </th>
                      <td className="myteam-rank">
                        {Number.isFinite(player.average_rank) ? player.average_rank.toFixed(2) : '—'}
                      </td>
                      {ownsRoster && (
                        <td className="myteam-actions">
                          <div className="myteam-action-buttons">
                            <button
                              type="button"
                              className="ffrh-button ffrh-button--secondary"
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
                              className="ffrh-button ffrh-button--secondary"
                              aria-label={`Remove ${player.name}`}
                              aria-disabled={Boolean(pendingChange)}
                              aria-busy={pendingAction === 'remove'}
                              onClick={event => saveRosterChange(event.currentTarget, {
                                request: removeFromRoster({ userId, entryId: id }),
                                successMessage: `${player.name} removed from your team.`,
                                errorMessage: `Could not remove ${player.name}. Please try again.`,
                              })}
                            >
                              {pendingAction === 'remove' ? 'Removing' : 'Remove'}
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
            <p className="myteam-message">{emptyMessage}</p>
          )}
        </section>
      ))}
    </div>
  );
}

export default MyTeam;

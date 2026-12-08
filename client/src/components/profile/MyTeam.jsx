// src/components/profile/MyTeam.jsx
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchRoster, removeFromRoster } from '../../redux/slices/teamSlice';
import '../../style/MyTeam.css';

function MyTeam({ userId }) {
  const dispatch = useDispatch();

  const { roster, rosterUserId, status, error, pendingChange } = useSelector(state => state.team);
  const ownsRoster = useSelector(state => state.auth.currentUser?.id === userId);
  const [removalMessage, setRemovalMessage] = useState('');
  const [removalError, setRemovalError] = useState('');
  const statusRef = useRef(null);
  const removingEntryId = pendingChange?.type === 'remove' ? pendingChange.entryId : null;

  // Fetch roster on mount or when userId changes
  useEffect(() => {
    if (userId) {
      dispatch(fetchRoster(userId));
    }
  }, [dispatch, userId]);

  const handleRemove = async (entryId, playerName, button) => {
    if (!ownsRoster || pendingChange) return;

    setRemovalMessage('');
    setRemovalError('');
    const wasFocused = document.activeElement === button;
    try {
      await dispatch(removeFromRoster({ userId, entryId })).unwrap();
      setRemovalMessage(`${playerName} removed from your team.`);
      if (wasFocused && [button, document.body].includes(document.activeElement)) {
        statusRef.current?.focus();
      }
    } catch {
      setRemovalError(`Could not remove ${playerName}. Please try again.`);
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

  const groups = [
    {
      name: 'Starters',
      headingId: 'myteam-starters',
      entries: roster.filter(entry => entry.is_starter),
      emptyMessage: 'No starters selected',
    },
    {
      name: 'Bench',
      headingId: 'myteam-bench',
      entries: roster.filter(entry => !entry.is_starter),
      emptyMessage: 'No bench players',
    },
  ];

  return (
    <div className="myteam-container">
      {ownsRoster && (
        <p className="myteam-removal-status myteam-message" role="status" ref={statusRef} tabIndex={-1}>
          {removalMessage}
        </p>
      )}
      {ownsRoster && removalError && (
        <p className="myteam-message myteam-error" role="alert">{removalError}</p>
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
                {entries.map(({ id, slot, player }) => (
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
                        <button
                          type="button"
                          className="ffrh-button ffrh-button--secondary myteam-remove"
                          aria-label={`Remove ${player.name}`}
                          aria-disabled={Boolean(pendingChange)}
                          aria-busy={removingEntryId === id}
                          onClick={event => handleRemove(id, player.name, event.currentTarget)}
                        >
                          {removingEntryId === id ? 'Removing' : 'Remove'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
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

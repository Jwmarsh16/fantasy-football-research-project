// src/redux/slices/teamSlice.js
import { createSlice, createAsyncThunk, isAnyOf } from '@reduxjs/toolkit';
import axios from 'axios';
import Cookies from 'js-cookie';

// Async thunk to fetch the roster for a given user
export const fetchRoster = createAsyncThunk(
  'team/fetchRoster',
  async (userId, { rejectWithValue }) => {
    try {
      const res = await axios.get(`/api/users/${userId}/roster`);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data || 'Failed to fetch roster');
    }
  }
);

const rosterWriteOptions = {
  condition: ({ userId }, { getState }) => {
    const { auth, team } = getState();
    return auth.currentUser?.id === userId
      && team.rosterUserId === userId
      && team.status !== 'loading'
      && !team.pendingChange;
  },
};

function rosterWriteConfig() {
  return {
    withCredentials: true,
    headers: { 'X-CSRF-TOKEN': Cookies.get('csrf_access_token') },
  };
}

function refreshRosterIfFetching(userId, { dispatch, getState }) {
  const { rosterUserId, fetchRequestId } = getState().team;
  // A read that started before the write finished may return an older roster.
  if (rosterUserId === userId && fetchRequestId) {
    dispatch(fetchRoster(userId));
  }
}

// Async thunk to add a player to the roster
export const addToRoster = createAsyncThunk(
  'team/addToRoster',
  async ({ userId, playerId, slot, isStarter }, thunk) => {
    try {
      const res = await axios.post(`/api/users/${userId}/roster`, {
        player_id: playerId,      // send player ID
        slot,                     // send roster slot
        is_starter: isStarter     // send starter flag
      }, rosterWriteConfig());
      refreshRosterIfFetching(userId, thunk);
      return res.data;
    } catch (err) {
      return thunk.rejectWithValue(err.response?.data || 'Failed to add to roster');
    }
  },
  rosterWriteOptions
);

export const moveRosterEntry = createAsyncThunk(
  'team/moveRosterEntry',
  async ({ userId, entryId, isStarter }, thunk) => {
    try {
      const res = await axios.put(
        `/api/roster/${entryId}`,
        { is_starter: isStarter },
        rosterWriteConfig()
      );
      refreshRosterIfFetching(userId, thunk);
      return res.data;
    } catch (err) {
      // Refresh the displayed roster if another tab removed this entry.
      if (err.response?.status === 404 && thunk.getState().team.rosterUserId === userId) {
        thunk.dispatch(fetchRoster(userId));
      }
      return thunk.rejectWithValue(err.response?.data || 'Failed to move roster entry');
    }
  },
  rosterWriteOptions
);

export const removeFromRoster = createAsyncThunk(
  'team/removeFromRoster',
  async ({ userId, entryId }, thunk) => {
    try {
      await axios.delete(`/api/roster/${entryId}`, rosterWriteConfig());
    } catch (err) {
      // Another tab may have removed the entry already.
      if (err.response?.status !== 404) {
        return thunk.rejectWithValue(err.response?.data || 'Failed to remove from roster');
      }
    }
    refreshRosterIfFetching(userId, thunk);
    return entryId;
  },
  rosterWriteOptions
);

const teamSlice = createSlice({
  name: 'team',
  initialState: {
    roster: [],
    rosterUserId: null,
    fetchRequestId: null,
    status: 'idle',
    error: null,
    pendingChange: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchRoster.pending, (state, action) => {
        if (state.rosterUserId !== action.meta.arg) state.roster = [];
        state.rosterUserId = action.meta.arg;
        state.fetchRequestId = action.meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchRoster.fulfilled, (state, action) => {
        if (state.fetchRequestId !== action.meta.requestId) return;
        state.fetchRequestId = null;
        state.status = 'succeeded';
        state.roster = action.payload;
      })
      .addCase(fetchRoster.rejected, (state, action) => {
        if (state.fetchRequestId !== action.meta.requestId) return;
        state.fetchRequestId = null;
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(addToRoster.pending, (state) => {
        state.pendingChange = { type: 'add' };
      })
      .addCase(addToRoster.fulfilled, (state, action) => {
        if (state.rosterUserId === action.meta.arg.userId) {
          state.roster.push(action.payload);
        }
      })
      .addCase(moveRosterEntry.pending, (state, action) => {
        state.pendingChange = { type: 'move', entryId: action.meta.arg.entryId };
      })
      .addCase(moveRosterEntry.fulfilled, (state, action) => {
        if (state.rosterUserId === action.meta.arg.userId) {
          state.roster = state.roster.map(entry =>
            entry.id === action.payload.id ? action.payload : entry
          );
        }
      })
      .addCase(removeFromRoster.pending, (state, action) => {
        state.pendingChange = { type: 'remove', entryId: action.meta.arg.entryId };
      })
      .addCase(removeFromRoster.fulfilled, (state, action) => {
        if (state.rosterUserId === action.meta.arg.userId) {
          state.roster = state.roster.filter(entry => entry.id !== action.payload);
        }
      })
      .addMatcher(isAnyOf(addToRoster.settled, moveRosterEntry.settled, removeFromRoster.settled), (state) => {
        state.pendingChange = null;
      });
  }
});

export default teamSlice.reducer;

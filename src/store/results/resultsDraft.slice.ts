import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { SessionType } from "@/types/results.types";
import type { ResultsFormValues } from "@/features/leagues/forms/Results/Results.util";

export type ResultsDraft = {
  seasonId: string;
  sessionId: string;
  sessionType: SessionType;
  values: ResultsFormValues;
};

type ResultsDraftState = {
  bySession: Record<string, ResultsDraft>;
};

type SetResultsDraftPayload = {
  key: string;
  draft: ResultsDraft;
};

export const getResultsDraftKey = (
  seasonId: string,
  sessionId: string,
  sessionType: SessionType,
) => `${seasonId}:${sessionId}:${sessionType}`;

const initialState: ResultsDraftState = {
  bySession: {},
};

const resultsDraftSlice = createSlice({
  name: "resultsDraft",
  initialState,
  reducers: {
    setResultsDraft: (state, action: PayloadAction<SetResultsDraftPayload>) => {
      state.bySession[action.payload.key] = action.payload.draft;
    },
    clearResultsDraft: (state, action: PayloadAction<string>) => {
      delete state.bySession[action.payload];
    },
    clearResultsDraftsForSeason: (state, action: PayloadAction<string>) => {
      for (const [key, draft] of Object.entries(state.bySession)) {
        if (draft.seasonId === action.payload) {
          delete state.bySession[key];
        }
      }
    },
  },
});

export const {
  setResultsDraft,
  clearResultsDraft,
  clearResultsDraftsForSeason,
} = resultsDraftSlice.actions;

export default resultsDraftSlice.reducer;
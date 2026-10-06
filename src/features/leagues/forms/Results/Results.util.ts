import type { CreateResultsPayload, ResultsTable, SessionType } from "@/types/results.types";

export type ResultFormRow = {
  resultId?: string;
  driverId: string;
  time: string;
  points: string;
};

export type ResultsFormValues = {
  results: ResultFormRow[];
  fastestLap: ResultFormRow[];
};

type BuildResultUpsertsOptions = {
  rows: ResultFormRow[];
  getPosition: (index: number) => number;
  fastestLap: boolean;
  persistedById: Map<string, ResultsTable>;
  buildPayload: (
    row: ResultFormRow,
    position: number,
    fastestLap: boolean,
  ) => CreateResultsPayload | null;
};

export const hasResultChanged = (
  persistedResult: ResultsTable,
  payload: CreateResultsPayload,
) =>
  persistedResult.driver_id !== payload.driver_id ||
  persistedResult.time !== payload.time ||
  persistedResult.points !== payload.points ||
  persistedResult.position !== payload.position ||
  persistedResult.team_id !== payload.team_id ||
  persistedResult.team_name !== payload.team_name ||
  persistedResult.fastest_lap !== payload.fastest_lap ||
  persistedResult.session_id !== payload.session_id ||
  persistedResult.session_type !== payload.session_type;

export const buildResultUpserts = ({
  rows,
  getPosition,
  fastestLap,
  persistedById,
  buildPayload,
}: BuildResultUpsertsOptions): Array<CreateResultsPayload & { id?: string }> => {
  const upserts: Array<CreateResultsPayload & { id?: string }> = [];

  rows.forEach((row, index) => {
    if (!row.driverId) {
      return;
    }

    const payload = buildPayload(row, getPosition(index), fastestLap);

    if (!payload) {
      return;
    }

    if (!row.resultId) {
      upserts.push(payload);
      return;
    }

    const persistedResult = persistedById.get(row.resultId);

    if (!persistedResult) {
      upserts.push(payload);
      return;
    }

    if (hasResultChanged(persistedResult, payload)) {
      upserts.push({ ...payload, id: row.resultId });
    }
  });

  return upserts;
};

export const SESSION_TYPE_LABEL: Record<SessionType, string> = {
  qualifying: "Qualifying Session",
  race: "Race Session",
};

export const RESULT_TABLE_STYLE = {
  width: "min(100%, 640px)",
  marginInline: "auto",
} as const;
import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useGetResultBySessionId } from "@/rtkQuery/hooks/queries/useResults";
import type { AppDispatch, RootState } from "@/store";
import {
  clearResultsDraft,
  getResultsDraftKey,
  setResultsDraft,
} from "@/store/results/resultsDraft.slice";
import type { SessionType } from "@/types/results.types";
import type { ResultsFormValues } from "../Results.util";

// Hook for managing the results form, including handling session-specific data and form state updates.

type UseResultsFormParams = {
  seasonId: string;
  effectiveDivisionId: string;
  effectiveRoundId: string;
  effectiveEventId: string;
  effectiveSessionId: string;
  effectiveSessionType: SessionType | undefined;
  setSelectedRoundId: Dispatch<SetStateAction<string>>;
  setSelectedEventId: Dispatch<SetStateAction<string>>;
  setSelectedSessionType: Dispatch<SetStateAction<SessionType | "">>;
  onDirtyChange?: (isDirty: boolean) => void;
};

const useResultsForm = ({
  seasonId,
  effectiveDivisionId,
  effectiveRoundId,
  effectiveEventId,
  effectiveSessionId,
  effectiveSessionType,
  setSelectedRoundId,
  setSelectedEventId,
  setSelectedSessionType,
  onDirtyChange,
}: UseResultsFormParams) => {
  // Load the saved rows for the active session and initialize the form.
  const dispatch = useDispatch<AppDispatch>();
  const loadedSessionKey = useRef("");
  const draftKey = effectiveSessionId && effectiveSessionType
    ? getResultsDraftKey(seasonId, effectiveSessionId, effectiveSessionType)
    : "";
  const sessionDraft = useSelector((state: RootState) =>
    draftKey ? state.resultsDraft.bySession[draftKey] : undefined,
  );
  const resultsBySession = useGetResultBySessionId(effectiveSessionId);
  const formMethods = useForm<ResultsFormValues>({
    defaultValues: {
      results: [],
      fastestLap: [],
    },
  });

  const {
    control,
    getValues,
    reset,
    formState: { isDirty },
  } = formMethods;

  // Manage the two editable row groups in the form.
  const {
    fields: resultFields,
    append: appendResult,
    remove: removeResult,
  } = useFieldArray({ control, name: "results" });

  const {
    fields: fastestLapFields,
    append: appendFastestLap,
    remove: removeFastestLap,
  } = useFieldArray({ control, name: "fastestLap" });

  const watchedResults = useWatch({ control, name: "results" }) ?? [];
  const watchedFastestLap = useWatch({ control, name: "fastestLap" }) ?? [];
  const watchedValues = JSON.stringify({
    results: watchedResults,
    fastestLap: watchedFastestLap,
  });

  // Clear rows when selections change; reloadAfterSave allows the query to hydrate again.
  const resetResultForm = useCallback(() => {
    loadedSessionKey.current = "";
    reset({ results: [], fastestLap: [] }, { keepDirty: false, keepTouched: false });
  }, [reset]);

  const reloadAfterSave = useCallback(() => {
    loadedSessionKey.current = "";
    if (draftKey) {
      dispatch(clearResultsDraft(draftKey));
    }
  }, [dispatch, draftKey]);

  // Keep the parent informed so it can guard navigation when edits are pending.
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    setSelectedRoundId("");
    setSelectedEventId("");
    setSelectedSessionType("");
    resetResultForm();
  }, [effectiveDivisionId, resetResultForm, setSelectedEventId, setSelectedRoundId, setSelectedSessionType]);

  // Changing a round invalidates its selected event and session.
  useEffect(() => {
    setSelectedEventId("");
    setSelectedSessionType("");
    resetResultForm();
  }, [effectiveRoundId, resetResultForm, setSelectedEventId, setSelectedSessionType]);

  // Changing an event invalidates its selected session.
  useEffect(() => {
    setSelectedSessionType("");
    resetResultForm();
  }, [effectiveEventId, resetResultForm, setSelectedSessionType]);

  // Start with an empty form while the selected session is changing or unavailable.
  useEffect(() => {
    if (!effectiveSessionId || !effectiveSessionType) {
      loadedSessionKey.current = "";
      reset({ results: [], fastestLap: [] }, { keepDirty: false, keepTouched: false });
      return;
    }

    const sessionKey = `${effectiveSessionId}:${effectiveSessionType}`;

    if (loadedSessionKey.current !== sessionKey) {
      reset({ results: [], fastestLap: [] }, { keepDirty: false, keepTouched: false });
    }
  }, [effectiveSessionId, effectiveSessionType, reset]);

  // Hydrate each session once, separating result rows from the fastest-lap row.
  useEffect(() => {
    if (!effectiveSessionId || !effectiveSessionType || !resultsBySession.currentData) {
      return;
    }

    const sessionKey = `${effectiveSessionId}:${effectiveSessionType}`;

    if (loadedSessionKey.current === sessionKey) {
      return;
    }

    const mappedRows = resultsBySession.currentData
      .filter((result) => result.session_type === effectiveSessionType && !result.fastest_lap)
      .sort((left, right) => left.position - right.position)
      .map((result) => ({
        resultId: result.id,
        driverId: result.driver_id,
        time: result.time || "0:00.000",
        points: String(result.points ?? 0),
      }));

    const mappedFastestLap = resultsBySession.currentData
      .filter((result) => result.session_type === effectiveSessionType && result.fastest_lap)
      .slice(0, 1)
      .map((result) => ({
        resultId: result.id,
        driverId: result.driver_id,
        time: result.time || "0:00.000",
        points: String(result.points ?? 0),
      }));

    reset(
      { results: mappedRows, fastestLap: mappedFastestLap },
      { keepDirty: false, keepTouched: false },
    );

    if (sessionDraft) {
      reset(sessionDraft.values, { keepDefaultValues: true, keepTouched: false });
    }

    loadedSessionKey.current = sessionKey;
  }, [
    effectiveSessionId,
    effectiveSessionType,
    reset,
    resultsBySession.currentData,
    sessionDraft,
  ]);

  useEffect(() => {
    if (!draftKey || !effectiveSessionId || !effectiveSessionType) {
      return;
    }

    const sessionKey = `${effectiveSessionId}:${effectiveSessionType}`;

    if (loadedSessionKey.current !== sessionKey) {
      return;
    }

    if (!isDirty) {
      dispatch(clearResultsDraft(draftKey));
      return;
    }

    dispatch(setResultsDraft({
      key: draftKey,
      draft: {
        seasonId,
        sessionId: effectiveSessionId,
        sessionType: effectiveSessionType,
        values: JSON.parse(watchedValues) as ResultsFormValues,
      },
    }));
  }, [
    dispatch,
    draftKey,
    effectiveSessionId,
    effectiveSessionType,
    isDirty,
    seasonId,
    watchedValues,
  ]);

  return {
    formMethods,
    getValues,
    reset,
    isDirty,
    resultsBySession,
    resultFields,
    appendResult,
    removeResult,
    fastestLapFields,
    appendFastestLap,
    removeFastestLap,
    watchedResults,
    watchedFastestLap,
    resetResultForm,
    reloadAfterSave,
  };
};

export default useResultsForm;
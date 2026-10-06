import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useGetResultBySessionId } from "@/rtkQuery/hooks/queries/useResults";
import type { SessionType } from "@/types/results.types";
import type { ResultsFormValues } from "../Results.util";

// Hook for managing the results form, including handling session-specific data and form state updates.

type UseResultsFormParams = {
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
  const loadedSessionKey = useRef("");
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

  // Clear rows when selections change; reloadAfterSave allows the query to hydrate again.
  const resetResultForm = useCallback(() => {
    loadedSessionKey.current = "";
    reset({ results: [], fastestLap: [] }, { keepDirty: false, keepTouched: false });
  }, [reset]);

  const reloadAfterSave = useCallback(() => {
    loadedSessionKey.current = "";
  }, []);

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
    loadedSessionKey.current = sessionKey;
  }, [effectiveSessionId, effectiveSessionType, reset, resultsBySession.currentData]);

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
import { useState } from "react";
import type { UseFormGetValues, UseFormReset } from "react-hook-form";
import { useSaveSessionResults } from "@/rtkQuery/hooks/mutations/useResultMutation";
import { useModal } from "@/providers/modal/useModal";
import { useToast } from "@/providers/toast/useToast";
import type { CreateResultsPayload, ResultsTable, SessionType } from "@/types/results.types";
import { handleSupabaseError } from "@/utils/handleSupabaseErrors";
import { withMinDelay } from "@/utils/withMinDelay";
import { buildResultUpserts, type ResultFormRow, type ResultsFormValues } from "../Results.util";

// Hook for saving session results, including handling creation, updates, and deletions of results rows.

type UseSaveResultsParams = {
	hasSessionOptions: boolean;
	divisionId: string;
	roundId: string;
	eventId: string;
	eventName: string;
	sessionId: string;
	sessionType: SessionType | undefined;
	pointsVisible: boolean;
	persistedResults: ResultsTable[];
	getValues: UseFormGetValues<ResultsFormValues>;
	reset: UseFormReset<ResultsFormValues>;
	getTeamFieldsForDriver: (
		driverId: string,
	) => Pick<CreateResultsPayload, "team_id" | "team_name">;
	reloadAfterSave: () => void;
};

const useSaveResults = ({
	hasSessionOptions,
	divisionId,
	roundId,
	eventId,
	eventName,
	sessionId,
	sessionType,
	pointsVisible,
	persistedResults,
	getValues,
	reset,
	getTeamFieldsForDriver,
	reloadAfterSave,
}: UseSaveResultsParams) => {
	const { openModal } = useModal();
	const { showToast } = useToast();
	const [saveSessionResults] = useSaveSessionResults();
	const [isSaving, setIsSaving] = useState(false);

	const handleSave = async () => {
		if (!hasSessionOptions || !sessionId || !sessionType) {
			showToast({
				usage: "error",
				message: "Select a session before adding results.",
			});
			return;
		}

		if (!divisionId || !roundId || !eventId) {
			return;
		}

		const buildPayload = (
			row: ResultFormRow,
			position: number,
			fastestLap: boolean,
		): CreateResultsPayload | null => {
			if (!row.driverId) {
				return null;
			}

			return {
				division_id: divisionId,
				round_id: roundId,
				event_id: eventId,
				event_name: eventName,
				session_id: sessionId,
				session_type: sessionType,
				position,
				time: row.time || "0:00.000",
				points: pointsVisible ? Number(row.points || 0) : 0,
				driver_id: row.driverId,
				...getTeamFieldsForDriver(row.driverId),
				fastest_lap: fastestLap,
			};
		};

		const currentResults = getValues("results").filter((row) => row.driverId);
		const currentFastestLap = getValues("fastestLap").slice(0, 1).filter((row) => row.driverId);
		const persisted = persistedResults.filter((result) => result.session_type === sessionType);
		const persistedById = new Map(persisted.map((result) => [result.id, result]));
		const currentResultIds = new Set(
			[...currentResults, ...currentFastestLap]
				.map((row) => row.resultId)
				.filter((id): id is string => Boolean(id)),
		);
		const idsToDelete = persisted
			.filter((result) => !currentResultIds.has(result.id))
			.map((result) => result.id);

		const rowsToUpsert = [
			...buildResultUpserts({
				rows: currentResults,
				getPosition: (index) => index + 1,
				fastestLap: false,
				persistedById,
				buildPayload,
			}),
			...buildResultUpserts({
				rows: currentFastestLap,
				getPosition: () => 0,
				fastestLap: true,
				persistedById,
				buildPayload,
			}),
		];

		try {
			setIsSaving(true);

			let savedRows: ResultsTable[] = [];

			if (idsToDelete.length > 0 || rowsToUpsert.length > 0) {
				const saveResponse = await withMinDelay(
					saveSessionResults({ sessionId, rows: rowsToUpsert, idsToDelete }).unwrap(),
					1000,
				);
				savedRows = saveResponse.upserted;
			}

			const savedFormValues = getValues();
			const getSavedResultId = (driverId: string, fastestLap: boolean, fallbackId?: string) =>
				savedRows.find(
					(result) => result.driver_id === driverId && result.fastest_lap === fastestLap,
				)?.id ??
				persisted.find(
					(result) => result.driver_id === driverId && result.fastest_lap === fastestLap,
				)?.id ??
				fallbackId;

			reset(
				{
					results: savedFormValues.results.map((row) => ({
						...row,
						resultId: getSavedResultId(row.driverId, false, row.resultId),
					})),
					fastestLap: savedFormValues.fastestLap.map((row) => ({
						...row,
						resultId: getSavedResultId(row.driverId, true, row.resultId),
					})),
				},
				{ keepDirty: false, keepTouched: true },
			);
			reloadAfterSave();

			showToast({
				usage: "success",
				message: "Results updated.",
			});
		} catch {
			handleSupabaseError({ code: "SERVER_ERROR" }, openModal);
		} finally {
			setIsSaving(false);
		}
	};

	return { handleSave, isSaving };
};

export default useSaveResults;

import { useCallback, useMemo } from "react";
import type {
	LeagueSeasonDriverTable,
	LeagueSeasonTeamTable,
} from "@/types/league.types";
import type { CreateResultsPayload } from "@/types/results.types";
import { convertGameTypeToFullName } from "@/utils/convertGameTypes";
import type { ResultFormRow } from "../Results.util";

// Hook to manage and provide driver options and related team information for results forms.

type DriverOption = {
	label: string;
	value: string;
	secondaryInfo: string;
	avatar: {
		avatarType: "preset" | "upload";
		avatarValue: string;
	};
};

type UseResultDriversParams = {
	seasonDrivers: LeagueSeasonDriverTable[];
	seasonTeams: LeagueSeasonTeamTable[];
	isTeamChampionship: boolean;
	watchedResults: ResultFormRow[];
	watchedFastestLap: ResultFormRow[];
};

const useResultDrivers = ({
	seasonDrivers,
	seasonTeams,
	isTeamChampionship,
	watchedResults,
	watchedFastestLap,
}: UseResultDriversParams) => {
	// Build selectable profiles and lookup maps for driver/team details.
	const driverOptions = useMemo<DriverOption[]>(
		() =>
			seasonDrivers.map((driver) => ({
				label: driver.display_name ?? "Unknown Driver",
				value: driver.id,
				secondaryInfo: convertGameTypeToFullName(driver.game_type || "gt7"),
				avatar: {
					avatarType: driver.avatar_type ?? "preset",
					avatarValue: driver.avatar_value ?? "black",
				},
			})),
		[seasonDrivers],
	);

	const driverOptionById = useMemo(
		() => new Map(driverOptions.map((option) => [option.value, option] as const)),
		[driverOptions],
	);

	const seasonDriverById = useMemo(
		() => new Map(seasonDrivers.map((driver) => [driver.id, driver] as const)),
		[seasonDrivers],
	);

	const seasonTeamNameById = useMemo(
		() => new Map(seasonTeams.map((team) => [team.id, team.team_name] as const)),
		[seasonTeams],
	);

	const getTeamFieldsForDriver = useCallback(
		(driverId: string): Pick<CreateResultsPayload, "team_id" | "team_name"> => {
			if (!isTeamChampionship || !driverId) {
				return {};
			}

			const teamId = seasonDriverById.get(driverId)?.team_id;

			if (!teamId) {
				return {};
			}

			const teamName = seasonTeamNameById.get(teamId);

			return {
				team_id: teamId,
				...(teamName ? { team_name: teamName } : {}),
			};
		},
		[isTeamChampionship, seasonDriverById, seasonTeamNameById],
	);

	// Exclude drivers already assigned to another result row.
	const getSelectedDriverSet = useCallback(
		(excludeIndex?: number) =>
			new Set(
				watchedResults
					.map((row, index) => (index === excludeIndex ? "" : (row?.driverId ?? "")))
					.filter(Boolean),
			),
		[watchedResults],
	);

	const getResultDriverOptionsForRow = useCallback(
		(rowIndex: number) => {
			const selected = getSelectedDriverSet(rowIndex);
			const current = watchedResults[rowIndex]?.driverId;
			const filtered = driverOptions.filter(
				(option) => option.value === current || !selected.has(option.value),
			);
			const currentOption = current ? driverOptionById.get(current) : undefined;

			if (currentOption && !filtered.some((option) => option.value === currentOption.value)) {
				return [currentOption, ...filtered];
			}

			return filtered;
		},
		[driverOptionById, driverOptions, getSelectedDriverSet, watchedResults],
	);

	const getFastestLapDriverOptions = useCallback(() => {
		const current = watchedFastestLap[0]?.driverId;
		const currentOption = current ? driverOptionById.get(current) : undefined;
		const selected = getSelectedDriverSet();

		if (currentOption && !selected.has(currentOption.value)) {
			return [currentOption, ...driverOptions];
		}

		return driverOptions;
	}, [driverOptionById, driverOptions, getSelectedDriverSet, watchedFastestLap]);

	const findNextAvailableDriver = useCallback((): string | null => {
		const selected = getSelectedDriverSet();
		const next = driverOptions.find((option) => !selected.has(option.value));
		return next?.value ?? null;
	}, [driverOptions, getSelectedDriverSet]);

	return {
		driverOptions,
		getTeamFieldsForDriver,
		getResultDriverOptionsForRow,
		getFastestLapDriverOptions,
		findNextAvailableDriver,
	};
};

export default useResultDrivers;

import { useMemo } from "react";
import {
  useEvent,
  useEventSessionSettings,
  useEventTrackDetails,
  useEvents,
} from "@/rtkQuery/hooks/queries/useEvents";
import {
  useLeagueSeasonDivisions,
  useLeagueSeasonDivisionDrivers,
  useLeagueSeasonDivisionTeams,
} from "@/rtkQuery/hooks/queries/useLeagueSeasonDivisions";
import { useRounds } from "@/rtkQuery/hooks/queries/useRounds";
import type { SessionType } from "@/types/results.types";
import { formatEventDate } from "@/utils/dates";
import { sortEvents, sortRounds } from "../../Schedule/Schedule.util";
import { SESSION_TYPE_LABEL } from "../Results.util";

// Hook to manage and provide results data for a given season, division, round, and event.

type UseResultsDataParams = {
  seasonId: string;
  selectedDivisionId: string;
  selectedRoundId: string;
  selectedEventId: string;
  selectedSessionType: SessionType | "";
};

export const useResultsData = ({
  seasonId,
  selectedDivisionId,
  selectedRoundId,
  selectedEventId,
  selectedSessionType,
}: UseResultsDataParams) => {
  // Load divisions and keep the selected division valid as options change.
  const seasonDivisions = useLeagueSeasonDivisions(seasonId);

  const divisionOptions = useMemo(
    () =>
      (seasonDivisions.data ?? []).map((division) => ({
        label: division.division_name,
        value: division.id,
      })),
    [seasonDivisions.data],
  );

  const effectiveDivisionId = useMemo(() => {
    if (!selectedDivisionId) {
      return divisionOptions[0]?.value ?? "";
    }

    return divisionOptions.some((option) => option.value === selectedDivisionId)
      ? selectedDivisionId
      : (divisionOptions[0]?.value ?? "");
  }, [divisionOptions, selectedDivisionId]);

  const roundsByDivision = useRounds(effectiveDivisionId);
  const eventsByDivision = useEvents(effectiveDivisionId);
  const seasonDriversByDivision = useLeagueSeasonDivisionDrivers(effectiveDivisionId);
  const seasonTeamsByDivision = useLeagueSeasonDivisionTeams(effectiveDivisionId);

  // Resolve the active round and event within the selected division.
  const rounds = useMemo(
    () => sortRounds(roundsByDivision.currentData ?? []),
    [roundsByDivision.currentData],
  );

  const roundOptions = useMemo(
    () => rounds.map((round) => ({ label: round.round_name, value: round.id })),
    [rounds],
  );

  const effectiveRoundId = useMemo(() => {
    if (!selectedRoundId) {
      return roundOptions[0]?.value ?? "";
    }

    return roundOptions.some((option) => option.value === selectedRoundId)
      ? selectedRoundId
      : (roundOptions[0]?.value ?? "");
  }, [roundOptions, selectedRoundId]);

  const eventsForRound = useMemo(
    () =>
      sortEvents(eventsByDivision.currentData ?? []).filter(
        (event) => event.round_id === effectiveRoundId,
      ),
    [effectiveRoundId, eventsByDivision.currentData],
  );

  const eventOptions = useMemo(
    () => eventsForRound.map((event) => ({ label: event.event_name, value: event.id })),
    [eventsForRound],
  );

  const effectiveEventId = useMemo(() => {
    if (!selectedEventId) {
      return eventOptions[0]?.value ?? "";
    }

    return eventOptions.some((option) => option.value === selectedEventId)
      ? selectedEventId
      : (eventOptions[0]?.value ?? "");
  }, [eventOptions, selectedEventId]);

  const eventSessionSettings = useEventSessionSettings(effectiveEventId);
  const { data: eventData } = useEvent(effectiveEventId);
  const { data: eventTrackDetails } = useEventTrackDetails(effectiveEventId);

  // Show track and date only when event settings reveal them.
  const trackName = eventTrackDetails?.reveal_track
    ? eventTrackDetails.track_name
    : "Hidden Track";
  const eventDate =
    eventData?.reveal_date && eventData.event_date
      ? formatEventDate(
          eventData.event_date,
          eventData.event_time_zone ?? "UTC",
        )
      : "No Date Set";

  // Derive available sessions and keep the selected session valid.
  const sessionOptions = useMemo(() => {
    const settings = eventSessionSettings.currentData;
    const options: Array<{ label: string; value: SessionType }> = [];

    if (settings?.has_qualifying) {
      options.push({
        label: SESSION_TYPE_LABEL.qualifying,
        value: "qualifying",
      });
    }

    if (settings?.has_race) {
      options.push({
        label: SESSION_TYPE_LABEL.race,
        value: "race",
      });
    }

    return options;
  }, [eventSessionSettings.currentData]);

  const effectiveSessionType = useMemo<SessionType | undefined>(() => {
    if (!selectedSessionType) {
      return sessionOptions[0]?.value;
    }

    return sessionOptions.some((option) => option.value === selectedSessionType)
      ? selectedSessionType
      : sessionOptions[0]?.value;
  }, [selectedSessionType, sessionOptions]);

  const effectiveSessionId = eventSessionSettings.currentData?.id ?? "";
  const pointsVisible = effectiveSessionType === "race";

  return {
    seasonDivisions,
    divisionOptions,
    effectiveDivisionId,
    roundOptions,
    effectiveRoundId,
    eventsForRound,
    eventOptions,
    effectiveEventId,
    seasonDriversByDivision,
    seasonTeamsByDivision,
    eventSessionSettings,
    eventData,
    eventTrackDetails,
    trackName,
    eventDate,
    sessionOptions,
    effectiveSessionType,
    effectiveSessionId,
    pointsVisible,
  };
};
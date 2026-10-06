import { useState } from "react";
import { FormProvider } from "react-hook-form";
import AddItem from "@/components/AddItem/AddItem";
import SheetForm from "@/components/Sheets/SheetForm/SheetForm";
import FilterBar from "@/components/Tabs/FilterBar/FilterBar";
import NoDrivers from "@/features/leagues/modals/errors/NoDrivers/NoDrivers";
import EmptyMessage from "@/components/Messages/EmptyMessage/EmptyMessage";
import LoadingMessage from "@/components/Messages/LoadingMessage/LoadingMessage";
import { useModal } from "@/providers/modal/useModal";
import { useResultsData } from "./hooks/useResultsData";
import useResultDrivers from "./hooks/useResultDrivers";
import useResultsForm from "./hooks/useResultsForm";
import useSaveResults from "./hooks/useSaveResults";
import type { LeagueSeasonTable } from "@/types/league.types";
import type { SessionType } from "@/types/results.types";
import FastestLapTable from "./FastestLapTable";
import ResultsUITable from "./ResultsTable";

type ResultsProps = {
  seasonData: LeagueSeasonTable;
  onDirtyChange?: (isDirty: boolean) => void;
};


const Results = ({ seasonData, onDirtyChange }: ResultsProps) => {
  const { openModal } = useModal();
  const isTeamChampionship = Boolean(seasonData.is_team_championship);
  const [selectedDivisionId, setSelectedDivisionId] = useState("");
  const [selectedRoundId, setSelectedRoundId] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [selectedSessionType, setSelectedSessionType] = useState<SessionType | "">("");

  // -- Results Data -- //
  const {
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
    trackName,
    eventDate,
    sessionOptions,
    effectiveSessionType,
    effectiveSessionId,
    pointsVisible,
  } = useResultsData({
    seasonId: seasonData.id,
    selectedDivisionId,
    selectedRoundId,
    selectedEventId,
    selectedSessionType,
  });

  // -- Results Form -- //
  const {
    formMethods,
    getValues,
    reset,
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
  } = useResultsForm({
    seasonId: seasonData.id,
    effectiveDivisionId,
    effectiveRoundId,
    effectiveEventId,
    effectiveSessionId,
    effectiveSessionType,
    setSelectedRoundId,
    setSelectedEventId,
    setSelectedSessionType,
    onDirtyChange,
  });

  // -- Driver Options -- //
  const {
    driverOptions,
    getTeamFieldsForDriver,
    getResultDriverOptionsForRow,
    getFastestLapDriverOptions,
    findNextAvailableDriver,
  } = useResultDrivers({
    seasonDrivers: seasonDriversByDivision.currentData ?? [],
    seasonTeams: seasonTeamsByDivision.currentData ?? [],
    isTeamChampionship,
    watchedResults,
    watchedFastestLap,
  });

  const { handleSave, isSaving } = useSaveResults({
    hasSessionOptions: sessionOptions.length > 0,
    divisionId: effectiveDivisionId,
    roundId: effectiveRoundId,
    eventId: effectiveEventId,
    eventName: eventsForRound.find((event) => event.id === effectiveEventId)?.event_name ?? "",
    sessionId: effectiveSessionId,
    sessionType: effectiveSessionType,
    pointsVisible,
    persistedResults: resultsBySession.currentData ?? [],
    getValues,
    reset,
    getTeamFieldsForDriver,
    reloadAfterSave,
  });

  // -- Append Result Rows -- //
  const appendNextResult = () => {
    const nextDriverId = findNextAvailableDriver();

    if (!nextDriverId) {
      openModal(<NoDrivers />);
      return;
    }

    appendResult({
      driverId: nextDriverId,
      time: "0:00.000",
      points: "0",
    });
  };

  const appendFastestLapRow = () => {
    if (fastestLapFields.length > 0) {
      return;
    }

    appendFastestLap({
      driverId: watchedResults[0]?.driverId ?? driverOptions[0]?.value ?? "",
      time: "0:00.000",
      points: "0",
    });
  };

  // -- UI Components and Handlers -- //

const handleDivisionChange = (value: string) => {
  resetResultForm();
  setSelectedDivisionId(value);
  setSelectedRoundId("");
  setSelectedEventId("");
  setSelectedSessionType("");
};

const handleRoundChange = (value: string) => {
  resetResultForm();
  setSelectedRoundId(value);
  setSelectedEventId("");
  setSelectedSessionType("");
};

const handleEventChange = (value: string) => {
  resetResultForm();
  setSelectedEventId(value);
  setSelectedSessionType("");
};

const handleSessionChange = (value: string) => {
  resetResultForm();
  setSelectedSessionType(value as SessionType);
};

  const filters =
    divisionOptions.length > 0 ||
    roundOptions.length > 0 ||
    eventOptions.length > 0 ||
    sessionOptions.length > 0 ? (
      <FilterBar
        divisions={divisionOptions}
        rounds={roundOptions}
        events={eventOptions}
        sessions={sessionOptions}
        selectedDivision={effectiveDivisionId}
        selectedRound={effectiveRoundId}
        selectedEvent={effectiveEventId}
        selectedSession={effectiveSessionType}
        onDivisionChange={handleDivisionChange}
        onRoundChange={handleRoundChange}
        onEventChange={handleEventChange}
        onSessionChange={handleSessionChange}
      />
    ) : undefined;

  const isDataLoading = seasonDivisions.isLoading || resultsBySession.isLoading;

  const canEditRows = Boolean(effectiveDivisionId && effectiveRoundId && effectiveEventId && effectiveSessionId);
  const hasSessionForResults = Boolean(sessionOptions.length > 0 && effectiveSessionId);
  const allDriversAdded =
    hasSessionForResults &&
    driverOptions.length > 0 &&
    watchedResults.length >= driverOptions.length;

  const listChildren = isDataLoading ? (
    <LoadingMessage />
  ) : hasSessionForResults ? (
    <>
      {resultFields.length > 0 && (
        <ResultsUITable
          pointsVisible={pointsVisible}
          resultFields={resultFields}
          getResultDriverOptionsForRow={getResultDriverOptionsForRow}
          removeResult={removeResult}
        />
      )}

      {!allDriversAdded && (
        <AddItem
          label="Add Position"
          onClick={() => {
            if (!canEditRows) {
              return;
            }

            appendNextResult();
          }}
        />
      )}

      {fastestLapFields.length > 0 && (
        <FastestLapTable  
          pointsVisible={pointsVisible}
          fastestLapFields={fastestLapFields}
          getFastestLapDriverOptions={getFastestLapDriverOptions}
          removeFastestLap={removeFastestLap}
        />
      )}

      {fastestLapFields.length === 0 && (
        <AddItem
          label="Add Fastest Lap"
          onClick={() => {
            if (!canEditRows) {
              return;
            }

            appendFastestLapRow();
          }}
        />
      )}
    </>
  ) : (
    <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
      <EmptyMessage
        title="No Session"
        subtitle="Create an Event in a Round to enter results for."
      />
    </div>
  );

  return (
    <FormProvider {...formMethods}>
      <SheetForm
        id={"results-form"}
        seasonName={seasonData.season_name}
        header={"Enter Results"}
        details={{ title: trackName, information: eventDate }}
        filters={filters}
        listChildren={listChildren}
        onSave={handleSave}
        isSaving={isSaving}
      />
    </FormProvider>
  );
};

export default Results;

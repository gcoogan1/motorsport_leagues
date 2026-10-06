import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import type { SelectButtonOption } from "@/components/SelectButton/SelectButton";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { navigate } from "@/app/navigation/navigation";
import { useAppTheme } from "@/providers/theme/useTheme";
import { useModal } from "@/providers/modal/useModal";
import { usePanel } from "@/providers/panel/usePanel";
import type { AppDispatch, RootState } from "@/store";
import { getLeagueByIdThunk } from "@/store/leagues/league.thunk";
import { clearResultsDraftsForSeason } from "@/store/results/resultsDraft.slice";
import { useLeagueSeasons } from "@/rtkQuery/hooks/queries/useLeagues";
import ManageIcon from "@assets/Icon/Manage.svg?react";
import DropdownIcon from "@assets/Icon/Dropdown.svg?react";
import SubNavbar from "@/components/Structures/SubNavbar/SubNavbar";
import ManageMenu, {
  type ManageMenuSection,
} from "@/components/Structures/ManageMenu/ManageMenu";
import Button from "@/components/Button/Button";
import {
  Content,
  ContentContainer,
  ManageMenuMobileWrapper,
  ManageMenuWrapper,
  Wrapper,
} from "./LeagueManagment.styles";
import Settings from "@/features/leagues/forms/Edit/Settings/Settings";
import Roles from "@/features/leagues/forms/Roles/Roles";
import UnsavedChanges from "@/features/leagues/modals/errors/UnsavedChanges/UnsavedChanges";
import SeasonSettings from "@/features/leagues/forms/Edit/SeasonSettings/SeasonSettings";
import DriverAssignments from "@/features/leagues/forms/Assignments/DriverAssignments/DriverAssignments";
import TeamAssignments from "@/features/leagues/forms/Assignments/TeamAssignments/TeamAssignments";
import PrequalDriverAssignments from "@/features/leagues/forms/Assignments/Prequal/Driver/PrequalDriverAssignments";
import PrequalTeamAssignments from "@/features/leagues/forms/Assignments/Prequal/Team/PrequalTeamAssignments";
import Schedule from "@/features/leagues/forms/Schedule/Schedule";
import Results from "@/features/leagues/forms/Results/Results";
import RulesForm from "@/features/leagues/forms/Rules/RulesForm";
import OverviewForm from "@/features/leagues/forms/Overview/OverviewForm";

//TODO: Replace panelContent with SheetForms for each section once they are developed, and implement logic to fetch and display actual data for each section.

const LeagueManagment = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { openModal } = useModal();
  const { closePanel } = usePanel();
  const { setOverrideThemeName, clearOverrideThemeName } = useAppTheme();
  const location = useLocation();
  const { leagueId } = useParams<{ leagueId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSection: ManageMenuSection =
    (searchParams.get("section") as ManageMenuSection) ?? "participant-roles";
  const setActiveSection = (section: ManageMenuSection) =>
    setSearchParams((prev) => { prev.set("section", section); return prev; }, { replace: true });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  // const activePanel = panelContent[activeSection];
  const [openManageMenu, setOpenManageMenu] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState("");
  const isLargeScreen = useMediaQuery("(min-width: 920px)");
  const currentLeague = useSelector(
    (state: RootState) => state.league.currentLeague,
  );
  const { data: seasons = [] } = useLeagueSeasons(leagueId ?? "");
  const requestedSeasonId =
    (location.state as { selectedSeasonId?: string } | null)
      ?.selectedSeasonId ?? "";

  const seasonOptions = useMemo<SelectButtonOption[]>(
    () =>
      seasons.map((season) => ({
        value: season.id,
        label: season.season_name,
      })),
    [seasons],
  );
  // Set default selected season to the one specified in location state (from league page),
  // or the most recent season if the specified one doesn't exist or isn't provided.
  const resolvedSelectedSeason = useMemo(() => {
    if (seasons.length === 0) {
      return "";
    }

    const selectedSeasonExists = seasons.some(
      (season) => season.id === selectedSeason,
    );

    if (selectedSeasonExists) {
      return selectedSeason;
    }

    const requestedSeason = seasons.find(
      (season) => season.id === requestedSeasonId,
    );

    return requestedSeason?.id ?? seasons.at(-1)?.id ?? "";
  }, [requestedSeasonId, seasons, selectedSeason]);
  const activeSeasonData = useMemo(() => {
    if (seasons.length === 0) {
      return undefined;
    }

    return (
      seasons.find((season) => season.id === resolvedSelectedSeason) ??
      seasons.at(-1)
    );
  }, [resolvedSelectedSeason, seasons]);
  const mostRecentSeasonId = seasons.at(-1)?.id ?? "";
  const onlyOneSeason = seasons.length === 1;
  const activeSeasonId = activeSeasonData?.id ?? "";

  useLockBodyScroll(openManageMenu && !isLargeScreen);

  // Load league data
  useEffect(() => {
    if (leagueId && currentLeague?.id !== leagueId) {
      dispatch(getLeagueByIdThunk(leagueId));
    }
  }, [leagueId, currentLeague?.id, dispatch]);

  // Set theme color based on league settings
  useEffect(() => {
    if (!currentLeague?.theme_color || currentLeague.id !== leagueId) {
      return;
    }

    setOverrideThemeName(currentLeague.theme_color);

    return () => {
      clearOverrideThemeName();
    };
  }, [
    currentLeague?.id,
    currentLeague?.theme_color,
    leagueId,
    setOverrideThemeName,
    clearOverrideThemeName,
  ]);

  const activeSheet =
    activeSection === "league-settings" && leagueId ? (
      <Settings leagueId={leagueId} onDirtyChange={setHasUnsavedChanges} />
    ) : activeSection === "participant-roles" && leagueId && activeSeasonData ? (
      <Roles leagueId={leagueId} onDirtyChange={setHasUnsavedChanges} seasonData={activeSeasonData} />
    ) : activeSection === "season-settings" && activeSeasonData ? (
      <SeasonSettings
        seasonData={activeSeasonData}
        isMostRecentSeason={activeSeasonId === mostRecentSeasonId}
        onlyOneSeason={onlyOneSeason}
        onDirtyChange={setHasUnsavedChanges}
      />
    ) : activeSection === "overview-page" && activeSeasonData ? (
      <OverviewForm seasonData={activeSeasonData} onDirtyChange={setHasUnsavedChanges} />
    ) : activeSection === "driver-assignments" && activeSeasonData ? (
      <>
        {activeSeasonData.is_team_championship ? (
          activeSeasonData.includes_pre_qual ? (
            <PrequalTeamAssignments
              seasonData={activeSeasonData}
              onDirtyChange={setHasUnsavedChanges}
            />
          ) : (
            <TeamAssignments
              seasonData={activeSeasonData}
              onDirtyChange={setHasUnsavedChanges}
            />
          )
        ) : (
          activeSeasonData.includes_pre_qual ? (
            <PrequalDriverAssignments
              seasonData={activeSeasonData}
              onDirtyChange={setHasUnsavedChanges}
            />
          ) : (
            <DriverAssignments
              seasonData={activeSeasonData}
              onDirtyChange={setHasUnsavedChanges}
            />
          )
        )}
      </>
    ) : activeSection === "schedule-rounds" && activeSeasonData ? (
      <Schedule seasonData={activeSeasonData} leagueTimezone={currentLeague?.timezone} />
    ) : activeSection === "enter-results" && activeSeasonData ? (
      <Results
        seasonData={activeSeasonData}
        onDirtyChange={setHasUnsavedChanges}
      />
    ) : activeSection === "rules-and-regulations" && activeSeasonData ? (
      <RulesForm
        leagueId={activeSeasonData.league_id}
        seasonName={activeSeasonData.season_name}
        onDirtyChange={setHasUnsavedChanges}
      />
    ) : null;

  const handlePendingNavigation = (
    action: () => void,
    options?: {
      onCancel?: () => void;
    },
  ) => {
    const isGuardedSection =
      activeSection === "league-settings" ||
      activeSection === "participant-roles" ||
      activeSection === "season-settings" ||
      activeSection === "driver-assignments" ||
      activeSection === "enter-results" ||
      activeSection === "rules-and-regulations" ||
      activeSection === "overview-page";

    if (!isGuardedSection || !hasUnsavedChanges) {
      action();
      return;
    }

    openModal(
      <UnsavedChanges
        onDiscard={() => {
          setHasUnsavedChanges(false);
          if (activeSection === "enter-results" && activeSeasonData) {
            dispatch(clearResultsDraftsForSeason(activeSeasonData.id));
          }
          closePanel();
          action();
        }}
        onCancel={() => {
          closePanel();
          options?.onCancel?.();
        }}
      />,
    );
  };

  const handleGoBack = () => {
    handlePendingNavigation(() => {
      navigate(`/league/${leagueId}`);
    });
  };

  const handleSectionChange = (section: ManageMenuSection) => {
    if (section === activeSection) {
      if (!isLargeScreen) {
        setOpenManageMenu(false);
      }

      return;
    }

    handlePendingNavigation(() => {
      setActiveSection(section);
    });
  };

  return (
    <Wrapper>
      <SubNavbar
        name={currentLeague?.league_name ?? "League"}
        onBack={handleGoBack}
      />
      <ContentContainer>
        <Content>
          {isLargeScreen ? (
            <ManageMenuWrapper>
              <ManageMenu
                activeSection={activeSection}
                onSectionChange={handleSectionChange}
                seasonOptions={seasonOptions}
                selectedSeason={activeSeasonId}
                onSeasonChange={setSelectedSeason}
              />
            </ManageMenuWrapper>
          ) : (
            <Button
              color="primary"
              variant="outlined"
              size="medium"
              onClick={() => setOpenManageMenu(true)}
              icon={{ left: <ManageIcon />, right: <DropdownIcon /> }}
            >
              Manage League
            </Button>
          )}
          {!isLargeScreen && openManageMenu && (
            <ManageMenuMobileWrapper>
              <ManageMenu
                activeSection={activeSection}
                onSectionChange={(section) => {
                  if (section === activeSection) {
                    setOpenManageMenu(false);
                    return;
                  }

                  handlePendingNavigation(
                    () => {
                      setActiveSection(section);
                      setOpenManageMenu(false);
                    },
                    {
                      onCancel: () => {
                        setOpenManageMenu(false);
                      },
                    },
                  );
                }}
                seasonOptions={seasonOptions}
                selectedSeason={activeSeasonId}
                onSeasonChange={setSelectedSeason}
              />
            </ManageMenuMobileWrapper>
          )}
          {activeSheet}
        </Content>
      </ContentContainer>
    </Wrapper>
  );
};

export default LeagueManagment;

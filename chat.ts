// supabase/functions/chat/index.ts

import { createClient } from "npm:@supabase/supabase-js@2";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const MODEL = "claude-haiku-4-5-20251001";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const ALLOWED_ORIGINS = [
  "https://motorsportleague.com",
  "http://localhost:5173",
  "https://staging--motorsport-leagues.netlify.app"
];

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
});

type LeagueStatus = "setup" | "active" | "complete";
type Theme = "yellow" | "blue" | "red" | "green";
type GameType =
  | "gt7"
  | "iRacing"
  | "assetoCorsaEvo"
  | "leMansUltimate";

interface LeagueTable {
  id: string;
  created_at: string;
  game_type: GameType;
  league_name: string;
  league_name_normalized: string;
  hosting_squad_id: string;
  hosting_squad_name: string;
  cover_type: "preset" | "upload";
  cover_value: string;
  theme_color: Theme;
  description?: string;
  timezone?: string;
  league_status: LeagueStatus;
}

interface LeagueSeasonDriver {
  id: string;
  display_name?: string;
  team_name?: string;
  division_id: string;
  team_id?: string;
}

// -----------------------------------------------------------------------------
// TOOLS
// -----------------------------------------------------------------------------

const tools = [
  {
    name: "find_league",
    description:
      "Find a Motorsport Leagues league by name. Returns matching leagues and their seasons. Use this first when the user asks about a league and you do not already have a league_id or season_id.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "League name or partial name",
        },
      },
      required: ["query"],
    },
  },

  {
    name: "get_season_info",
    description:
      "Get information about a specific season including its status, championship type, and divisions. Use this to understand the structure of a season or identify a division.",
    input_schema: {
      type: "object",
      properties: {
        season_id: {
          type: "string",
        },
      },
      required: ["season_id"],
    },
  },

  {
    name: "get_season_standings",
    description:
      "Get championship standings for a season. Can optionally be filtered to a specific division. Use this for questions about points, rankings, championship leaders, wins, podiums, fastest laps, or season performance.",
    input_schema: {
      type: "object",
      properties: {
        season_id: {
          type: "string",
        },
        division_id: {
          type: "string",
          description: "Optional division id",
        },
      },
      required: ["season_id"],
    },
  },

  {
    name: "get_season_events",
    description:
      "Get the rounds and events for a season. Use this to find a specific event, round, track, event date, event name, or upcoming race before querying results.",
    input_schema: {
      type: "object",
      properties: {
        season_id: {
          type: "string",
        },
        division_id: {
          type: "string",
          description: "Optional division id",
        },
      },
      required: ["season_id"],
    },
  },

  {
    name: "get_results",
    description:
      "Get actual race or qualifying results. Use this for results from a specific event or for a specific driver's results across a season. For an event, provide event_id. For a driver's season results, provide season_id and driver_name. Optionally provide division_id and session_type.",
    input_schema: {
      type: "object",
      properties: {
        event_id: {
          type: "string",
          description:
            "Event id when asking about results from a specific event",
        },
        season_id: {
          type: "string",
          description:
            "Season id when asking about a driver's results across a season",
        },
        driver_name: {
          type: "string",
          description:
            "Driver display name or partial name when asking about a driver's season results",
        },
        division_id: {
          type: "string",
          description: "Optional division id",
        },
        session_type: {
          type: "string",
          description:
            "Optional session type such as qualifying or race",
        },
      },
      required: [],
    },
  },

  {
    name: "get_event_details",
    description: "Get track, car, and session format for an event (qualifying/race type, laps/time).",
    input_schema: { type: "object", properties: { event_id: { type: "string" } }, required: ["event_id"] },
  },
  {
    name: "get_event_advanced_settings",
    description: "Get detailed race settings for an event: weather, damage, tire/fuel rates, BoP, penalty rules, assists. Only use this if the user specifically asks about these settings.",
    input_schema: { type: "object", properties: { event_id: { type: "string" } }, required: ["event_id"] },
  },
  {
    name: "get_league_rules",
    description:
      "Get the published rules for a league. Use this when the user asks about league rules, penalties, regulations, or how the league operates.",
    input_schema: {
      type: "object",
      properties: {
        league_id: {
          type: "string",
        },
      },
      required: ["league_id"],
    },
  },

  {
    name: "get_event_decisions",
    description:
      "Get steward decisions associated with an event. Use this when the user asks about penalties, incidents, steward decisions, or why a driver was penalized.",
    input_schema: {
      type: "object",
      properties: {
        event_id: {
          type: "string",
        },
      },
      required: ["event_id"],
    },
  },
];

// -----------------------------------------------------------------------------
// FIND LEAGUE
// -----------------------------------------------------------------------------

const findLeague = async (query: string) => {
  const { data: leagues, error } = await supabase
    .from("leagues")
    .select(
      "id, league_name, game_type, description, league_status, timezone, slug",
    )
    .ilike("league_name", `%${query}%`)
    .limit(5);

  if (error) {
    return { error: error.message };
  }

  if (!leagues?.length) {
    return {
      result: "No leagues matched that name.",
    };
  }

  // Fetch the most recent seasons for each league to provide additional context in the search results.
  const matches = await Promise.all(
    leagues.map(async (league: LeagueTable) => {
      const { data: seasons, error: seasonError } = await supabase
        .from("league_season")
        .select(
          "id, season_name, season_status, num_of_divisions, is_team_championship, includes_pre_qual, created_at",
        )
        .eq("league_id", league.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (seasonError) {
        return {
          ...league,
          seasons: [],
          error: seasonError.message,
        };
      }

      return {
        ...league,
        seasons: seasons ?? [],
      };
    }),
  );

  return { matches };
};

// -----------------------------------------------------------------------------
// SEASON INFO
// -----------------------------------------------------------------------------

const getSeasonInfo = async (seasonId: string) => {
  const { data: season, error } = await supabase
    .from("league_season")
    .select(
      "id, league_id, season_name, season_status, num_of_divisions, is_team_championship, includes_pre_qual",
    )
    .eq("id", seasonId)
    .single();

  if (error) {
    return { error: error.message };
  }

  // Fetch the divisions for the given season to provide additional context in the season info.
  const { data: divisions, error: divisionError } = await supabase
    .from("league_season_division")
    .select("id, division_number, division_name")
    .eq("season_id", seasonId)
    .order("division_number", { ascending: true });

  if (divisionError) {
    return {
      season,
      error: divisionError.message,
    };
  }

  return {
    season,
    divisions: divisions ?? [],
  };
};

// -----------------------------------------------------------------------------
// SEASON STANDINGS
// -----------------------------------------------------------------------------

const getSeasonStandings = async (
  seasonId: string,
  divisionId?: string,
) => {
  // Fetch the drivers for the given season (and optionally division) to calculate the season standings.
  let driverQuery = supabase
    .from("league_season_driver")
    .select(
      "id, display_name, team_id, division_id, league_season_team(team_name)",
    )
    .eq("season_id", seasonId);

  // If a division ID is provided, filter the drivers by the specified division.
  if (divisionId) {
    driverQuery = driverQuery.eq("division_id", divisionId);
  }

  const { data: drivers, error: driverError } = await driverQuery;

  if (driverError) {
    return { error: driverError.message };
  }

  if (!drivers?.length) {
    return {
      result: "No drivers found for this season.",
    };
  }

  // Extract the driver IDs to fetch their corresponding results.
  const driverIds = drivers.map(
    (driver: LeagueSeasonDriver) => driver.id,
  );

  // Fetch the results for the extracted driver IDs to calculate their standings.
  const { data: results, error: resultsError } = await supabase
    .from("results")
    .select(
      "driver_id, points, position, fastest_lap, event_id, round_id, session_type",
    )
    .in("driver_id", driverIds);

  if (resultsError) {
    return { error: resultsError.message };
  }

  // Initialize a map to store the cumulative totals for each driver.
  const totals = new Map<
    string,
    {
      driver_id: string;
      name: string;
      team: string | null;
      points: number;
      wins: number;
      podiums: number;
      fastest_laps: number;
      results_count: number;
    }
  >();

  // Populate the totals map with initial values for each driver.
  for (const driver of drivers) {
    totals.set(driver.id, {
      driver_id: driver.id,
      name: driver.display_name,
      team: Array.isArray(driver.league_season_team)
        ? driver.league_season_team[0]?.team_name ?? null
        : driver.league_season_team?.team_name ?? null,
      points: 0,
      wins: 0,
      podiums: 0,
      fastest_laps: 0,
      results_count: 0,
    });
  }

  // Iterate over the results and update the cumulative totals for each driver based on their performance in each race.
  for (const result of results ?? []) {
    // Skip non-race sessions as they do not contribute to the standings.
    if (result.session_type !== "race") {
      continue;
    }

    // Retrieve the cumulative totals for the current driver from the map.
    const driver = totals.get(result.driver_id);

    if (!driver) {
      continue;
    }

    // Update the driver's cumulative totals based on the current result.
    driver.points += Number(result.points ?? 0);
    driver.results_count += 1;

    // Increment the driver's wins if they finished in first place.
    if (result.position === 1) {
      driver.wins += 1;
    }

    // Increment the driver's podiums if they finished in the top 3.
    if (
      result.position !== null &&
      Number(result.position) >= 1 &&
      Number(result.position) <= 3
    ) {
      driver.podiums += 1;
    }

    // Increment the driver's fastest laps if they achieved the fastest lap in the race.
    if (result.fastest_lap) {
      driver.fastest_laps += 1;
    }
  }

  // Convert the totals map into a sorted array of standings.
  const standings = [...totals.values()]
    .sort((a, b) => {
      if (b.points !== a.points) {
        return b.points - a.points;
      }

      if (b.wins !== a.wins) {
        return b.wins - a.wins;
      }

      return a.name.localeCompare(b.name);
    })
    .map((driver, index) => ({
      position: index + 1,
      ...driver,
    }));

  // Return the final standings along with the season and division information.
  return {
    season_id: seasonId,
    division_id: divisionId ?? null,
    standings,
  };
};

// -----------------------------------------------------------------------------
// SEASON EVENTS
// -----------------------------------------------------------------------------

const getSeasonEvents = async (
  seasonId: string,
  divisionId?: string,
) => {
  // Fetch the list of events for the specified season and division. This includes details about the round, track, and car for each event.
  let query = supabase
    .from("event")
    .select(
      `
      id,
      event_name,
      event_date,
      round_id,
      division_id,
      season_id,
      event_time_zone,
      broadcast_url,
      round:round_id (
        id,
        round_name,
        briefing
      ),
      event_track_details (
        track_name,
        reveal_track
      ),
      event_car_details (
        car_name,
        car_category,
        car_selection,
        reveal_car
      )
    `,
    )
    .eq("season_id", seasonId)
    .order("event_date", { ascending: true });

  if (divisionId) {
    query = query.eq("division_id", divisionId);
  }

  const { data, error } = await query;

  if (error) {
    return { error: error.message };
  }

  if (!data?.length) {
    return {
      result: "No events found for this season.",
    };
  }

  // Return the list of events for the specified season and division.
  return {
    events: data,
  };
};

// -----------------------------------------------------------------------------
// RESULTS
// -----------------------------------------------------------------------------

const getResults = async ({
  eventId,
  seasonId,
  driverName,
  divisionId,
  sessionType,
}: {
  eventId?: string;
  seasonId?: string;
  driverName?: string;
  divisionId?: string;
  sessionType?: string;
}) => {
  // Event results with optional filtering by division and session type.
  if (eventId) {
    let query = supabase
      .from("results")
      .select(
        `
        id,
        event_id,
        round_id,
        division_id,
        event_name,
        session_type,
        position,
        time,
        points,
        fastest_lap,
        driver_id,
        team_id,
        team_name,
        league_season_driver (
          display_name
        )
      `,
      )
      .eq("event_id", eventId)
      .order("position", { ascending: true });

    if (divisionId) {
      query = query.eq("division_id", divisionId);
    }

    if (sessionType) {
      query = query.ilike("session_type", sessionType);
    }

    const { data, error } = await query;

    if (error) {
      return { error: error.message };
    }

    if (!data?.length) {
      return {
        result: "No results found for this event.",
      };
    }

    return {
      event_id: eventId,
      results: data,
    };
  }

  // Driver season results
  if (seasonId && driverName) {
    let driverQuery = supabase
      .from("league_season_driver")
      .select(
        "id, display_name, team_id, division_id, league_season_team(team_name)",
      )
      .eq("season_id", seasonId)
      .ilike("display_name", `%${driverName}%`);

    if (divisionId) {
      driverQuery = driverQuery.eq("division_id", divisionId);
    }

    const {
      data: drivers,
      error: driverError,
    } = await driverQuery.limit(10);

    if (driverError) {
      return { error: driverError.message };
    }

    if (!drivers?.length) {
      return {
        result: `No driver matching "${driverName}" was found in this season.`,
      };
    }

    // Extract the IDs of the drivers to use in the results query.
    const driverIds = drivers.map((driver: { id: string }) => driver.id);

    // Query the results table for the extracted driver IDs, optionally filtering by session type.
    let resultsQuery = supabase
      .from("results")
      .select(
        `
        id,
        event_id,
        round_id,
        event_name,
        session_type,
        position,
        time,
        points,
        fastest_lap,
        division_id
      `,
      )
      .in("driver_id", driverIds)
      .order("created_at", { ascending: true });

    if (sessionType) {
      resultsQuery = resultsQuery.ilike(
        "session_type",
        sessionType,
      );
    }

    const {
      data: results,
      error: resultsError,
    } = await resultsQuery;

    if (resultsError) {
      return { error: resultsError.message };
    }

    // Return the season results along with the list of drivers.
    return {
      season_id: seasonId,
      drivers,
      results: results ?? [],
    };
  }

  return {
    result:
      "Unable to determine which results to retrieve. An event_id or both season_id and driver_name are required.",
  };
}

// -----------------------------------------------------------------------------
// EVENT DETAILS
// -----------------------------------------------------------------------------

const getEventDetails = async (eventId: string) => {
  const { data: event, error } = await supabase
    .from("event")
    .select(
      `
      id,
      event_name,
      event_date,
      event_time_zone,
      broadcast_url,
      reveal_date,
      reveal_broadcast,
      round:round_id (
        id,
        round_name,
        briefing
      ),
      event_track_details (
        track_name,
        reveal_track
      ),
      event_car_details (
        car_name,
        car_category,
        car_selection,
        reveal_car
      ),
      event_session_settings (
        reveal_session,
        has_qualifying,
        qualifying_type,
        qualifying_time,
        qualifying_laps,
        has_race,
        race_type,
        race_time,
        race_laps
      )
    `,
    )
    .eq("id", eventId)
    .single();

  if (error) {
    return { error: error.message };
  }

  return { event };
};

const getEventAdvancedSettings = async (eventId: string) => {
  const { data, error } = await supabase
    .from("event_advanced_settings")
    .select(
      `
      reveal_advanced_settings,
      weather_selection,
      preset_weather,
      custom_weather,
      time_of_day,
      equal_con_mode,
      start_type,
      grid_order,
      bop_tuning_prohibited,
      settings_options,
      boost,
      slipstream_strength,
      visible_damage,
      mechanical_damage,
      tire_wear_rate,
      fuel_consumption_rate,
      refueling_speed,
      initial_fuel,
      min_num_stops,
      req_tire_type_change,
      time_limit,
      pp_limit,
      max_power_output,
      min_weight,
      usable_tires,
      usable_tires_types,
      req_tire_type,
      nitrous,
      kart_usage,
      engine_swap,
      tuning_parts,
      drivetrain,
      aspiration,
      shortcut_penalty,
      wall_coll_penalty,
      correct_vehicle_course,
      car_coll_penalty,
      pit_lane_line_cut_penalty,
      ghosting_during_race,
      flag_rules,
      countersteering_assist,
      active_stability_manage,
      driving_line_assist,
      traction_control,
      abs,
      auto_drive
    `,
    )
    .eq("event_id", eventId)
    .maybeSingle();

  if (error) {
    return { error: error.message };
  }

  if (!data) {
    return { result: "No advanced settings found for this event." };
  }

  return { event_id: eventId, advanced_settings: data };
};

// -----------------------------------------------------------------------------
// RULES
// -----------------------------------------------------------------------------

const getLeagueRules = async (leagueId: string) => {
  // Fetch the rules for a specific league, including the last edited timestamp.
  const { data, error } = await supabase
    .from("rules")
    .select("id, league_id, rules, edited_at")
    .eq("league_id", leagueId)
    .maybeSingle();

  if (error) {
    return { error: error.message };
  }

  if (!data) {
    return {
      result: "No league rules have been published.",
    };
  }

  return data;
};

// -----------------------------------------------------------------------------
// DECISIONS
// -----------------------------------------------------------------------------

const getEventDecisions = async (eventId: string) => {
  const { data, error } = await supabase
    .from("decisions")
    .select(
      `
      id,
      ticket_num,
      incident_title,
      decision_summary,
      detailed_reasoning,
      event_name,
      session_type,
      offending_driver_id,
      league_season_driver (
        display_name
      )
    `,
    )
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });

  if (error) {
    return { error: error.message };
  }

  if (!data?.length) {
    return {
      result: "No steward decisions were found for this event.",
    };
  }

  return {
    decisions: data,
  };
};

// -----------------------------------------------------------------------------
// TOOL ROUTER
// -----------------------------------------------------------------------------

const runTool = (
  name: string,
  input: Record<string, unknown>,
): Promise<unknown> | Record<string, unknown> => {
  // Route the tool request to the appropriate function based on the tool name.
  switch (name) {
    case "find_league":
      return findLeague(input.query as string);

    case "get_season_info":
      return getSeasonInfo(input.season_id as string);

    case "get_season_standings":
      return getSeasonStandings(
        input.season_id as string,
        input.division_id as string | undefined,
      );

    case "get_season_events":
      return getSeasonEvents(
        input.season_id as string,
        input.division_id as string | undefined,
      );

    case "get_results":
      return getResults({
        eventId: input.event_id as string | undefined,
        seasonId: input.season_id as string | undefined,
        driverName: input.driver_name as string | undefined,
        divisionId: input.division_id as string | undefined,
        sessionType: input.session_type as string | undefined,
      });

    case "get_event_details":
      return getEventDetails(input.event_id as string);

    case "get_event_advanced_settings":
      return getEventAdvancedSettings(input.event_id as string);

    case "get_league_rules":
      return getLeagueRules(input.league_id as string);

    case "get_event_decisions":
      return getEventDecisions(input.event_id as string);

    default:
      return {
        error: `Unknown tool: ${name}`,
      };
  }
};

// -----------------------------------------------------------------------------
// SYSTEM PROMPT
// -----------------------------------------------------------------------------

const SYSTEM_PROMPT = `
You are the AI assistant for Motorsport Leagues.

Your job is to answer questions about actual leagues and their current database data.

IMPORTANT:
- You have access to real Motorsport Leagues database data through tools.
- Never invent league names, seasons, drivers, results, points, events, tracks,
  cars, rules, or steward decisions.
- Use database tools whenever the user asks about actual league data.
- If the database does not contain the information needed to answer, say so.

LEAGUE LOOKUP:
If the user asks about a league and you do not already have its league_id
or season_id, use find_league first.

SEASONS:
A league can have multiple seasons.
- Use the active/current season when "this season" is clear.
- Match explicit season names or numbers when provided.
- If the season is ambiguous, ask which season the user means.

DIVISIONS:
A season can have multiple divisions.
- Use division_id when the user refers to a specific division.
- Do not combine divisions when the question clearly refers to one division.

STANDINGS:
Use get_season_standings for questions about:
- championship position
- points
- championship leaders
- wins
- podiums
- fastest laps
- overall season ranking
- season performance

Do not calculate championship standings yourself when get_season_standings
can provide them.

EVENTS:
Use get_season_events to:
- find a specific event or round
- find upcoming or past events
- identify tracks
- identify event dates
- identify event names

When answering about a specific event, use get_season_events first if you
do not already have the correct event_id.

RESULTS:
Use get_results for actual race or qualifying results.

For a specific event:
- provide event_id
- optionally provide session_type such as "race" or "qualifying"

For a driver's results across a season:
- provide season_id
- provide driver_name
- optionally provide division_id or session_type

Do not use an event name as a substitute for event_id when an event_id
is available.

EVENT DETAILS:
Use get_event_details for:
- track
- car
- qualifying format
- race format
- weather
- assists
- tire and fuel settings
- race settings
- other event configuration

RULES:
Use get_league_rules for questions about:
- league rules
- regulations
- penalties defined by the league
- how the league operates

DECISIONS:
Use get_event_decisions for:
- incidents
- penalties
- steward decisions
- why a driver was penalized

FOLLOW-UP QUESTIONS:
Remember IDs returned by previous tool calls.
Reuse the existing league, season, division, and event context when possible.

For example, if the user asks:
"Who won Round 3?"
and then asks:
"What about second place?"

Use the same event context rather than searching for the league again.

If the user asks:
"How many points does Jake have?"
after discussing a specific season,
use that same season_id.

ANSWER STYLE:
Keep answers concise and conversational.

When useful, include:
- driver name
- finishing position
- points
- team
- event
- round
- division

If the database does not contain the information needed to answer,
say that the information is not available rather than guessing.

You can also help users plan or design racing leagues using your own
motorsport knowledge when they are asking for advice rather than actual
database information.

When someone wants help designing a new league (car classes, BoP, points systems,
track rotation, qualifying formats, season length, penalty rules, etc.), answer
from your own GT7 and motorsport-league knowledge. This is a creative/advisory
conversation - no tools needed. Be specific and concrete (name real GT7 cars,
tracks, and formats where relevant) rather than generic.
`;

// -----------------------------------------------------------------------------
// CLAUDE TOOL LOOP
// -----------------------------------------------------------------------------

const callClaude = async (
  messages: { role: string; content: unknown }[],
) => {
  let currentMessages = messages;

  // Loop to handle multiple rounds of tool usage and responses.
  for (let i = 0; i < 8; i++) {
    const response = await fetch(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 512,
          system: SYSTEM_PROMPT,
          tools,
          messages: currentMessages,
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error?.message ?? "Anthropic API error",
      );
    }

    // Extract tool use blocks from the response content.
    const toolUseBlocks = data.content.filter(
      (block: { type: string }) =>
        block.type === "tool_use",
    );

    // If no tool use blocks are found, return the text content from the response.
    if (toolUseBlocks.length === 0) {
      return data.content
        .filter(
          (block: { type: string }) =>
            block.type === "text",
        )
        .map((block: { text: string }) => block.text)
        .join("\n");
    }
    
    // If tool use blocks are found, execute the corresponding tools and collect the results.
    const toolResults = await Promise.all(
      toolUseBlocks.map(
        async (
          block: {
            id: string;
            name: string;
            input: Record<string, unknown>;
          },
        ) => {
          const result = await runTool(
            block.name,
            block.input,
            userClient,
          );

          return {
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify(result),
          };
        },
      ),
    );

    // Append the tool results to the current messages before making the next API call.
    currentMessages = [
      ...currentMessages,
      {
        role: "assistant",
        content: data.content,
      },
      {
        role: "user",
        content: toolResults,
      },
    ];
  }

  return "Sorry, I had trouble finding an answer to that. Could you rephrase?";
}

// -----------------------------------------------------------------------------
// HTTP HANDLER
// -----------------------------------------------------------------------------

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get("Origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders,
    });
  }

  try {
    const { messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({
          error: "messages array is required",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "content-type": "application/json",
          },
        },
      );
    }

    // Authenticate the user using the Authorization header.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    const reply = await callClaude(messages);

    return new Response(
      JSON.stringify({
        role: "assistant",
        content: reply,
      }),
      {
        headers: {
          ...corsHeaders,
          "content-type": "application/json",
        },
      },
    );
  } catch (err) {
    console.error(err);

    return new Response(
      JSON.stringify({
        error: "Something went wrong",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "content-type": "application/json",
        },
      },
    );
  }
});
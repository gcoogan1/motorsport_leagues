import type { FieldArrayWithId } from "react-hook-form";
import Button from "@/components/Button/Button";
import ProfileSelectInput from "@/components/Inputs/ProfileSelectInput/ProfileSelectInput";
import RaceTimeInput from "@/components/Inputs/RaceTimeInput/RaceTimeInput";
import TextInput from "@/components/Inputs/TextInput/TextInput";
import RemoveIcon from "@assets/Icon/Remove.svg?react";
import { RESULT_TABLE_STYLE, type ResultsFormValues } from "./Results.util";
import {
  PComlumn,
  DriverColumn,
  TimeColumn,
  PCell,
  PText,
  DriverCell,
  TimeCell,
} from "@/components/Tables/InputTable/InputTable.styles";
import {
  TableWrapper,
  ResultHeader,
  TableRow,
  ColumnText,
  PointsColumn,
  ExtraColumn,
  TableBody,
  PointsCell,
  ExtraCell,
} from "../Overview/OverviewForm.styles";

type FastestLapTableProps = {
  pointsVisible: boolean;
  fastestLapFields: FieldArrayWithId<ResultsFormValues, "fastestLap", "id">[];
  getFastestLapDriverOptions: () => {
    label: string;
    value: string;
    secondaryInfo: string;
    avatar: {
      avatarType: "preset" | "upload";
      avatarValue: string;
    };
  }[];
  removeFastestLap: (index: number) => void;
};

const FastestLapTable = ({
  pointsVisible,
  fastestLapFields,
  getFastestLapDriverOptions,
  removeFastestLap,
}: FastestLapTableProps) => {
  return (
    <TableWrapper style={RESULT_TABLE_STYLE}>
      <ResultHeader>
        <TableRow>
          <PComlumn $hasPoints={pointsVisible}>
            <ColumnText>P</ColumnText>
          </PComlumn>
          <DriverColumn $hasPoints={pointsVisible}>
            <ColumnText>Driver</ColumnText>
          </DriverColumn>
          <TimeColumn>
            <ColumnText>Time</ColumnText>
          </TimeColumn>
          {pointsVisible && (
            <PointsColumn>
              <ColumnText>Pts</ColumnText>
            </PointsColumn>
          )}
          <ExtraColumn />
        </TableRow>
      </ResultHeader>
      <TableBody>
        {fastestLapFields.map((field, index) => (
          <TableRow key={field.id}>
            <PCell $hasPoints={pointsVisible}>
              <PText>FL</PText>
            </PCell>
            <DriverCell $hasPoints={pointsVisible}>
              <ProfileSelectInput
                name={`fastestLap.${index}.driverId`}
                type="driver"
                profiles={getFastestLapDriverOptions()}
                placeholder="Select driver..."
              />
            </DriverCell>
            <TimeCell $hasPoints={pointsVisible}>
              <RaceTimeInput
                name={`fastestLap.${index}.time`}
                placeholder="00:00.000"
              />
            </TimeCell>
            {pointsVisible && (
              <PointsCell $hasPoints={pointsVisible}>
                <TextInput
                  type="number"
                  name={`fastestLap.${index}.points`}
                  placeholder="0"
                />
              </PointsCell>
            )}
            <ExtraCell>
              <Button
                size="small"
                color="base"
                rounded
                variant="ghost"
                ariaLabel="remove fastest lap"
                icon={{ left: <RemoveIcon /> }}
                onClick={() => removeFastestLap(index)}
              />
            </ExtraCell>
          </TableRow>
        ))}
      </TableBody>
    </TableWrapper>
  );
};

export default FastestLapTable;

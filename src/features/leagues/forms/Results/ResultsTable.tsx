import Button from "@/components/Button/Button";
import ProfileSelectInput from "@/components/Inputs/ProfileSelectInput/ProfileSelectInput";
import RaceTimeInput from "@/components/Inputs/RaceTimeInput/RaceTimeInput";
import TextInput from "@/components/Inputs/TextInput/TextInput";
import RemoveIcon from "@assets/Icon/Remove.svg?react";
import { RESULT_TABLE_STYLE } from "./Results.util";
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

type ResultsUITableProps = {
  pointsVisible: boolean;
  resultFields: { id: string }[];
  getResultDriverOptionsForRow: (rowIndex: number) => {
    label: string;
    value: string;
    secondaryInfo: string;
    avatar: {
      avatarType: "preset" | "upload";
      avatarValue: string;
    };
  }[];
  removeResult: (index: number) => void;
};

const ResultsUITable = ({
  pointsVisible,
  resultFields,
  getResultDriverOptionsForRow,
  removeResult,
}: ResultsUITableProps) => {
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
          <TimeColumn $hasPoints={pointsVisible}>
            <ColumnText>Time</ColumnText>
          </TimeColumn>
          {pointsVisible && (
            <PointsColumn $hasPoints={pointsVisible}>
              <ColumnText>Pts</ColumnText>
            </PointsColumn>
          )}
          <ExtraColumn />
        </TableRow>
      </ResultHeader>
      <TableBody>
        {resultFields.map((field, index) => (
          <TableRow key={field.id}>
            <PCell $hasPoints={pointsVisible}>
              <PText>{index + 1}</PText>
            </PCell>
            <DriverCell $hasPoints={pointsVisible}>
              <ProfileSelectInput
                name={`results.${index}.driverId`}
                type="driver"
                profiles={getResultDriverOptionsForRow(index)}
                placeholder="Select driver..."
              />
            </DriverCell>
            <TimeCell>
              <RaceTimeInput
                name={`results.${index}.time`}
                placeholder="00:00.000"
              />
            </TimeCell>
            {pointsVisible && (
              <PointsCell $hasPoints={pointsVisible}>
                <TextInput
                  type="number"
                  name={`results.${index}.points`}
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
                ariaLabel="remove row"
                icon={{ left: <RemoveIcon /> }}
                onClick={() => removeResult(index)}
              />
            </ExtraCell>
          </TableRow>
        ))}
      </TableBody>
    </TableWrapper>
  );
};

export default ResultsUITable;

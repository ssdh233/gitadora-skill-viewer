import React from "react";
import styled from "styled-components";
import { FormattedMessage } from "react-intl";

class SkillTable extends React.Component {
  getDiff = (item, type) => (
    <NoWrap>
      {item.diff_value.toFixed(2)}{" "}
      <DiffLabel diff={item.diff}>
        <span>{type === "g" ? `${item.diff}-${item.part}` : item.diff}</span>
        {/* Invisible copies of every label in the same grid cell: the label always
            takes the widest one's space, so the level number doesn't move */}
        {DIFF_LABELS[type === "g" ? "g" : "d"].map(label => (
          <DiffLabelSpacer key={label} aria-hidden="true">
            {label}
          </DiffLabelSpacer>
        ))}
      </DiffLabel>
    </NoWrap>
  );

  render() {
    const { data, rivalData, caption, type, hasComparedSkill, ...rest } = this.props;

    let combinedData = data.map((item, index) => ({
      index: index + 1,
      ...item
    }));

    if (rivalData) {
      rivalData.forEach(rivalItem => {
        let sameItem = combinedData.find(item => {
          return (
            item.name === rivalItem.name &&
            item.diff === rivalItem.diff &&
            item.diff_value === rivalItem.diff_value &&
            item.part === rivalItem.part
          );
        });

        if (sameItem) {
          sameItem.rivalAchieveValue = rivalItem.achive_value;
          sameItem.rivalSkillValue = rivalItem.skill_value;
        } else {
          combinedData.push({ index: "", ...rivalItem });
        }
      });
    }

    return (
      <SkillTableRoot {...rest}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <SkillTableTh />
            <SkillTableTh style={{ textAlign: "left" }}>
              <FormattedMessage id="skill.songName" />
            </SkillTableTh>
            <SkillTableTh>
              <FormattedMessage id="skill.level" />
            </SkillTableTh>
            <SkillTableTh>
              <FormattedMessage id="skill.achieve" />
            </SkillTableTh>
            <SkillTableTh style={{ textAlign: "right" }}>
              <FormattedMessage id="skill.skillPoint" />
            </SkillTableTh>
            {hasComparedSkill && <th />}
          </tr>
        </thead>
        <tbody>
          {combinedData
            .sort((a, b) => b.skill_value - a.skill_value)
            .map(item => (
              <SkillTableTr key={item.name + " " + item.diff} diff={item.diff} isRivalData={!item.index}>
                <SkillTableNoTd>{item.index}</SkillTableNoTd>
                <SkillTableNameTd>{item.name}</SkillTableNameTd>
                <SkillTableTd>{this.getDiff(item, type)}</SkillTableTd>
                <SkillTableTd>
                  {item.achive_value}
                  {item.rivalAchieveValue && (
                    <>
                      <br />
                      <RivalData win={item.skill_value >= item.rivalSkillValue}>{item.rivalAchieveValue}</RivalData>
                    </>
                  )}
                </SkillTableTd>
                <SkillTableSkillTd>
                  {item.skill_value.toFixed(2)}
                  {item.rivalSkillValue && (
                    <>
                      <br />
                      <RivalData win={item.skill_value >= item.rivalSkillValue}>
                        {item.rivalSkillValue.toFixed(2)}
                      </RivalData>
                    </>
                  )}
                </SkillTableSkillTd>
                {hasComparedSkill && <SkillTableCompareTd>{item.compare}</SkillTableCompareTd>}
              </SkillTableTr>
            ))}
        </tbody>
      </SkillTableRoot>
    );
  }
}

const SkillTableRoot = styled.table`
  font-size: 14px;
  margin-top: 10px;
  max-width: 700px;
  border-collapse: separate;
  border-spacing: 0 3px;
  opacity: ${({ theme }) => theme.skill.tableOpacity};

  @media (max-width: 742px) {
    max-width: 500px;
    font-size: 10px;
    border-spacing: 0 2px;
  }

  & > caption {
    font-size: 14px;
    font-weight: bold;
    text-align: left;
    padding: 0 2px 2px;

    @media (max-width: 742px) {
      font-size: 12px;
    }
  }
`;

const SkillTableTh = styled.th`
  color: white;
  background-color: #5882fa;
  height: 24px;
  padding: 0 8px;
  font-weight: bold;
  white-space: nowrap;

  &:first-child {
    border-radius: 4px 0 0 4px;
  }
  &:last-child {
    border-radius: 0 4px 4px 0;
  }

  @media (max-width: 742px) {
    height: 18px;
    padding: 0 4px;
  }
`;

const SkillTableTr = styled.tr`
  color: #1d1d1f;
  height: 28px;
  background-color: ${({ diff, isRivalData, theme }) => {
    if (isRivalData) return "darkgrey";

    return (
      {
        BAS: "#C7E7FF",
        ADV: "#FFFFC7",
        EXT: "#FFC7C7",
        MAS: "#D8BFF8"
      }[diff] + theme.skill.tableBgHexOpacity
    );
  }};

  & > td:first-child {
    border-radius: 3px 0 0 3px;
  }

  @media (max-width: 742px) {
    height: 20px;
  }
`;

const SkillTableTd = styled.td`
  text-align: center;
  padding: 0 10px;
  white-space: nowrap;

  @media (max-width: 742px) {
    padding: 0 4px;
  }
`;

const SkillTableNoTd = styled(SkillTableTd)`
  padding: 0 4px 0 8px;
  font-size: 0.8em;
  color: rgba(0, 0, 0, 0.55);

  @media (max-width: 742px) {
    padding: 0 2px 0 4px;
  }
`;

const SkillTableNameTd = styled(SkillTableTd)`
  width: 100%;
  max-width: 400px;
  text-align: left;
  white-space: normal;
  font-weight: 500;
  padding: 0 5px;

  @media (max-width: 742px) {
    padding: 0 3px;
  }
`;

const SkillTableSkillTd = styled(SkillTableTd)`
  text-align: right;
  font-weight: bold;
  border-radius: 0 3px 3px 0;
`;

const DIFFS = ["BAS", "ADV", "EXT", "MAS"];
const DIFF_LABELS = {
  g: DIFFS.flatMap(diff => [`${diff}-G`, `${diff}-B`]),
  d: DIFFS
};

// The visible label and the spacers share one grid cell
const DiffLabel = styled.span`
  display: inline-grid;
  justify-items: start;
  vertical-align: baseline;
  font-family: "Source Code Pro", verdana;
  font-weight: bold;

  & > * {
    grid-area: 1 / 1;
  }
  color: ${({ diff }) =>
    ({
      BAS: "#1f5fa8",
      ADV: "#8a6d00",
      EXT: "#c0262d",
      MAS: "#7a35b8"
    }[diff] || "inherit")};
`;

// Keeps the level number and its label on one line
const NoWrap = styled.span`
  white-space: nowrap;
`;

const DiffLabelSpacer = styled.span`
  visibility: hidden;
`;

const SkillTableCompareTd = styled.td`
  text-align: left;
  color: ${({ theme }) => theme.main};
  background-color: ${({ theme }) => theme.mainBg};
  font-size: 12px;

  @media (max-width: 742px) {
    font-size: 10px;
  }
`;

const RivalData = styled.span`
  color: ${({ win }) => (win ? "green" : "red")};
`;

export default SkillTable;

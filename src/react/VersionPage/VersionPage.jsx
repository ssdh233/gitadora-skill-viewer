import React from "react";
import styled from "styled-components";
import { Helmet } from "react-helmet";

function VersionPage({ serverInfo }) {
  if (!serverInfo) return null;
  const { appVersion, runtime, commit } = serverInfo;
  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex" />
        <title>Version | Gitadora Skill Viewer</title>
      </Helmet>
      <h2>Version</h2>
      <Table>
        <tbody>
          <tr>
            <th>Version</th>
            <td>{appVersion}</td>
          </tr>
          <tr>
            <th>Runtime</th>
            <td>{runtime}</td>
          </tr>
          <tr>
            <th>Commit</th>
            <td>{commit ? commit.slice(0, 7) : "-"}</td>
          </tr>
        </tbody>
      </Table>
    </>
  );
}

const Table = styled.table`
  border-collapse: collapse;

  th,
  td {
    padding: 4px 16px 4px 0;
    text-align: left;
  }
`;

export default VersionPage;

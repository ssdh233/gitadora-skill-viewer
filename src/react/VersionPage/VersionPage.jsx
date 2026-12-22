import React from "react";
import styled from "styled-components";
import { Helmet } from "react-helmet";

function VersionPage({ serverInfo }) {
  if (!serverInfo) return null;
  const { appVersion, runtime } = serverInfo;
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
            <td>
              {/^[0-9a-f]{7}$/.test(appVersion) ? (
                <a
                  href={`https://github.com/ssdh233/gitadora-skill-viewer/commit/${appVersion}`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {appVersion}
                </a>
              ) : (
                appVersion
              )}
            </td>
          </tr>
          <tr>
            <th>Runtime</th>
            <td>{runtime}</td>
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

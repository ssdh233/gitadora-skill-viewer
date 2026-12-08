import React from "react";
import { useQuery } from "@apollo/react-hooks";
import gql from "graphql-tag";

import VersionPage from "./VersionPage.jsx";

const FETCH_SERVER_INFO = gql`
  {
    serverInfo {
      appVersion
      runtime
      commit
    }
  }
`;

function VersionPageContainer() {
  const { data } = useQuery(FETCH_SERVER_INFO, { fetchPolicy: "cache-and-network" });
  return <VersionPage serverInfo={data && data.serverInfo} />;
}

export default VersionPageContainer;

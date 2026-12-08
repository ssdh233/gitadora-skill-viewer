import React, { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import Select from "@material-ui/core/Select";
import MenuItem from "@material-ui/core/MenuItem";
import { FormattedMessage } from "react-intl";
import FileCopyIcon from "@material-ui/icons/FileCopy";
import IconButton from "@material-ui/core/IconButton";

import { CURRENT_VERSION, CURRENT_VERSION_2, ON_SERVICE_VERSIONS, VERSION_NAME } from "../../constants";
import { Snackbar } from "@material-ui/core";

function BookmarkletScript() {
  const [select, setSelect] = useState(ON_SERVICE_VERSIONS[2]);
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  const latestScript = `javascript:void(!function(d){var s=d.createElement('script');s.type='text/javascript';s.src='//gsv.fun/js/uploaddata_latest.js';d.head.appendChild(s);}(document));`;
  const latestScript2 = `javascript:void(!function(d){var s=d.createElement('script');s.type='text/javascript';s.src='//gsv.fun/js/uploaddata_galaxywave.js';d.head.appendChild(s);}(document));`;
  const versionScript = `javascript:void(!function(d){var s=d.createElement('script');s.type='text/javascript';s.src='//gsv.fun/js/uploaddata_${select}.js';d.head.appendChild(s);}(document));`;

  useEffect(() => {
    if (snackbarOpen) {
      setTimeout(() => {
        setSnackbarOpen(false);
      }, 3000);
    }
  }, [snackbarOpen]);

  return (
    <>
      <DragHint>
        <FormattedMessage id="how.upload.step1.dragHint" values={{ b: content => <b>{content}</b> }} />
      </DragHint>

      <div>
        <FormattedMessage id="how.upload.step1.currentVersion" />
        {" " + VERSION_NAME[CURRENT_VERSION] + " "}
        <Desc>
          <FormattedMessage id="how.upload.step1.currentVersionDesc" />
        </Desc>
      </div>

      <ScriptBox script={latestScript} name="GSV" onCopy={() => setSnackbarOpen(true)} />

      <div>
        {VERSION_NAME[CURRENT_VERSION_2] + " "}
        <Desc>
          <FormattedMessage id="how.upload.step1.secondVersionDesc" />
        </Desc>
      </div>

      <ScriptBox
        script={latestScript2}
        name={"GSV " + VERSION_NAME[CURRENT_VERSION_2]}
        onCopy={() => setSnackbarOpen(true)}
      />

      <OldVersions>
        <summary>
          <FormattedMessage id="how.upload.step1.oldVersion" />
        </summary>
        <div>
          <MuiSelect
            inputProps={{ name: "version" }}
            style={{ marginLeft: 10 }}
            value={select}
            onChange={event => {
              setSelect(event.target.value);
            }}
          >
            {ON_SERVICE_VERSIONS.slice(2).map(version => (
              <MenuItem key={version} value={version}>
                {VERSION_NAME[version]}
              </MenuItem>
            ))}
          </MuiSelect>
        </div>

        <ScriptBox script={versionScript} name={"GSV " + VERSION_NAME[select]} onCopy={() => setSnackbarOpen(true)} />
      </OldVersions>

      <MuiSnackbar
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "center"
        }}
        open={snackbarOpen}
        message={
          <span id="message-id">
            <FormattedMessage id="how.upload.step1.copied" defaultMessage="クリップボードにコピーしました。" />
          </span>
        }
      />
    </>
  );
}

function ScriptBox({ script, name, onCopy }) {
  const linkRef = useRef(null);

  // React warns on javascript: URLs in JSX, so the href is set after mount.
  // Dragging this link to the bookmarks bar registers the script, named after the link text.
  useEffect(() => {
    if (linkRef.current) linkRef.current.setAttribute("href", script);
  }, [script]);

  return (
    <ScriptDiv>
      <span>{script}</span>
      <DragLink ref={linkRef} onClick={event => event.preventDefault()} title={name}>
        {name}
      </DragLink>
      <MuiIconButton
        onClick={() => {
          navigator.clipboard.writeText(script);
          onCopy();
        }}
      >
        <FileCopyIcon fontSize="small" />
      </MuiIconButton>
    </ScriptDiv>
  );
}

const ScriptDiv = styled.div`
  background: ${({ theme }) => theme.index.scriptBg};
  border-radius: 6px;
  font-size: 80%;
  word-break: break-all;
  margin: 16px;
  display: flex;

  > span {
    padding: 16px 0 16px 16px;
  }
`;

const MuiIconButton = styled(IconButton)`
  &&& {
    align-self: center;
    cursor: pointer;
    color: ${({ theme }) => theme.header.button};
  }
`;

const MuiSelect = styled(Select)`
  &&& {
    color: ${({ theme }) => theme.main};
    font-size: 16px;

    @media (max-width: 742px) {
      font-size: 14px;
    }

    > svg {
      color: ${({ theme }) => theme.main};
    }

    ::before {
      border-bottom: 1px solid ${({ theme }) => theme.main};
    }

    ::after {
      border-bottom: 2px solid ${({ theme }) => theme.main};
    }
  }
`;

const MuiSnackbar = styled(Snackbar)`
  & .MuiPaper-root {
    background: ${({ theme }) => theme.index.snackBarBg};
    min-width: unset;
  }
`;

const Desc = styled.span`
  font-size: 14px;

  @media (max-width: 742px) {
    font-size: 12px;
  }
`;

const DragLink = styled.a`
  align-self: center;
  flex-shrink: 0;
  margin-left: 12px;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px dashed ${({ theme }) => theme.link};
  color: ${({ theme }) => theme.link};
  font-size: 12px;
  white-space: nowrap;
  text-decoration: none;
  cursor: grab;

  @media (max-width: 742px) {
    display: none;
  }
`;

const DragHint = styled.p`
  font-size: 14px;

  @media (max-width: 742px) {
    display: none;
  }
`;

const OldVersions = styled.details`
  > summary {
    cursor: pointer;
    color: ${({ theme }) => theme.link};
  }
`;

export default BookmarkletScript;

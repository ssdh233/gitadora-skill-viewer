import React, { useContext, useEffect, useState } from "react";
import styled, { ThemeContext } from "styled-components";
import { FormattedMessage } from "react-intl";
import Dialog from "@material-ui/core/Dialog";
import Button from "@material-ui/core/Button";
import DialogActions from "@material-ui/core/DialogActions";
import DialogContent from "@material-ui/core/DialogContent";
import DialogContentText from "@material-ui/core/DialogContentText";
import DialogTitle from "@material-ui/core/DialogTitle";
import IconButton from "@material-ui/core/IconButton";
import Typography from "@material-ui/core/Typography";
import BrightnessHighIcon from "@material-ui/icons/BrightnessHigh";
import Brightness4Icon from "@material-ui/icons/Brightness4";

import { renderSkillImage, canvasToBlob, loadFonts } from "./shareImage.js";
import ThemeToggleContext from "../ThemeToggleContext.js";

// The page URL without query (?r= / ?c= comparisons aren't part of the share)
function pageUrl() {
  return window.location.origin + window.location.pathname;
}

// Phones and tablets that can hand an image file to the OS share sheet (and
// from there to the X app). Desktop browsers may support it too, but there the
// copy-and-paste flow works better with X on the web.
function canShareImageDirectly() {
  if (typeof navigator === "undefined" || !navigator.share || !navigator.canShare) return false;
  if (!window.matchMedia || !window.matchMedia("(pointer: coarse)").matches) return false;
  try {
    return navigator.canShare({ files: [new File([""], "test.png", { type: "image/png" })] });
  } catch (e) {
    return false;
  }
}

function canCopyImage() {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.clipboard &&
    !!navigator.clipboard.write &&
    typeof window.ClipboardItem !== "undefined"
  );
}

function ShareButtons({ shareText, fileName, imageParams, compareKey = "" }) {
  const [open, setOpen] = useState(false);
  const [directShare, setDirectShare] = useState(false);
  const [image, setImage] = useState(null); // { key, url, blob, file }
  const [error, setError] = useState(false);
  const [copyState, setCopyState] = useState("copying"); // copying | copied | failed

  // The image follows the site's dark / light mode; the dialog's button switches
  // the whole site, like the header's
  const themeContext = useContext(ThemeContext);
  const toggleSiteTheme = useContext(ThemeToggleContext);
  const imageTheme = themeContext && themeContext.key === "dark" ? "dark" : "light";
  // Waits for the label font, but still returns a promise right away (the clipboard write needs one within the click)
  const renderImage = theme => loadFonts().then(() => canvasToBlob(renderSkillImage({ ...imageParams, theme })));

  // Changes when the page shows another player / part / language / theme
  const keyFor = theme =>
    `${fileName}|${imageParams.updateDate}|${shareText}|${imageParams.labels.song}|${imageParams.labels.updatedAt}|${compareKey}|${theme}`;
  const imageKey = keyFor(imageTheme);
  const ready = image && image.key === imageKey ? image : null;

  const keepImage = (key, blob) =>
    setImage({ key, url: URL.createObjectURL(blob), blob, file: new File([blob], fileName, { type: "image/png" }) });

  // Free the previous image's object URL when it is replaced or on unmount
  useEffect(() => () => image && URL.revokeObjectURL(image.url), [image]);

  useEffect(() => {
    setDirectShare(canShareImageDirectly());
  }, []);

  // On phones the image is built in advance: iOS opens the share sheet only
  // right after a tap, so there is no time to draw it in the click handler
  useEffect(() => {
    if (!directShare) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const blob = await renderImage(imageTheme);
        if (!cancelled) keepImage(imageKey, blob);
      } catch (e) {
        // the button then posts text and URL only
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [directShare, imageKey]);

  const openXIntent = () => {
    const params = new URLSearchParams({ text: shareText, url: pageUrl() });
    window.open(`https://twitter.com/intent/tweet?${params}`, "_blank", "noopener");
  };

  const shareOnPhone = async () => {
    if (ready) {
      try {
        await navigator.share({ files: [ready.file], text: `${shareText}\n${pageUrl()}` });
        return;
      } catch (e) {
        // AbortError = the user closed the share sheet
        if (e && e.name === "AbortError") return;
      }
    }
    // No image yet or the share sheet failed: post text and URL only
    openXIntent();
  };

  // Copies the image in the given theme. Called right in a click, which is what
  // allows writing to the clipboard.
  const copyImage = async theme => {
    const key = keyFor(theme);
    const cached = image && image.key === key ? image : null;
    setError(false);
    const blobPromise = cached ? Promise.resolve(cached.blob) : renderImage(theme);
    if (!cached) blobPromise.then(blob => keepImage(key, blob)).catch(() => setError(true));

    if (!canCopyImage()) {
      setCopyState("failed");
      return;
    }
    setCopyState("copying");
    const write = data => navigator.clipboard.write([new window.ClipboardItem({ "image/png": data })]);
    try {
      // A promise is passed so the write starts within the click (Safari requires it)
      await write(blobPromise);
      setCopyState("copied");
    } catch (e) {
      try {
        // Browsers that don't take a promise there: retry with the finished image
        await write(await blobPromise);
        setCopyState("copied");
      } catch (e2) {
        setCopyState("failed");
      }
    }
  };

  // Desktop: copy the image right away, then tell the user to paste it into the post
  const copyOnDesktop = () => {
    setOpen(true);
    copyImage(imageTheme);
  };

  // Switches the site (and so the image) between dark and light, and copies
  // the image in the new theme
  const handleToggleTheme = () => {
    const next = imageTheme === "dark" ? "light" : "dark";
    toggleSiteTheme();
    copyImage(next);
  };

  const handleClick = () => (directShare ? shareOnPhone() : copyOnDesktop());

  const handleOpenX = () => {
    openXIntent();
    setOpen(false);
  };

  return (
    <>
      <ButtonRow>
        <ShareButton onClick={handleClick}>
          <FormattedMessage id="skill.shareOnX" />
        </ShareButton>
      </ButtonRow>

      <MuiDialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle disableTypography>
          <TitleRow>
            <Typography variant="h6" component="h2">
              <FormattedMessage id="skill.shareOnX" />
            </Typography>
            {/* Same button as the header's theme switch */}
            <ThemeIconButton onClick={handleToggleTheme}>
              {imageTheme === "dark" ? <BrightnessHighIcon /> : <Brightness4Icon />}
            </ThemeIconButton>
          </TitleRow>
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {copyState === "copying" && <FormattedMessage id="skill.shareDialogCopying" />}
            {copyState === "copied" && <FormattedMessage id="skill.shareDialogCopied" />}
            {copyState === "failed" && <FormattedMessage id="skill.shareDialogNoCopy" />}
          </DialogContentText>
          {error && <FormattedMessage id="skill.shareImageError" />}
          {ready && <PreviewImage src={ready.url} alt={fileName} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="primary">
            <FormattedMessage id="skill.shareDialogCancel" />
          </Button>
          {copyState === "failed" && ready && (
            <Button component="a" href={ready.url} download={fileName} color="primary">
              <FormattedMessage id="skill.shareDialogSave" />
            </Button>
          )}
          <Button onClick={handleOpenX} disabled={copyState === "copying"} color="primary">
            <FormattedMessage id="skill.shareDialogOpenX" />
          </Button>
        </DialogActions>
      </MuiDialog>
    </>
  );
}

const ButtonRow = styled.div`
  display: flex;
  gap: 8px;
  /* Bottom-aligned with the profile table, whose bottom margin is also 10px */
  margin: 0 0 10px;
`;

const ShareButton = styled.button`
  opacity: ${({ theme }) => theme.skill.saveButtonOpacity};
  font-size: 14px;
  cursor: pointer;

  @media (max-width: 742px) {
    font-size: 12px;
  }
`;

const TitleRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const PreviewImage = styled.img`
  display: block;
  width: 100%;
  height: auto;
  margin-top: 8px;
`;

const MuiDialog = styled(Dialog)`
  & .MuiPaper-root {
    background-color: ${({ theme }) => theme.mainBg};
  }

  & .MuiTypography-root,
  & .MuiDialogContent-root {
    color: ${({ theme }) => theme.main};
  }

  & .MuiButtonBase-root {
    color: ${({ theme }) => theme.link};
  }
`;

const ThemeIconButton = styled(IconButton)`
  &&& {
    color: ${({ theme }) => theme.header.button};
    margin: -8px -12px -8px 0;
  }
`;

export default ShareButtons;

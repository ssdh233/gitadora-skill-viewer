// Embeds a string in an inline <script> as a JS string literal. Translations can contain
// quotes, backticks or backslashes, so they must be escaped or JSON.parse fails in the client.
const toScriptString = str => JSON.stringify(str).replace(/</g, "\\u003c");

// tags every page needs in <head>, whether it is server-rendered or not
const commonHead = ({ bundlePath, googleSiteVerfication }) => `
    <link rel="preload" href="https://unpkg.com/react-table@6.8.6/react-table.css" as="style">
    <link rel="preload" href="${bundlePath}" as="script" />
    <link rel="stylesheet" href="https://unpkg.com/react-table@6.8.6/react-table.css" />
    <link rel="stylesheet" type="text/css" href="//fonts.googleapis.com/css?family=Andada|Source+Code+Pro:700" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="google-site-verification" content="${googleSiteVerfication}" />
    <script type='text/javascript' src="//cdn.jsdelivr.net/jquery/3.1.1/jquery.min.js" defer></script>
    <script type='text/javascript' src="/js/google_analytics.js" defer></script>`;

const htmlTemplate = ({
  helmet,
  content,
  appString,
  bundlePath,
  googleSiteVerfication,
  client,
  styleTags,
  cssForMui
}) => {
  return `
<!doctype html>
<html ${helmet.htmlAttributes.toString()}>
  <head>
    ${commonHead({ bundlePath, googleSiteVerfication })}
    ${helmet.title.toString()}
    ${helmet.meta.toString()}
    ${helmet.link.toString()}
    ${helmet.style.toString()}
    ${styleTags}
    <style id="jss-server-side">${cssForMui}</style>
  </head>
  <body>
    <div id="app">${content}</div>
    <script>
      window.App=${toScriptString(appString)};
      window.__APOLLO_STATE__ = ${JSON.stringify(client.extract())};
    </script>
    <script src="${bundlePath}" type="text/javascript"></script>
  </body>
</html>
`;
};

// Page for routes that are not server-rendered: the client renders everything.
// Body colors are set here so the page is not white before the bundle runs in dark mode;
// the styles react-helmet adds later come after this tag and win.
export const shellTemplate = ({ appString, bundlePath, googleSiteVerfication, bodyColor, bodyBg }) => {
  return `
<!doctype html>
<html>
  <head>
    ${commonHead({ bundlePath, googleSiteVerfication })}
    <title>Gitadora Skill Viewer</title>
    <meta name="robots" content="noindex" />
    <style>body { margin: 0; color: ${bodyColor}; background: ${bodyBg}; }</style>
  </head>
  <body>
    <div id="app"></div>
    <script>
      window.App=${toScriptString(appString)};
      window.__APOLLO_STATE__ = {};
    </script>
    <script src="${bundlePath}" type="text/javascript"></script>
  </body>
</html>
`;
};

export default htmlTemplate;

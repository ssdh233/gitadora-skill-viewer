import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import { IntlProvider } from "react-intl";
import flatten from "flat";
import { Helmet } from "react-helmet";
import { ServerStyleSheets as MuiServerStyleSheets } from "@material-ui/styles";
import { ApolloProvider } from "@apollo/react-common";
import { InMemoryCache } from "apollo-cache-inmemory";
import { HttpLink } from "apollo-link-http";
import { ApolloClient } from "apollo-client";
import { getDataFromTree } from "@apollo/react-ssr";
import fetch from "node-fetch";
import { ServerStyleSheet } from "styled-components";
import { DOMParser } from "xmldom";

import jaMessages from "../locales/ja/common.json";
import zhMessages from "../locales/zh/common.json";
import zhTwMessages from "../locales/zh-tw/common.json";
import enMessages from "../locales/en/common.json";
import koMessages from "../locales/ko/common.json";

import htmlTemplate, { shellTemplate } from "./views/htmlTemplate";
import App from "./react/App.jsx";
import pageCache from "./modules/pageCache";
import theme from "./theme.js";
import { CURRENT_VERSION } from "./constants";

// for polyfilling https://github.com/formatjs/react-intl/blob/master/docs/Getting-Started.md#domparser
global.DOMParser = DOMParser;

const bundleFileName = readBundleFileNameFromManifest();

function readBundleFileNameFromManifest() {
  let bundleFileName;
  try {
    let stats = JSON.parse(
      require("fs")
        .readFileSync("./src/public/js/manifest.json")
        .toString()
    );
    bundleFileName = stats["bundle.js"];
  } catch (e) {
    console.error("Failes to load stats file", e);
  }
  return bundleFileName;
}

const messages = {
  ja: flatten(jaMessages),
  zh: flatten(zhMessages),
  "zh-tw": flatten(zhTwMessages),
  en: flatten(enMessages),
  ko: flatten(koMessages)
};

// Only pages meant for search engines are server-rendered: the top page and the
// kasegi pages of the current version. Rendering the rest (skill pages, lists, old
// versions) cost a lot of CPU, mostly for crawlers; the client renders them instead.
const SSR_PATHS = [
  /^\/(en|ja|zh-tw|zh|ko)\/?$/,
  new RegExp(`^/(en|ja|zh-tw|zh|ko)/${CURRENT_VERSION}/kasegi/[dg]/\\d+/?$`)
];

function shouldRenderOnServer(req) {
  return SSR_PATHS.some(path => path.test(req.path));
}

function bundlePath() {
  return process.env.NODE_ENV === "development" ? "http://localhost:8000/js/bundle.js" : `/js/${bundleFileName}`;
}

const reactRoute = (req, res) => {
  if (req.get("Host") === "gitadora-skill-viewer.herokuapp.com" && process.env.DOMAIN_REDIRECT === "true") {
    res.redirect(301, `http://gsv.fun${req.url}`);
  } else {
    // set current language to cookie
    const locale = req.params.locale;
    res.cookie("locale", locale);

    const initialThemeKey = req.cookies.gsv_theme;

    if (!shouldRenderOnServer(req)) {
      const pageTheme = theme[initialThemeKey] || theme.default;
      res.send(
        shellTemplate({
          googleSiteVerfication: process.env.GOOGLE_SITE_VERIFICATION,
          appString: JSON.stringify({ locale, messages: messages[locale], initialThemeKey, ssr: false }),
          bundlePath: bundlePath(),
          bodyColor: pageTheme.main || "inherit",
          bodyBg: pageTheme.mainBg
        })
      );
      return;
    }

    const cacheKey = pageCache.cacheKey(req);
    const cachedHtml = cacheKey && pageCache.get(cacheKey);
    if (cachedHtml) {
      res.set("X-Page-Cache", "HIT");
      res.send(cachedHtml);
      return;
    }

    // for mui components
    const client = new ApolloClient({
      ssrMode: true,
      cache: new InMemoryCache(),
      link: new HttpLink({
        uri: `${process.env.APP_URL}/graphql`,
        fetch
      })
    });
    const sheet = new ServerStyleSheet();
    const muiSheet = new MuiServerStyleSheets();
    let Temp = sheet.collectStyles(
      muiSheet.collect(
        <ApolloProvider client={client}>
          <IntlProvider locale={locale} messages={messages[locale]}>
            <StaticRouter location={req.url} context={{}}>
              <App initialThemeKey={initialThemeKey} />
            </StaticRouter>
          </IntlProvider>
        </ApolloProvider>
      )
    );

    getDataFromTree(Temp).then(() => {
      const renderedString = renderToString(Temp);

      // for styled component
      const styleTags = sheet.getStyleTags(); // or sheet.getStyleElement();
      // for mui
      const cssForMui = muiSheet.toString();
      // for i18n
      const appString = JSON.stringify({
        locale,
        messages: messages[locale],
        initialThemeKey,
        ssr: true
      });
      // for SEO
      const helmet = Helmet.renderStatic();

      const html = htmlTemplate({
        googleSiteVerfication: process.env.GOOGLE_SITE_VERIFICATION,
        helmet,
        content: renderedString,
        appString,
        bundlePath: bundlePath(),
        client,
        styleTags,
        cssForMui
      });
      if (cacheKey) {
        if (pageCache.shouldStore(req, client.extract())) pageCache.set(cacheKey, html);
        res.set("X-Page-Cache", "MISS");
      }
      res.send(html);
    });
  }
};

export default reactRoute;

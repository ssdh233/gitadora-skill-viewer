import $ from "jquery";
import "regenerator-runtime/runtime";
import * as Sentry from "@sentry/react";
import { Integrations } from "@sentry/tracing";

import { APP_VERSION, NO_EAM_PATH_VERSIONS } from "../constants";

// eslint-disable-next-line
async function main(TARGET_DOMAIN, SCRIPT_DOMAIN, VERSION) {
  console.log(`Running script ${APP_VERSION}`);

  // Must run before the first await: document.currentScript is only set while
  // the script is being evaluated.
  const legacyScriptFile = getLegacyScriptFile();

  Sentry.init({
    dsn: "https://6d26c7e100a84ae2ae01f54719c5ca19@o912155.ingest.sentry.io/5848955",
    integrations: [new Integrations.BrowserTracing()],

    // Set tracesSampleRate to 1.0 to capture 100%
    // of transactions for performance monitoring.
    // We recommend adjusting this value in production
    tracesSampleRate: 0.1,
    environment: "production"
  });

  var skill_data = {};

  try {
    if (window.location.hostname != "p.eagate.573.jp") {
      alert(
        "コナミ様のサイト(http://p.eagate.573.jp/)で行ってください。\n\n请在Konami的官方网站(http://p.eagate.573.jp/)上点击书签。\n\nPlease make sure you are on Konami official site(http://p.eagate.573.jp/)."
      );
      return;
    }

    if (legacyScriptFile) {
      // Old bookmarklets load this script from herokuapp.com, which will go
      // away. Offer the new bookmarklet to copy, then upload as usual.
      await showLegacyBookmarkletDialog(legacyScriptFile);
    }

    // get profile data
    const [profileData] = await Promise.all([getProfileData()]);

    console.log("profileData", profileData);

    if (!profileData.cardNumber) {
      alert(
        "プレイヤーデータ取得できません。ログインした状態でもう一度試してみてください。\n\n无法取得玩家数据，请检查您是否已经登录。\n\nFailed to fetch player data. Please log in."
      );

      return;
    }

    var SKILL_URLS = [
      `//p.eagate.573.jp/game/gfdm/gitadora_${VERSION}/p${
        NO_EAM_PATH_VERSIONS.includes(VERSION) ? "/eam" : ""
      }/playdata/skill.html?gtype=gf&stype=0`,
      `//p.eagate.573.jp/game/gfdm/gitadora_${VERSION}/p${
        NO_EAM_PATH_VERSIONS.includes(VERSION) ? "/eam" : ""
      }/playdata/skill.html?gtype=gf&stype=1`,
      `//p.eagate.573.jp/game/gfdm/gitadora_${VERSION}/p${
        NO_EAM_PATH_VERSIONS.includes(VERSION) ? "/eam" : ""
      }/playdata/skill.html?gtype=dm&stype=0`,
      `//p.eagate.573.jp/game/gfdm/gitadora_${VERSION}/p${
        NO_EAM_PATH_VERSIONS.includes(VERSION) ? "/eam" : ""
      }/playdata/skill.html?gtype=dm&stype=1`
    ];
    var SKILL_LABEL = ["guitar_other", "guitar_hot", "drum_other", "drum_hot"];

    await Promise.all([0, 1, 2, 3].map(index => getSkillData(SKILL_URLS[index], SKILL_LABEL[index])));

    let uploadRes = await $.ajax({
      url: `${SCRIPT_DOMAIN}/graphql`,
      error: handleAjaxError(`${SCRIPT_DOMAIN}/graphql`),
      method: "POST",
      contentType: "application/json",
      data: JSON.stringify({
        query: `
        mutation Upload($version: Version, $data: UserInput) {
          upload(version: $version, data: $data)
        }
      `,
        variables: {
          version: VERSION,
          data: {
            ...profileData,
            guitarSkill: {
              hot: skill_data["guitar_hot"],
              other: skill_data["guitar_other"]
            },
            drumSkill: {
              hot: skill_data["drum_hot"],
              other: skill_data["drum_other"]
            },
            updateDate: getDate()
          }
        }
      })
    });

    if (uploadRes.errors) {
      postError(uploadRes.errors);
    } else {
      window.location = `${TARGET_DOMAIN}/${VERSION}/${uploadRes.data.upload}/g?setLocalStorage=${uploadRes.data.upload}`;
    }
  } catch (error) {
    // unhandled eror
    postError(error);
  }

  // for passing parameters
  async function getSkillData(url, label) {
    await $.ajax({
      url: url,
      error: handleAjaxError(url),
      success: function(html) {
        var doc = document.implementation.createHTMLDocument("html");
        doc.documentElement.innerHTML = html;

        var skill_table = $(doc).find(".skill_table_tb");
        var lines = skill_table
          .children()
          .eq(1)
          .children();

        var skill_data_per_page = [];
        var skill_point = 0;
        for (var i = 0; i < 25; i++) {
          try {
            var current_line = lines.eq(i);
            var name = current_line
              .find("a.text_link")
              .eq(0)
              .text();
            // part: G, B, D
            var part = current_line
              .find("div.music_seq_box > div")
              .eq(0)
              .attr("class")
              .substring(14, 15);
            // diff: BAS, ADV, EXT, MAS
            var diff = current_line
              .find("div.music_seq_box > div")
              .eq(1)
              .attr("class")
              .substring(14, 17);

            var skill_value = current_line.find("td.skill_cell").text();
            skill_value = skill_value.substring(0, skill_value.length - 8).trim();
            var achive_value = current_line
              .find("td.achive_cell")
              .text()
              .trim();
            var diff_value = current_line
              .find("td.diff_cell")
              .text()
              .trim();

            skill_data_per_page.push({
              name: name,
              part: part,
              diff: diff,
              skill_value: skill_value,
              achive_value: achive_value,
              diff_value: diff_value
            });
            skill_point += parseFloat(skill_value);
          } catch (error) {
            // when the form is not fully filled, ignore error
            break;
          }
        }
        skill_data[label] = {
          point: skill_point.toFixed(2),
          data: skill_data_per_page
        };
      }
    });
  }

  async function getProfileData() {
    var PROFILE_URL = `//p.eagate.573.jp/game/gfdm/gitadora_${VERSION}/p${
      NO_EAM_PATH_VERSIONS.includes(VERSION) ? "/eam" : ""
    }/playdata/profile.html`;

    let profileData = {};
    let resHtml = await $.ajax({
      url: PROFILE_URL,
      error: handleAjaxError(PROFILE_URL)
    });

    var doc = document.implementation.createHTMLDocument("html");
    doc.documentElement.innerHTML = resHtml;

    var playerName = $(doc)
      .find(".profile_name_frame")
      .text();

    var cardNumber = "";
    var gitadoraId = "";

    if (VERSION === "matixx" || VERSION === "tbre") {
      cardNumber = $(doc)
        .find(".common_frame_date")
        .text()
        .substring(10, 26);
    } else {
      cardNumber = $(doc)
        .find("#contents > .maincont > h2")
        .text()
        .match(/[a-zA-Z0-9]+/);
      cardNumber = cardNumber && cardNumber[0];

      gitadoraId = $(doc)
        .find("div.common_frame_date")
        .text()
        .trim();
    }

    profileData.playerName = playerName;
    profileData.cardNumber = cardNumber;
    profileData.gitadoraId = gitadoraId;

    return profileData;
  }

  async function postError(error) {
    if (!error) return;
    console.error(error);

    let errorStr = JSON.stringify(error);
    await $.ajax({
      url: `${SCRIPT_DOMAIN}/graphql`,
      method: "POST",
      contentType: "application/json",
      data: JSON.stringify({
        query: `
        mutation PostError($version: Version, $error: String, $date: String, $userAgent: String) {
          postError(version: $version, error: $error, date: $date, userAgent: $userAgent)
        }
      `,
        variables: {
          version: VERSION,
          error: errorStr,
          date: getDate(),
          userAgent: window.navigator.userAgent
        }
      }),
      error: () => {
        alert(
          `[failed to report error]\nエラーが発生しました。\n出了点问题。\nYou got an error.\n\n[error message]\n${errorStr}`
        );
      },
      success: () => {
        alert(
          `[error reported]\nエラーが発生しました。\n出了点问题。\nYou got an error.\n\n[error message]\n${errorStr}`
        );
      }
    });
  }

  function handleAjaxError(url) {
    return function(request, status) {
      console.error(`${request.responseText}\n\nstatus: ${status}`);
      postError(`${url}\n\n${request.responseText}\n\nstatus: ${status}`);
    };
  }
}

const LEGACY_SCRIPT_HOST = "//gitadora-skill-viewer.herokuapp.com/js/";

// Returns the script file name (e.g. "uploaddata_latest.js") when this script
// was loaded by an old bookmarklet from herokuapp.com, otherwise null.
function getLegacyScriptFile() {
  const current = document.currentScript && document.currentScript.src;
  const src =
    current && current.includes(LEGACY_SCRIPT_HOST)
      ? current
      : (document.querySelector(`script[src*="${LEGACY_SCRIPT_HOST}"]`) || {}).src;
  if (!src) return null;
  const match = src.match(/\/js\/(uploaddata_[\w]+\.js)/);
  return match ? match[1] : "uploaddata_latest.js";
}

const LEGACY_DIALOG_TEXT = {
  ja: {
    title: "ブックマークレットの更新",
    message:
      "このブックマークレットは古いため、近いうちに使えなくなります。下のスクリプトをコピーして、ブックマークの URL を置き換えてください。\n\n「閉じる」を押すと、今回のアップロードはこのまま続きます。",
    copy: "コピー",
    close: "閉じる",
    copied: "クリップボードにコピーしました。",
    copyFailed: "コピーできませんでした。手動でコピーしてください。"
  },
  zh: {
    title: "更新书签",
    message:
      "您的书签已过时，近期将无法使用。请复制下面的脚本，替换书签的网址。\n\n点击「关闭」后，本次上传将照常继续。",
    copy: "复制",
    close: "关闭",
    copied: "已复制到剪贴板。",
    copyFailed: "复制失败，请手动复制。"
  },
  en: {
    title: "Update your bookmarklet",
    message:
      'Your bookmarklet is outdated and will stop working soon. Copy the script below and replace your bookmark\'s URL with it.\n\nPress "Close" to continue this upload as usual.',
    copy: "Copy",
    close: "Close",
    copied: "Copied to clipboard.",
    copyFailed: "Copy failed. Please copy it manually."
  },
  ko: {
    title: "북마클릿 업데이트",
    message:
      "북마클릿이 오래되어 곧 사용할 수 없게 됩니다. 아래 스크립트를 복사해서 북마크의 URL을 바꿔 주세요.\n\n「닫기」를 누르면 이번 업로드는 그대로 계속됩니다.",
    copy: "복사",
    close: "닫기",
    copied: "클립보드에 복사했습니다.",
    copyFailed: "복사하지 못했습니다. 직접 복사해 주세요."
  }
};

const LEGACY_DIALOG_LANGUAGES = [
  ["ja", "日本語"],
  ["zh", "中文"],
  ["en", "English"],
  ["ko", "한국어"]
];

// Picks ja / zh / en / ko from the browser's language settings (English if none match).
function getBrowserLanguage() {
  const languages = (navigator.languages && navigator.languages.length && navigator.languages) || [
    navigator.language || ""
  ];
  for (const language of languages) {
    const code = String(language)
      .toLowerCase()
      .split("-")[0];
    if (LEGACY_DIALOG_TEXT[code]) return code;
  }
  return "en";
}

// Colors and fonts of gsv.fun (src/theme.js, default theme), inlined because
// this runs on the e-amusement page.
const GSV_STYLE = {
  font: "verdana, sans-serif",
  titleFont: "Andada, Georgia, serif",
  text: "#1f1f1f",
  subHeaderBg: "#313131",
  scriptBg: "#e3e3e3",
  link: "#0000EE",
  error: "#c62828"
};

// Material "FileCopy" icon, as used next to the scripts on gsv.fun.
const COPY_ICON_PATH =
  "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z";

// Shows a dialog on the page with the new bookmarklet, a copy button and a
// link to the top page. Resolves when the dialog is closed.
function showLegacyBookmarkletDialog(scriptFile) {
  const bookmarklet = `javascript:void(!function(d){var s=d.createElement('script');s.type='text/javascript';s.src='//gsv.fun/js/${scriptFile}';d.head.appendChild(s);}(document));`;
  const S = GSV_STYLE;
  // Reset what the host page's CSS may set on our elements.
  const BASE = `margin:0;padding:0;border:0;box-sizing:border-box;font-family:${S.font};color:${S.text};letter-spacing:normal;text-transform:none;`;

  return new Promise(resolve => {
    let language = getBrowserLanguage();
    let copyResult = null; // null | "copied" | "copyFailed"

    const overlay = el(
      "div",
      "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;"
    );
    const box = el(
      "div",
      "background:#fff;width:min(560px,94vw);max-height:90vh;overflow:auto;padding:8px 12px 12px;font-size:14px;line-height:1.5;text-align:left;box-shadow:0 8px 24px rgba(0,0,0,0.3);"
    );

    // Header like gsv.fun: site title on the left, languages on the right,
    // 2px line below.
    const header = el(
      "div",
      "display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:4px 12px;padding-bottom:4px;margin-bottom:10px;border-bottom:2px solid #000;"
    );
    const siteTitle = el("div", `font-family:${S.titleFont};font-size:22px;font-weight:bold;line-height:1.2;`);
    siteTitle.textContent = "Gitadora Skill Viewer";
    const languageBar = el("div", "display:flex;flex-wrap:wrap;gap:2px 10px;font-size:13px;");
    const languageButtons = LEGACY_DIALOG_LANGUAGES.map(([code, label]) => {
      const button = el("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        language = code;
        render();
      });
      languageBar.append(button);
      return [code, button];
    });
    header.append(siteTitle, languageBar);

    // Section bar like the collapsible headers on the top page.
    const sectionTitle = el(
      "div",
      `background:${S.subHeaderBg};color:#fff;font-weight:bold;font-size:16px;height:32px;line-height:32px;padding:0 6px;margin-bottom:10px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;`
    );

    const message = el("div", "white-space:pre-line;margin-bottom:4px;");

    // Script box like the ones under "How to use".
    const scriptBox = el(
      "div",
      `display:flex;align-items:center;background:${S.scriptBg};border-radius:6px;margin:12px 0 4px;`
    );
    const textarea = el(
      "textarea",
      "display:block;flex:1;min-width:0;height:72px;padding:12px 0 12px 12px;background:transparent;font-size:11px;font-family:inherit;line-height:1.5;resize:none;outline:none;word-break:break-all;overflow:auto;"
    );
    textarea.readOnly = true;
    textarea.value = bookmarklet;
    textarea.addEventListener("focus", () => textarea.select());
    const copyButton = el(
      "button",
      "flex:none;display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0 4px;border-radius:50%;background:transparent;cursor:pointer;"
    );
    copyButton.type = "button";
    copyButton.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="display:block;fill:${S.text}"><path d="${COPY_ICON_PATH}"></path></svg>`;
    copyButton.addEventListener("mouseenter", () => (copyButton.style.background = "rgba(0,0,0,0.06)"));
    copyButton.addEventListener("mouseleave", () => (copyButton.style.background = "transparent"));
    copyButton.addEventListener("click", async () => {
      copyResult = (await copyText(textarea)) ? "copied" : "copyFailed";
      render();
    });
    scriptBox.append(textarea, copyButton);

    const status = el("div", "min-height:1.5em;font-size:13px;margin-bottom:8px;");

    const footer = el("div", "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;");
    const homeLink = el("a", `color:${S.link};text-decoration:underline;`);
    homeLink.target = "_blank";
    homeLink.rel = "noopener";
    homeLink.textContent = "gsv.fun";
    const closeButton = el(
      "button",
      `background:${S.subHeaderBg};color:#fff;font-weight:bold;font-size:14px;padding:8px 20px;border-radius:4px;cursor:pointer;`
    );
    closeButton.type = "button";
    closeButton.addEventListener("click", () => {
      overlay.remove();
      resolve();
    });
    footer.append(homeLink, closeButton);

    box.append(header, sectionTitle, message, scriptBox, status, footer);
    overlay.append(box);
    render();
    document.body.append(overlay);
    // Show the whole script without scrolling (it wraps to more lines on phones).
    textarea.style.height = `${textarea.scrollHeight}px`;

    function render() {
      const text = LEGACY_DIALOG_TEXT[language];
      box.lang = language;
      sectionTitle.textContent = text.title;
      message.textContent = text.message;
      homeLink.href = `https://gsv.fun/${language}`;
      copyButton.title = text.copy;
      copyButton.setAttribute("aria-label", text.copy);
      closeButton.textContent = text.close;
      status.textContent = copyResult ? text[copyResult] : "";
      status.style.color = copyResult === "copyFailed" ? S.error : S.text;
      languageButtons.forEach(([code, button]) => {
        const active = code === language;
        button.style.cssText = `${BASE}background:transparent;cursor:pointer;font-size:13px;line-height:1.5;${
          active ? "font-weight:bold;text-decoration:none;" : `color:${S.link};text-decoration:underline;`
        }`;
      });
    }
  });

  function el(tag, css = "") {
    const node = document.createElement(tag);
    node.style.cssText = BASE + css;
    return node;
  }

  async function copyText(textarea) {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textarea.value);
        return true;
      }
    } catch (e) {
      // fall through to execCommand
    }
    try {
      return document.execCommand("copy");
    } catch (e) {
      return false;
    }
  }
}

function getDate() {
  var date = new Date();
  var mm = date.getMinutes();
  var hh = date.getHours();
  var DD = date.getDate();
  var MM = date.getMonth() + 1;
  var YYYY = date.getFullYear();

  if (mm < 10) {
    mm = `0${mm}`;
  }

  if (hh < 10) {
    hh = `0${hh}`;
  }

  if (DD < 10) {
    DD = `0${DD}`;
  }

  if (MM < 10) {
    MM = `0${MM}`;
  }

  return `${YYYY}/${MM}/${DD} ${hh}:${mm}`;
}

export default main;

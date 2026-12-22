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
    message:
      "このブックマークレットは古いため、近いうちに使えなくなります。下のスクリプトをコピーして、ブックマークの URL を置き換えてください。\n\n「閉じる」を押すと、今回のアップロードはこのまま続きます。",
    copy: "コピー",
    close: "閉じる",
    copied: "コピーしました",
    copyFailed: "コピーできませんでした。手動でコピーしてください"
  },
  zh: {
    message:
      "您的书签已过时，近期将无法使用。请复制下面的脚本，替换书签的网址。\n\n点击「关闭」后，本次上传将照常继续。",
    copy: "复制",
    close: "关闭",
    copied: "已复制",
    copyFailed: "复制失败，请手动复制"
  },
  en: {
    message:
      'Your bookmarklet is outdated and will stop working soon. Copy the script below and replace your bookmark\'s URL with it.\n\nPress "Close" to continue this upload as usual.',
    copy: "Copy",
    close: "Close",
    copied: "Copied",
    copyFailed: "Copy failed. Please copy it manually."
  },
  ko: {
    message:
      "북마클릿이 오래되어 곧 사용할 수 없게 됩니다. 아래 스크립트를 복사해서 북마크의 URL을 바꿔 주세요.\n\n「닫기」를 누르면 이번 업로드는 그대로 계속됩니다.",
    copy: "복사",
    close: "닫기",
    copied: "복사했습니다",
    copyFailed: "복사하지 못했습니다. 직접 복사해 주세요"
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

// Shows a dialog on the page with the new bookmarklet, a copy button and a
// link to the top page. Resolves when the dialog is closed.
function showLegacyBookmarkletDialog(scriptFile) {
  const bookmarklet = `javascript:void(!function(d){var s=d.createElement('script');s.type='text/javascript';s.src='//gsv.fun/js/${scriptFile}';d.head.appendChild(s);}(document));`;

  return new Promise(resolve => {
    let language = getBrowserLanguage();
    let copyResult = null; // null | "copied" | "copyFailed"

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;font-family:sans-serif;";

    const box = document.createElement("div");
    box.style.cssText =
      "background:#fff;color:#222;width:min(480px,92vw);max-height:90vh;overflow:auto;padding:16px;border-radius:8px;box-sizing:border-box;font-size:14px;line-height:1.5;text-align:left;";

    const languageBar = document.createElement("div");
    languageBar.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;margin-bottom:8px;";
    const languageButtons = LEGACY_DIALOG_LANGUAGES.map(([code, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        language = code;
        render();
      });
      languageBar.append(button);
      return [code, button];
    });

    const message = document.createElement("div");
    message.style.cssText = "margin-bottom:12px;white-space:pre-line;";

    const textarea = document.createElement("textarea");
    textarea.readOnly = true;
    textarea.value = bookmarklet;
    textarea.style.cssText =
      "display:block;width:100%;height:80px;box-sizing:border-box;font-family:monospace;font-size:12px;margin-bottom:8px;";

    const homeLink = document.createElement("a");
    homeLink.target = "_blank";
    homeLink.rel = "noopener";
    homeLink.textContent = "https://gsv.fun";
    homeLink.style.cssText = "display:inline-block;color:#1976d2;margin-bottom:8px;";

    const status = document.createElement("div");
    status.style.cssText = "min-height:1.5em;margin-bottom:8px;";

    const buttons = document.createElement("div");
    buttons.style.cssText = "display:flex;gap:8px;justify-content:flex-end;";

    const copyButton = makeButton(true);
    const closeButton = makeButton(false);

    copyButton.addEventListener("click", async () => {
      copyResult = (await copyText(textarea)) ? "copied" : "copyFailed";
      render();
    });
    closeButton.addEventListener("click", () => {
      overlay.remove();
      resolve();
    });

    buttons.append(copyButton, closeButton);
    box.append(languageBar, message, textarea, homeLink, status, buttons);
    overlay.append(box);
    render();
    document.body.append(overlay);

    function render() {
      const text = LEGACY_DIALOG_TEXT[language];
      message.textContent = text.message;
      homeLink.href = `https://gsv.fun/${language}`;
      copyButton.textContent = text.copy;
      closeButton.textContent = text.close;
      status.textContent = copyResult ? text[copyResult] : "";
      status.style.color = copyResult === "copyFailed" ? "#c62828" : "#2e7d32";
      languageButtons.forEach(([code, button]) => {
        const active = code === language;
        button.style.cssText = `padding:2px 8px;font-size:12px;border-radius:4px;cursor:pointer;border:1px solid #1976d2;${
          active ? "background:#1976d2;color:#fff;" : "background:#fff;color:#1976d2;"
        }`;
      });
    }
  });

  function makeButton(primary) {
    const button = document.createElement("button");
    button.type = "button";
    button.style.cssText = `padding:8px 12px;font-size:14px;border-radius:4px;cursor:pointer;border:1px solid #1976d2;${
      primary ? "background:#1976d2;color:#fff;" : "background:#fff;color:#1976d2;"
    }`;
    return button;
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

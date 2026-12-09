// Draws a skill table as one share-friendly image (HOT and OTHER side by side)
// on a canvas, in the browser. Same look as the skill page (black background,
// blue header, pastel rows per difficulty, skill colors), tuned to be readable
// on a phone. Kept free of React so it can be reused, e.g. for OGP images later.

const WIDTH = 1000;
const SCALE = 2; // drawn at 2x so text stays sharp after X recompresses it
const PADDING = 20;
const COLUMN_GAP = 16;
const HEADER_HEIGHT = 100;
const CAPTION_HEIGHT = 30;
const TH_HEIGHT = 26;
const ROW_HEIGHT = 26;
const ROW_GAP = 3;
const MAX_ROWS = 25;
const COMPARE_WIDTH = 46;

const DIFFS = ["BAS", "ADV", "EXT", "MAS"];
const DEFAULT_LABELS = { song: "SONG", level: "LEVEL", achieve: "ACHIEVE", skill: "SKILL" };

// The page's version heading uses Andada
const TITLE_FONT_FAMILY = 'Andada, Georgia, "Times New Roman", serif';

// Exactly the page's font: only verdana (MainContainer in App.jsx), so the
// characters verdana lacks (Japanese...) fall back to the same font as on the
// page. Listing a Japanese font here would pick a different one (Yu Gothic UI
// on Windows, whose kana are narrower than the page's).
const font = (size, weight = 400) => `${weight} ${size}px verdana`;
// Difficulty labels (MAS, EXT-G...), like the page. Loaded from Google Fonts in
// htmlTemplate.js; see loadFonts().
const LABEL_FONT = "Source Code Pro";
const labelFont = size => `700 ${size}px "${LABEL_FONT}", verdana`;

/**
 * Resolves once the web font the image uses is ready, or after a short wait,
 * so a slow or blocked font never stops the image (the fallback is used).
 */
export function loadFonts() {
  if (typeof document === "undefined" || !document.fonts || !document.fonts.load) return Promise.resolve();
  const load = document.fonts.load(`700 10px "${LABEL_FONT}"`).catch(() => {});
  return Promise.race([load, new Promise(resolve => setTimeout(resolve, 1500))]);
}

// Page background and the text drawn on it, per site theme. Everything inside
// the tables is the same in both.
const PALETTES = {
  // same background as the site in dark mode
  dark: { background: "#1f1f1f", heading: "#ffffff", footer: "#aaaaaa" },
  light: { background: "#ffffff", heading: "#1f1f1f", footer: "#666666" }
};

const COLORS = {
  white: "#ffffff",
  tableHeaderBg: "#5882fa",
  text: "#1d1d1f",
  subText: "rgba(0, 0, 0, 0.55)",
  // Row backgrounds, as on the page
  diffBg: {
    BAS: "#C7E7FF",
    ADV: "#FFFFC7",
    EXT: "#FFC7C7",
    MAS: "#D8BFF8"
  },
  // Darker shade of each row color, for the difficulty label
  diffText: {
    BAS: "#1f5fa8",
    ADV: "#8a6d00",
    EXT: "#c0262d",
    MAS: "#7a35b8"
  }
};

// Same colors as styles/skillColor.js (.lv0 ~ .lv20); [top, bottom] of the text
const LEVEL_COLORS = [
  ["#FFFFFF", "#FFFFFF"],
  ["#FFFFFF", "#FFFFFF"],
  ["#FF6600", "#FF6600"],
  ["#FF6600", "#FFFFFF"],
  ["#FFFF00", "#FFFF00"],
  ["#FFFF00", "#FFFFFF"],
  ["#33FF00", "#33FF00"],
  ["#33FF00", "#FFFFFF"],
  ["#3366FF", "#3366FF"],
  ["#3366FF", "#FFFFFF"],
  ["#FF00FF", "#FF00FF"],
  ["#FF00FF", "#FFFFFF"],
  ["#FF0000", "#FF0000"],
  ["#FF0000", "#FFFFFF"],
  ["#DD8844", "#DD8844"],
  ["#C0C0C0", "#C0C0C0"],
  ["#FFD700", "#FFD700"]
];

const RAINBOW = [
  [0.1, "#ff2222"],
  [0.2, "#ff22ff"],
  [0.35, "#2222ff"],
  [0.5, "#22ffff"],
  [0.65, "#22ff22"],
  [0.8, "#ffff22"]
];

// Text fill for a skill point, like the .lvN classes on the page
function levelFill(ctx, skillPoint, x, y, width, height) {
  const lv = Math.floor(Number(skillPoint) / 500);
  if (lv >= 17) {
    const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
    RAINBOW.forEach(([stop, color]) => gradient.addColorStop(stop, color));
    return gradient;
  }
  const [top, bottom] = LEVEL_COLORS[Math.max(lv, 0)];
  if (top === bottom) return top;
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  return gradient;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 0 && ctx.measureText(text.slice(0, end) + "…").width > maxWidth) end--;
  return text.slice(0, end) + "…";
}

// Sets ctx.font to the largest size (size..minSize) that fits, and returns the
// text, cut with an ellipsis only if it doesn't fit even at minSize
function fitShrink(ctx, text, maxWidth, size, minSize, weight) {
  for (let s = size; s >= minSize; s--) {
    ctx.font = font(s, weight);
    if (ctx.measureText(text).width <= maxWidth) return text;
  }
  return ellipsize(ctx, text, maxWidth);
}

// Draws "main" followed by a smaller "sub" (e.g. "9.90 MAS-G"), centered in a
// cell. Both sit on the same baseline so the smaller text doesn't look shifted.
// subSlot: texts the sub text may be; its space is the widest of them, so the
// main text stays in the same place whatever the sub text is
function drawPair(ctx, cellX, cellWidth, y, main, mainFont, mainColor, sub, subFont, subColor, subSlot = [sub]) {
  ctx.font = mainFont;
  const mainWidth = ctx.measureText(main + " ").width;
  ctx.font = subFont;
  const subWidth = Math.max(...subSlot.map(text => ctx.measureText(text).width));
  const x = cellX + (cellWidth - mainWidth - subWidth) / 2;

  ctx.textAlign = "left";
  ctx.font = mainFont;
  // The baseline the main text would have with textBaseline "middle" (like the
  // other cells), so this cell lines up with its neighbors
  ctx.textBaseline = "middle";
  const baseline = y + ctx.measureText("0").actualBoundingBoxDescent;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = mainColor;
  ctx.fillText(main + " ", x, baseline);
  ctx.font = subFont;
  ctx.fillStyle = subColor;
  ctx.fillText(sub, x + mainWidth, baseline);
  ctx.textBaseline = "middle";
}

function tableHeight(rows) {
  return CAPTION_HEIGHT + TH_HEIGHT + ROW_GAP + rows * (ROW_HEIGHT + ROW_GAP);
}

function drawHeader(ctx, { versionName, type, playerName, skillPoint, hotPoint, otherPoint, palette }) {
  let y = PADDING;
  ctx.textBaseline = "middle";

  ctx.textAlign = "left";
  ctx.fillStyle = palette.heading;
  // The page's h3 (1.17em of 14px)
  ctx.font = `700 16.4px ${TITLE_FONT_FAMILY}`;
  ctx.fillText(versionName, PADDING, y + 11);
  ctx.textAlign = "right";
  ctx.font = font(16);
  ctx.fillText(type === "g" ? "GuitarFreaks" : "Drummania", WIDTH - PADDING, y + 11);
  y += 32;

  // Profile table like the page's: black, gray header cells with 2px gaps,
  // values in the skill color (black also keeps them readable in light mode)
  const cells = [
    ["NAME", ellipsize(ctx, String(playerName), 420)],
    ["SKILL", skillPoint],
    ["HOT", hotPoint],
    ["OTHER", otherPoint]
  ];
  const spacing = 2;
  const thHeight = 22;
  const tdHeight = 26;
  const padX = 10;
  ctx.font = font(14);
  const valueWidths = cells.map(([, value]) => ctx.measureText(value).width);
  ctx.font = font(14);
  const widths = cells.map(([label], i) => Math.max(ctx.measureText(label).width, valueWidths[i]) + padX * 2);
  const tableWidth = widths.reduce((sum, w) => sum + w, 0) + spacing * (cells.length + 1);
  const top = y + 2;

  ctx.fillStyle = "#000000";
  ctx.fillRect(PADDING, top, tableWidth, thHeight + tdHeight + spacing * 3);

  let x = PADDING + spacing;
  cells.forEach(([label, value], i) => {
    ctx.fillStyle = "#333333";
    ctx.fillRect(x, top + spacing, widths[i], thHeight);
    ctx.textAlign = "left";
    ctx.font = font(14);
    ctx.fillStyle = COLORS.white;
    ctx.fillText(label, x + padX, top + spacing + thHeight / 2 + 1);

    const valueTop = top + spacing * 2 + thHeight;
    ctx.font = font(14);
    ctx.fillStyle = levelFill(ctx, skillPoint, x + padX, valueTop + 4, Math.max(valueWidths[i], 40), tdHeight - 8);
    ctx.fillText(value, x + padX, valueTop + tdHeight / 2 + 1);
    x += widths[i] + spacing;
  });
}

function drawTable(ctx, { caption, point, data, type, labels, palette, compared }, left, top, fullWidth, rows) {
  // Compared with a saved skill (?c=): like the page, a column outside the rows
  // on the right with how much each song went up ("9.04↑" / "New!")
  const compareWidth = compared ? COMPARE_WIDTH : 0;
  const width = fullWidth - compareWidth;
  const cols = { no: 28, level: type === "g" ? 94 : 76, rate: 70, skill: 62 };
  // Every label the level cell may show; the widest sets its space (see drawPair)
  const diffLabels = DIFFS.flatMap(diff => (type === "g" ? [`${diff}-G`, `${diff}-B`] : [diff]));
  const nameWidth = width - cols.no - cols.level - cols.rate - cols.skill;
  let y = top;
  ctx.textBaseline = "middle";

  // Caption: "DRUM HOT" on the left, its point on the right
  ctx.font = font(14, 700);
  ctx.fillStyle = palette.heading;
  ctx.textAlign = "left";
  ctx.fillText(caption, left + 2, y + 13);
  if (point !== undefined) {
    ctx.textAlign = "right";
    ctx.fillText(point, left + fullWidth - 2, y + 13);
  }
  y += CAPTION_HEIGHT;

  // Header row
  roundRect(ctx, left, y, width, TH_HEIGHT, 4);
  ctx.fillStyle = COLORS.tableHeaderBg;
  ctx.fill();
  ctx.font = font(13, 700);
  ctx.fillStyle = COLORS.white;
  const headerY = y + TH_HEIGHT / 2 + 1;
  let x = left + cols.no;
  ctx.textAlign = "left";
  ctx.fillText(labels.song, x + 6, headerY);
  x += nameWidth;
  ctx.textAlign = "center";
  ctx.fillText(labels.level, x + cols.level / 2, headerY);
  x += cols.level;
  ctx.fillText(labels.achieve, x + cols.rate / 2, headerY);
  x += cols.rate;
  ctx.textAlign = "right";
  ctx.fillText(labels.skill, x + cols.skill - 8, headerY);
  y += TH_HEIGHT + ROW_GAP;

  // Rows: numbered in the original order, shown by skill value (like SkillTable)
  data
    .map((item, index) => ({ index: index + 1, ...item }))
    .sort((a, b) => b.skill_value - a.skill_value)
    .slice(0, rows)
    .forEach(item => {
      const mid = y + ROW_HEIGHT / 2 + 1;
      roundRect(ctx, left, y, width, ROW_HEIGHT, 3);
      ctx.fillStyle = COLORS.diffBg[item.diff] || "#dddddd";
      ctx.fill();

      let cellX = left;

      ctx.font = font(10.2);
      ctx.fillStyle = COLORS.subText;
      ctx.textAlign = "center";
      ctx.fillText(String(item.index), cellX + cols.no / 2, mid);
      cellX += cols.no;

      ctx.fillStyle = COLORS.text;
      ctx.textAlign = "left";
      ctx.fillText(fitShrink(ctx, item.name, nameWidth - 12, 13, 10, 400), cellX + 6, mid);
      cellX += nameWidth;

      drawPair(
        ctx,
        cellX,
        cols.level,
        mid,
        Number(item.diff_value).toFixed(2),
        font(13),
        COLORS.text,
        type === "g" ? `${item.diff}-${item.part}` : item.diff,
        labelFont(13),
        COLORS.diffText[item.diff] || COLORS.text,
        diffLabels
      );
      cellX += cols.level;

      ctx.font = font(13);
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = "center";
      ctx.fillText(item.achive_value, cellX + cols.rate / 2, mid);
      cellX += cols.rate;

      ctx.font = font(13);
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = "right";
      ctx.fillText(Number(item.skill_value).toFixed(2), cellX + cols.skill - 8, mid);

      if (compared && item.compare) {
        ctx.font = font(12);
        ctx.fillStyle = palette.heading;
        ctx.textAlign = "left";
        ctx.fillText(item.compare, left + width + 4, mid);
      }

      y += ROW_HEIGHT + ROW_GAP;
    });
}

/**
 * Renders the skill table onto a new canvas and returns it.
 *
 * @param {object} p
 * @param {string} p.versionName  e.g. "GITADORA GALAXY WAVE DELTA"
 * @param {"g"|"d"} p.type
 * @param {string} p.playerName
 * @param {{hot: {point, data}, other: {point, data}}} p.skill
 * @param {string} p.updateDate
 * @param {{song, level, achieve, skill, updatedAt}} [p.labels]  table headers and the
 *   footer ("Updated at <date>", date included) in the page's language
 * @param {"dark"|"light"} [p.theme]  follows the site's theme
 * @param {boolean} [p.compared]  compared with a saved skill: items carry `compare`
 */
export function renderSkillImage({
  versionName,
  type,
  playerName,
  skill,
  updateDate,
  labels = DEFAULT_LABELS,
  theme = "dark",
  compared = false
}) {
  const palette = PALETTES[theme] || PALETTES.dark;
  const hotData = (skill.hot && skill.hot.data) || [];
  const otherData = (skill.other && skill.other.data) || [];
  const rows = Math.max(1, Math.min(MAX_ROWS, Math.max(hotData.length, otherData.length)));

  const footerHeight = 22;
  const height = PADDING + HEADER_HEIGHT + tableHeight(rows) + 16 + footerHeight + PADDING;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, WIDTH, height);

  const hotPoint = Number(skill.hot.point || 0);
  const otherPoint = Number(skill.other.point || 0);
  drawHeader(ctx, {
    versionName,
    type,
    playerName,
    skillPoint: (hotPoint + otherPoint).toFixed(2),
    hotPoint: hotPoint.toFixed(2),
    otherPoint: otherPoint.toFixed(2),
    palette
  });

  let y = PADDING + HEADER_HEIGHT;
  const columnWidth = (WIDTH - PADDING * 2 - COLUMN_GAP) / 2;
  const label = type === "g" ? "GUITAR" : "DRUM";
  drawTable(
    ctx,
    { caption: `${label} HOT`, data: hotData, type, labels, palette, compared },
    PADDING,
    y,
    columnWidth,
    rows
  );
  drawTable(
    ctx,
    { caption: `${label} OTHER`, data: otherData, type, labels, palette, compared },
    PADDING + columnWidth + COLUMN_GAP,
    y,
    columnWidth,
    rows
  );
  y += tableHeight(rows) + 16;

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = font(13);
  ctx.fillStyle = palette.footer;
  ctx.fillText(labels.updatedAt || `Updated at ${updateDate}`, PADDING, y + footerHeight / 2);
  ctx.textAlign = "right";
  ctx.font = font(16, 700);
  ctx.fillStyle = palette.heading;
  ctx.fillText("gsv.fun", WIDTH - PADDING, y + footerHeight / 2);

  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/png");
  });
}

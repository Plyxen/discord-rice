// @description discord-rice on Phoenix: the look, and the discord-rice window that sets it
// @version 0.10.10
// @author Plyxen
// @platform desktop
// @permissions http

// A plugin for Sunbird (github.com/sunbird-tools/sunbird), a third-party mod for Discord Phoenix. It does
// nothing in the old Discord: Vencord and BetterDiscord use the plugins in vencord-plugins and
// betterdiscord.
//
// What it does: it applies the discord-rice look, and puts a button in the channel header that opens the
// discord-rice window, where every switch acts at once (about, look, wallpaper, hide, servers). /rice opens it
// too, in any chat. It asks for one permission, http, and uses it for one thing: the folder pictures, which
// Discord loads from this project's page on GitHub. It cannot read messages or use your account.
//
// The look reaches Sunbird in one of two ways, and the plugin picks:
//
// 1. Through the theme file. On a Sunbird that lets a plugin set a theme file's options
//    (phoenix.themes.params and setParam, in version 0.8.7 and newer), the plugin applies
//    discord-rice.theme.css and sets its options from the window. The wallpaper is then part of the theme
//    file, which Sunbird's shader-background plugin reads: dim, blur and grain act at once and there is
//    nothing to paste.
// 2. By itself. A theme file has at most 16 options, fewer than this window: it has none for another font,
//    the wide server list, the grip, a home logo other than Arch's, Discord's own folders, or the coloured
//    window dots. With one of those chosen, on an older Sunbird, or without the theme file, the plugin hands
//    Sunbird the finished look instead. shader-background does not see a look a plugin handed over; it does
//    see Sunbird's Quick CSS. So the wallpaper is then a block of Quick CSS. Sunbird has no box for that
//    in its settings: it is the quick_css line of themes.json, next to the themes folder. The wallpaper tab
//    writes that line for you to put there once.
//
// The discord-rice window is laid out like the old rice's (its own title bar, tabs down the side, boxes,
// sliders, a status bar) by rules that go with the look. Sunbird takes a theme file or a plugin's rules, not
// both, so while the window is open the plugin hands Sunbird its own look instead; closing it puts the
// theme file back. With the wallpaper in Quick CSS nothing is lost; without that block the wallpaper waits
// until the window closes. The window is 880 by 600 at most, shrinking to 94% of Discord's width and 88% of
// its height when Discord's window is smaller (phoenix.ui.windowSize, on Sunbird builds that have it; without
// it the window stays 880 by 600). At 620px or narrower the tabs move above the page, as the old window's
// container query did. Its selection colour is the theme's accent, so a colour of your own colours it too.
//
// Next to this plugin, in Sunbird's themes folder: discord-rice.theme.css, discord-rice-wallpaper.jpg and
// the fonts folder. The theme file also works without this plugin, with its options behind the cog in
// Sunbird's Themes tab. With the plugin, leave that cog alone: the plugin puts its own choices back
// whenever it applies the look.
//
// Install: Settings > Sunbird > Plugins > Install from File, and pick this file.

const PLUGIN_VERSION = "0.10.10";
// The version of discord-rice.theme.css this plugin was made with. Sunbird updates the plugin by itself, but a
// theme file only when it came from its link and "Auto-update themes" is on, so the plugin says when that one is
// behind.
const THEME_VERSION = "0.10.7";
const TABS = ["about", "look", "wallpaper", "hide", "servers"];
// The drawings in fonts/discord-rice-icons-2.ttf, in the order of their characters (U+E000 onwards). The file is
// built by tools/build-icons.py from the drawings in the old theme; a new one goes at the end of both lists.
const ICONS = [
  "folder", "arch", "alpine", "artix", "cachyos", "debian", "endeavouros", "fedora", "garuda", "gentoo",
  "kali", "manjaro", "mint", "nixos", "nobara", "opensuse", "popos", "tux", "ubuntu", "void", "zorin",
];
/** The character a drawing has in the icon font. */
const icon = (/** @type {string} */ name) => String.fromCharCode(0xe000 + Math.max(ICONS.indexOf(name), 0));
// The old rice's folder looks: a name, its ASCII tag and its icon. Each is two pictures in phoenix/folder-looks
// (icon-<icon>.png and ascii-<name>.png), which Sunbird draws in place of a closed folder's 2×2 grid.
/** @type {[name: string, ascii: string, icon: string][]} */
const LOOKS = [
  ["important", "!!", "star"], ["semi-important", "!", "flag"], ["random", "??", "dices"],
  ["games", "[>]", "gamepad"], ["friends", "<3", "heart"], ["music", "d|b", "music"], ["code", "</>", "code"],
  ["school-work", "[=]", "bookopen"], ["art", "*~", "palette"], ["memes", ":P", "ghost"],
  ["anime", "^.^", "sparkles"], ["hot", "~*~", "flame"], ["night", "zZ", "moon"], ["chill", "c[_]", "coffee"],
  ["bots", "[o_o]", "bot"], ["dead", "x_x", "skull"], ["archive", "[_]", "archive"], ["home", "~/", "house"],
  ["terminal", ">_", "terminal"], ["fast", "/!\\", "zap"],
];
const LOOKS_URL = "https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/folder-looks/";
const WALLPAPER_FILE = "discord-rice-wallpaper.jpg";
const THEME_FILE = "discord-rice.theme.css";

const store = phoenix.storage;

/** Every option, with what the old rice starts from. */
const DEFAULTS = {
  on: true,
  // look
  font: "iosevka", // iosevka | discord
  corners: 3, // px, of Discord's 8
  colours: "grey", // grey | custom
  colour: "", // #rrggbb, for colours: custom
  greyDots: true,
  narrowServers: true,
  drag: "edge", // edge | grip
  // servers
  homeIcon: "arch", // discord, or one of ICONS but the folder
  plainFolders: true,
  // wallpaper: the dim is a black layer this plugin draws over the picture; blur and grain go into the
  // Quick CSS block
  dim: 0.5,
  blur: 0,
  grain: true,
  // hide
  hideStore: true,
  hideQuestBar: true,
  hideGift: true,
  hideApps: true,
  hideSticker: false,
  hideBell: true,
  hideInbox: true,
  hideVideoCall: true,
  hideCalls: false,
  hideAddServer: false,
  hideDiscover: false,
};

/** @type {typeof DEFAULTS} */
const options = { ...DEFAULTS };
for (const key of Object.keys(DEFAULTS)) {
  const value = store.get("option." + key);
  if (value !== undefined && value !== null && typeof value === typeof DEFAULTS[key]) options[key] = value;
}

/**
 * @template {keyof typeof DEFAULTS} K
 * @param {K} key
 * @param {(typeof DEFAULTS)[K]} value
 */
function setOption(key, value) {
  options[key] = value;
  store.set("option." + key, value);
}

/** The accent: the grey of the old rice, or a colour of your own when it is a full #rrggbb. */
function accent() {
  const own = options.colour.trim().toLowerCase();
  return options.colours === "custom" && /^#[0-9a-f]{6}$/.test(own) ? own : "#d6d6d6";
}

// ---------------------------------------------------------------------------------------------------
// the look, as the theme file's options

/** What is chosen here that discord-rice.theme.css has no option for. Empty when the file can show it all. */
function notInFile() {
  const missing = [];
  if (options.font !== "iosevka") missing.push("discord's own font");
  if (!options.greyDots) missing.push("coloured window dots");
  if (options.drag !== "edge") missing.push("the grip");
  if (options.homeIcon !== "arch") missing.push("a home icon other than arch");
  if (!options.narrowServers) missing.push("the wide server list");
  if (!options.plainFolders) missing.push("Discord's own folders");
  if (sunbirdFolders()) missing.push("a look on a folder");
  return missing;
}

/**
 * The options a theme file may lack: the file is used without them. They came after the first files that people
 * have, and going without one of these is better than going without the file, which holds the wallpaper.
 */
const LATER_OPTIONS = ["videocall"];

/** The theme file's options, by their names there, for what is chosen here. */
function fileOptions() {
  const shown = (/** @type {boolean} */ hidden) => (hidden ? "none" : "show");
  return {
    accent: accent(),
    corners: Math.round((options.corners / 8) * 1000) / 1000,
    dim: Math.min(Math.max(options.dim, 0), 1),
    blur: options.blur,
    grain: options.grain,
    dots: "#808080",
    bell: shown(options.hideBell),
    inbox: shown(options.hideInbox),
    gift: shown(options.hideGift),
    apps: shown(options.hideApps),
    sticker: shown(options.hideSticker),
    store: shown(options.hideStore),
    questbar: shown(options.hideQuestBar),
    addserver: shown(options.hideAddServer),
    discover: shown(options.hideDiscover),
    videocall: shown(options.hideVideoCall),
  };
}

/** Whether a theme file's option already holds `value`. */
function holds(/** @type {unknown} */ held, /** @type {number | string | boolean} */ value) {
  if (typeof value === "number") return typeof held === "number" && Math.abs(held - value) < 0.0005;
  if (typeof value === "string") return typeof held === "string" && held.toLowerCase() === value.toLowerCase();
  return held === value;
}

/**
 * How the look reached Sunbird last: through the theme file, by the plugin itself, or not at all.
 * @type {"file" | "own" | "off"}
 */
let via = "off";
/** Why the theme file was not used, for the wallpaper tab. Empty when it was. */
let whyOwn = "";

/** Whether the theme file is older than the plugin expects. Its version is at the end of its description. */
function themeFileBehind() {
  try {
    const theme = phoenix.themes?.list().find(entry => entry.id === THEME_FILE);
    if (!theme) return false;
    const found = /\((\d+)\.(\d+)\.(\d+)\)\s*$/.exec(theme.description ?? "");
    if (!found) return true;
    const wanted = THEME_VERSION.split(".").map(Number);
    for (let part = 0; part < 3; part++) {
      const difference = Number(found[part + 1]) - wanted[part];
      if (difference) return difference < 0;
    }
  } catch {
    // no themes folder to look in: nothing to say
  }
  return false;
}

/**
 * Shows the look through the theme file: sets the options that differ, then applies the file if it is not
 * the one showing. False, with the reason in whyOwn, when it can't be done that way.
 * @param {Phoenix.Themes} themes
 */
function applyFile(themes) {
  whyOwn = "";
  if (typeof themes.params !== "function" || typeof themes.setParam !== "function") {
    whyOwn = "this Sunbird can't set a theme file's options from a plugin yet";
    return false;
  }
  const missing = notInFile();
  if (missing.length) {
    whyOwn = `the theme file has no option for: ${missing.join(", ")}`;
    return false;
  }
  try {
    const theme = themes.list().find(entry => entry.id === THEME_FILE);
    if (!theme) {
      whyOwn = `${THEME_FILE} is not in Sunbird's themes folder`;
      return false;
    }
    const held = new Map(themes.params(THEME_FILE).map(param => [param.name, param.value]));
    const wanted = Object.entries(fileOptions()).filter(([name]) => held.has(name) || !LATER_OPTIONS.includes(name));
    const old = wanted.filter(([name]) => !held.has(name)).map(([name]) => name);
    if (old.length) {
      whyOwn = `the ${THEME_FILE} in Sunbird's themes folder is an older one (no ${old.join(", ")} option)`;
      return false;
    }
    for (const [name, value] of wanted) {
      if (!holds(held.get(name), value)) themes.setParam(THEME_FILE, name, value);
    }
    if (via !== "file" || !theme.active) themes.apply(THEME_FILE);
    return true;
  } catch (error) {
    whyOwn = `Sunbird refused the theme file (${error})`;
    phoenix.log.warn(`discord-rice: ${whyOwn}`);
    return false;
  }
}

// ---------------------------------------------------------------------------------------------------
// the old theme's colours. Discord builds its look from named colours, and Sunbird hands a theme's
// "--name" straight to Discord, so the old theme's table carries over name for name.

/** A colour as OKLCH: lightness 0-1, chroma, hue in degrees. */
function toOklch(/** @type {string} */ hex) {
  const [r, g, b] = [1, 3, 5].map(at => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, bb), (Math.atan2(bb, a) * 180) / Math.PI];
}

/** An OKLCH colour as #rrggbb. */
function fromOklch(/** @type {number} */ lightness, /** @type {number} */ chroma, /** @type {number} */ hue) {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return `#${[
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
    .map(v => {
      const c = Math.min(Math.max(v, 0), 1);
      return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
}

/**
 * A colour of the old theme that follows the chosen colour: that colour's hue at the old theme's own
 * lightness, with the chroma held down, so only the hue is taken. `grey` is what it is with no colour chosen.
 */
function tint(/** @type {number} */ lightness, /** @type {number} */ cap, /** @type {string} */ grey) {
  if (options.colours !== "custom") return grey;
  const [, chroma, hue] = toOklch(accent());
  return fromOklch(lightness, Math.min(chroma, cap), hue);
}

/** The old theme's colour table, as Discord's own names. */
function colours() {
  const ink = "#141414";
  const bright = "#fafafa";
  const strong = "#ebebeb";
  const fg = "#d6d6d6";
  const dim = "#a3a3a3";
  const faint = "#808080";
  const hover = "#ffffff0f";
  const raised = "#ffffff14";
  const active = "#ffffff1a";
  const pressed = "#ffffff24";
  const edgeFaint = "#ffffff0d";
  const edge = "#ffffff14";
  const edgeStrong = "#ffffff24";
  const buttonEdge = "#ffffff1f";
  const red = "#df7e86";
  const green = "#6bbc89";
  const yellow = "#d2af67";
  const bar = tint(0.877, 0.09, "#d6d6d6");
  const selected = options.colours === "custom" ? `${tint(0.716, 0.09, "")}4d` : "#ffffff24";
  const link = tint(0.84, 0.1, "#bacde1");
  const each = (/** @type {string} */ stem) => ["default", "hover", "active"].map(state => `${stem}-${state}`);
  /** @type {[colour: string, names: string[]][]} */
  const table = [
    // text and icons
    [fg, ["content-inventory-overlay-text-secondary", "input-text-default", "input-text-error-default", "reaction-text-default", "text-default"]],
    [fg, ["control-icon-only-icon-active", "control-icon-only-icon-hover", "icon-strong", "interactive-icon-active", "interactive-icon-hover", "interactive-text-hover"]],
    [strong, ["app-message-embed-secondary-text", "content-inventory-overlay-text-primary", "reaction-text-active", "reaction-text-hover", "text-strong"]],
    [dim, ["channels-default", "header-secondary", "text-subtle", "textbox-markdown-syntax", "channel-icon", "control-icon-only-icon-default", "icon-default", "icon-link", "icon-subtle", "interactive-icon-default", "interactive-text-default"]],
    [faint, ["channel-text-area-placeholder", "chat-text-muted", "input-placeholder-text-default", "text-muted", "interactive-text-muted", "gradient-progress-pill-background", "icon-muted", "interactive-muted", "spine-default"]],
    [link, ["mention-foreground", "text-brand", "text-feedback-info", "text-link"]],
    [bright, ["button-outline-primary-text", "reaction-text-reacted-default"]],
    // the selected row, and the words Discord draws brightest: the selected channel, but also a channel with
    // new messages and the settings list's current heading, which have no bar behind them. So those words
    // must be light, and the bar faint enough to read them on, unlike the old theme's solid one
    [selected, ["interactive-background-selected"]],
    [bright, ["interactive-text-active"]],
    // what lights up under the mouse and when pressed
    ["#ffffff08", ["message-background-hover"]],
    [hover, ["background-mod-muted", "background-mod-subtle", "control-icon-only-background-hover", "interactive-background-hover", "reaction-background-default", "user-profile-background-hover", "user-profile-overlay-background-hover"]],
    [raised, ["background-accent", "background-mod-normal", "control-critical-secondary-background-default", "control-secondary-background-default", "checkbox-background-default", "radio-background-default", "switch-background-default", "switch-background-hover", "badge-secondary-background", "progressbar-track-background", "slider-track-background"]],
    [active, ["control-icon-only-background-active", "interactive-background-active", "reaction-background-active", "reaction-background-hover"]],
    [pressed, ["background-mod-strong", "content-inventory-media-seekbar-container", "scrollbar-auto-thumb", "scrollbar-thin-thumb", "control-critical-secondary-background-hover", "control-secondary-background-hover", "checkbox-background-hover", "radio-background-active", "radio-background-hover"]],
    ["#ffffff33", ["control-critical-secondary-background-active", "control-secondary-background-active"]],
    ["#00000000", ["scrollbar-auto-track", "scrollbar-thin-track"]],
    // buttons: light, with dark words
    [tint(0.908, 0.09, "#e0e0e0"), ["control-primary-background-default", "checkbox-background-selected-hover", "radio-background-selected-hover"]],
    [tint(0.845, 0.09, "#cccccc"), ["control-primary-background-hover"]],
    [tint(0.781, 0.09, "#b8b8b8"), ["control-primary-background-active"]],
    [bar, ["control-brand-foreground", "switch-thumb-icon-active", "checkbox-background-selected-default", "radio-background-selected-default", "switch-background-selected-default", "switch-background-selected-hover", "background-brand", "badge-primary-background", "badge-primary-border", "progressbar-indicator-background", "slider-indicator-background"]],
    [ink, [...each("control-primary-icon"), ...each("control-primary-text"), ...each("control-critical-primary-icon"), ...each("control-critical-primary-text"), ...each("control-expressive-icon"), ...each("control-expressive-text"), ...each("control-overlay-primary-icon"), ...each("control-overlay-primary-text")]],
    [ink, ["notice-text-critical", "notice-text-info", "notice-text-positive", "notice-text-warning", "text-overlay-light", "switch-thumb-background-selected-default", "switch-thumb-icon-default", "checkbox-icon-active", "radio-thumb-background-active", "badge-critical-text", "badge-expressive-text", "badge-notification-text", "badge-primary-text", "badge-success-text", "badge-warning-text"]],
    [fg, [...each("control-secondary-icon"), ...each("control-secondary-text"), ...each("control-overlay-secondary-icon"), ...each("control-overlay-secondary-text"), "control-expressive-background-active", "control-overlay-primary-background-active", "input-border-active", "badge-secondary-text", "reaction-border-reacted-default"]],
    [bright, ["control-expressive-background-default", "control-overlay-primary-background-default", "badge-expressive-background"]],
    [strong, ["control-expressive-background-hover", "control-overlay-primary-background-hover"]],
    [dim, ["switch-thumb-background-default"]],
    ["#00000080", ["control-overlay-secondary-background-default"]],
    ["#00000099", ["control-overlay-secondary-background-hover"]],
    ["#00000066", ["control-overlay-secondary-background-active"]],
    // lines
    [edge, ["app-frame-border", "border-feedback-critical", "border-focus", "border-normal", "border-strong", "border-subtle", "user-profile-border", "user-profile-toolbar-border", "input-border-hover", "checkbox-border-active", "checkbox-border-default", "checkbox-border-hover", "radio-border-active", "radio-border-default", "radio-border-hover", "switch-border-default", "reaction-border-active"]],
    [edgeFaint, ["border-muted", ...each("control-critical-secondary-border"), "control-icon-only-border-active", "control-icon-only-border-hover", ...each("control-overlay-secondary-border"), ...each("control-secondary-border"), "input-border-default", "switch-border-selected-default", "reaction-border-default", "reaction-border-hover"]],
    [edgeStrong, ["switch-border-hover", "switch-border-selected-hover"]],
    [buttonEdge, [...each("control-critical-primary-border"), ...each("control-expressive-border"), ...each("control-overlay-primary-border"), ...each("control-primary-border"), "checkbox-border-selected-default", "checkbox-border-selected-hover", "radio-border-selected-default", "radio-border-selected-hover"]],
    // status, softened: red, green and yellow as the old theme has them
    [red, ["icon-status-dnd", "icon-voice-muted", "status-danger", "text-status-dnd", "input-border-error-default", "background-feedback-notification", "badge-critical-background", "badge-notification-background", ...each("control-critical-secondary-icon"), ...each("control-critical-secondary-text")]],
    [green, ["icon-status-online", "status-online", "status-positive", "status-positive-background", "text-status-online", "badge-success-background"]],
    [yellow, ["icon-status-idle", "status-warning", "text-status-idle", "badge-warning-background"]],
    [faint, ["icon-status-offline", "text-status-offline"]],
    ["#5be479", ["status-speaking"]],
    ["#ce6e77", ["control-critical-primary-background-default"]],
    ["#bd5f69", ["control-critical-primary-background-hover"]],
    ["#ac505b", ["control-critical-primary-background-active"]],
    ["#f08d95", ["icon-feedback-critical", "text-feedback-critical"]],
    ["#7bcc98", ["icon-feedback-positive", "text-feedback-positive"]],
    ["#e2bf76", ["icon-feedback-warning", "text-feedback-warning"]],
    ["#8fbee0", ["icon-feedback-info"]],
    ["#ce6e77", ["notice-background-critical"]],
    ["#5bac7a", ["notice-background-positive"]],
    ["#c1a057", ["notice-background-warning"]],
    ["#709fbf", ["notice-background-info"]],
    ["#df7e8633", ["background-code-deletion", "background-feedback-critical"]],
    ["#6bbc8933", ["background-code-addition", "background-feedback-positive"]],
    ["#d2af6733", ["background-feedback-warning"]],
    ["#7faed033", ["background-feedback-info"]],
    ["#df7e861a", ["input-background-error-default"]],
    ["#6bbc891a", ["polls-victor-fill"]],
    // messages that name you, replies, reactions you gave
    ["#d6d6d61a", ["mention-background", "polls-voted-fill"]],
    ["#fafafa0d", ["message-mentioned-background-default"]],
    ["#fafafa0a", ["message-mentioned-background-hover"]],
    ["#d6d6d612", ["message-highlight-background-default"]],
    ["#d6d6d60d", ["message-highlight-background-hover"]],
    ["#d6d6d633", ["reaction-background-reacted-default"]],
    ["#d6d6d64d", ["reaction-background-reacted-hover"]],
    ["#000000b3", ["background-scrim"]],
    ["#000000e6", ["background-scrim-lightbox"]],
  ];
  return table.map(([colour, names]) => names.map(name => `    --${name}: ${colour};`).join("\n")).join("\n");
}

// ---------------------------------------------------------------------------------------------------
// the look, as Sunbird's theme rules, for when the theme file can't show it. The names after # are Discord's own and can change with an update:
// a rule whose name is gone does nothing, and the rest keeps working.

function lookCss() {
  const hide = (/** @type {boolean} */ hidden, /** @type {string} */ selector) =>
    hidden ? `${selector} { display: none; }\n` : "";
  // window buttons: the old theme's dots, minimise yellow, maximise green, close red. Grey ones take their
  // colour under the mouse. A dot has no colour of its own, so it is drawn in its button's
  const dots = options.greyDots
    ? `#win-minimize, #win-maximize, #win-close { color: #808080; }
#win-minimize:hover { color: #d2af67; }
#win-maximize:hover { color: #6bbc89; }
#win-close:hover { color: #df7e86; }`
    : `#win-minimize { color: #d2af67; }
#win-maximize { color: #6bbc89; }
#win-close { color: #df7e86; }`;
  const font =
    options.font === "iosevka"
      ? `@font-face { font-family: "gg sans"; src: local("Iosevka"); }
@font-face { font-family: "gg sans mono"; src: local("Iosevka"); }`
      : "";
  // the server list is 52px wide, not 72: Discord keeps 72px for it whatever its own width, so the whole
  // body moves 20px to the left and the list 20px back to the right. Everything in the list is placed for
  // 72px, so its rows move 10px to the left as one (the folder tiles and the line under the home button
  // have no names of their own to move them by). Server pictures are 40px and folders 48px, 8px apart,
  // with the home button 6px from the top.
  // The tiles under the home button and the folders are characters of a font (fonts/discord-rice-tiles-2.ttf:
  // U+E000 a 48px tile with 16px corners, U+E001 a 40px one with 12px), not boxes: Sunbird shrinks every
  // corner under 24px with the corner size, a rule's own too, and leaves text alone.
  // The first versions of the two fonts sit next to an older theme file, and Sunbird can't update a font.
  // Discord 2.0.101652 draws those a twelfth of their size higher than their box, hence "raised"; a newer
  // Discord doesn't, and there they sit that much too low until the installer is run again
  const oldFonts = themeFileBehind();
  const fontFile = oldFonts ? "" : "-2";
  const fontName = oldFonts ? "" : " 2";
  const raised = (/** @type {number} */ size) => (oldFonts ? size / 12 : 0);
  const tile = (/** @type {number} */ size) =>
    `content: "${size === 48 ? "\ue000" : "\ue001"}"; position: absolute; left: 0; top: ${raised(size)}px; color: #ffffff0f; font-family: "discord-rice tiles${fontName}"; font-size: ${size}px; line-height: ${size}px;`;
  const servers = options.narrowServers
    ? `#app-body { margin-left: -20px; }
#rail-nav { left: 20px; width: 52px; min-width: 52px; max-width: 52px; }
#rail, #rail-list { width: 52px; min-width: 52px; max-width: 52px; }
/* Discord keeps room for the user card at the end of both lists. The card is not over the servers here, so they go on to
   the bottom of the window; the channels and DMs stop at the card's line instead of behind it. That takes 83px with the
   normal card and up to 200px more in a call, where the card is taller. So the list always runs 200px too far, out of the
   window, with as much room after its last server, which can still be scrolled into view; its NEW mark moves up as far */
#rail { position: absolute; top: 0; bottom: -283px; left: 0; height: auto; }
#rail-list { padding-bottom: 200px; }
#rail-unread-bottom { bottom: 208px; }
#sidebar-nav { padding-bottom: 7px; }
#rail-list > div:not([id]) { margin-left: -10px; margin-top: 4px; }
#rail-list #mana-tooltip-hover { width: 40px; height: 40px; }
#folder #mana-tooltip-hover { width: 48px; height: 48px; }
#home { top: 2px; }
#home #mana-tooltip-hover::before { ${tile(40)} }
#home #mana-tooltip-hover:hover { background: #00000000; }`
    : "";
  // dragging the window. Discord has two boxes that drag it, its drag strip and its title bar, and a press on
  // either never reaches a button under it: a rule can't cut holes in them, or tell a button from the bar it
  // sits on. So neither lies over the header's buttons. The strip is the thin top edge of the whole window.
  // The title bar, emptied, is the room the header keeps free left of the window dots, at the bar's full
  // height; the grip makes that room 100px wider and marks it.
  // A Sunbird that reads app-region drags by the channel's, the server's and the Friends page's header too,
  // wherever there is no button. Most buttons there sit in a "Clickable" and the rest go by name. An older
  // Sunbird leaves those rules out
  const grip = options.drag === "grip";
  const reserved = grip ? 200 : 100;
  const drag = `#frame-drag { top: 0; left: 0; right: 0; height: 16px; min-height: 16px; }${
    grip
      ? `
#title-bar::before { content: "⠿"; position: absolute; left: 42px; top: 14px; color: #ffffff3d; font-family: "Iosevka"; font-size: 16px; line-height: 20px; }`
      : ""
  }`;
  // the channel topic in the header is a button that stretches to the header's buttons, so the empty room
  // after its words opened the topic too. It is as wide as its words now (#channel-header-topic); a long
  // topic is still cut off before the buttons. The server's name is such a button too (#guild-header)
  // the home button: a distro logo in place of Discord's. "node" is every box inside that is not a
  // container, here Discord's own icon. The logo has no colour of its own: it is drawn in the button's,
  // which is brighter under the mouse
  const home =
    options.homeIcon !== "discord" && ICONS.indexOf(options.homeIcon) > 0
      ? `#home #home-face node { display: none; }
#home #mana-tooltip-hover::after { content: "${icon(options.homeIcon)}"; position: absolute; left: 8px; top: ${(options.narrowServers ? 8 : 15) + raised(24)}px; font-family: "discord-rice icons${fontName}"; font-size: 24px; line-height: 24px; }
#home #mana-tooltip-hover { color: #d6d6d6; }
#home #mana-tooltip-hover:hover { color: #fafafa; }`
      : "";
  // plain folders: one folder icon on a tile in place of the four small server pictures. The rules draw
  // that icon on every folder alike and over a folder's picture, so once a folder has a look, Sunbird
  // draws the plain folders itself (see sunbirdFolders) and the rules only add the tile.
  // The pictures are moved out of the window, not hidden: Discord lights an open folder up in the folder's
  // own colour under the mouse, and paints that light 12px big in the corner when its box has no size.
  // An open folder shows its icon straight on the grey its servers sit on, as in the old theme: a tile of
  // its own made a lighter slab there. It sits deeper in the list than a closed one, under three nameless
  // boxes or more and not two, which is what tells them apart.
  // A rule for something drawn, like the tile, may only go by names, so the tile hangs in a box of its own,
  // the 72px wide one that watches for the mouse, and that box is see-through in an open folder.
  const folderTile = `#folder #hover::before { ${tile(48).replace("left: 0;", "left: 12px;")} }
#rail-list div:not([id]) > div:not([id]) > div:not([id]) > #folder #hover { opacity: 0; }`;
  const folders = !options.plainFolders
    ? ""
    : sunbirdFolders()
      ? `${folderTile}
#folder::icon { color: #bfbfbf; }`
      : `#folder > div:not([id]) node { position: absolute; left: -200px; }
${folderTile}
#folder #mana-tooltip-hover::after { content: "${icon("folder")}"; position: absolute; left: 15.5px; top: ${oldFonts ? 15 : 14}px; color: #bfbfbf; font-family: "discord-rice icons${fontName}"; font-size: 20px; line-height: 20px; }`;
  // dialogs and menus (the rules at the end) are the old theme's floating windows: a thin light
  // border, the small corners (written as 8px: Sunbird scales a rule's corners with the corner size) and a
  // dark tint, without the blur, which rules can't do. A dialog is a terminal window like the rice's own:
  // its title is a bar with a line under it (pulled out over Discord's 24px of padding, and further on the right, where the box cuts it off: some dialogs keep their title narrower), the close button
  // sits small in that bar, and a line runs above its buttons. These parts have no names of their own
  // ("el" is every unnamed part), so the rules go by where each sits in its box.
  // A message's hover band stops 4px short of the left edge and has the corners.
  // the wallpaper's dim: black over the picture and under everything else, as see-through as the slider says
  const dim = Math.round(Math.min(Math.max(options.dim, 0), 1) * 255)
    .toString(16)
    .padStart(2, "0");
  // The look is see-through for the wallpaper under it. When a wallpaper isn't being drawn, Sunbird makes a
  // look solid, but only one with a shader block: without this, all of Discord turned grey behind the rice
  // window. The block is empty because shader-background draws the one in Quick CSS, not this one.
  const solidWithoutWallpaper = quickWallpaper() === "missing" ? "" : "@shader background { }";

  return `:root {
    --bg-primary: #14141400;
    --bg-secondary: #14141414;
    --bg-tertiary: #14141429;
    --bg-elevated: #1c1c1cf2;
    --channeltextarea-background: #ffffff0a;
    --text-normal: #d6d6d6;
    --ui-border-color: #ffffff1f;
    --accent-color: ${tint(0.877, 0.09, "#d6d6d6")};
    --background-modifier-hover: #ffffff0f;
    --background-modifier-active: #ffffff1a;
    --background-modifier-selected: #ffffff24;
    --radius-scale: ${(options.corners / 8).toFixed(3)};
    --rice-line: #ffffff1f;
${colours()}
}

@font-face { font-family: "Iosevka"; src: url("fonts/Iosevka-Regular.ttf"); }
@font-face { font-family: "Iosevka"; src: url("fonts/Iosevka-SemiBold.ttf"); }
@font-face { font-family: "discord-rice icons${fontName}"; src: url("fonts/discord-rice-icons${fontFile}.ttf"); }
@font-face { font-family: "discord-rice tiles${fontName}"; src: url("fonts/discord-rice-tiles${fontFile}.ttf"); }
${font}

#workspace > #app-title { position: absolute; top: 0; right: -20px; width: ${reserved + 20}px; height: 48px; background: #00000000; padding: 0; margin: 0; }
#title-bar { background: #00000000; justify-content: flex-end; gap: 8px; padding: 0; margin: 0; height: 48px; width: ${reserved + 20}px; }
#nav-back, #nav-forward, #title-bar #app-title, #bug-reporter { display: none; }
#channel-header { padding-right: ${reserved}px; border-color: var(--rice-line); border-width: 0 0 1px 0; }
#channel-header-topic { flex-grow: 0; }
#friends-new-gdm { margin-right: ${reserved}px; }
BalanceWidgetPill > Clickable > div { margin-right: ${reserved - 4}px; }

${drag}
#channel-header, #guild-header-row, #friends-main > #el { app-region: drag; }
#channel-header Clickable > div, #guild-header-row Clickable > div, #channel-header > div:not([id]):last-child > div:not([id]) { app-region: no-drag; }
#channel-header-parent, #channel-header-title-button, #channel-header-guild-breadcrumb, #channel-header-jump, #channel-header-app-tag, #channel-header-overflow { app-region: no-drag; }
#dm-header-name, #dm-header-avatar, #dm-header-more, #gdm-header-title-hover { app-region: no-drag; }
#friends-main > #el TabBar > div > div, #friends-new-gdm { app-region: no-drag; }
#guild-header { flex-grow: 0; }

#window-controls { top: 8px; right: 8px; gap: 2px; }
#window-controls svg { display: none; }
#win-minimize, #win-maximize, #win-close { width: 26px; height: 32px; background: #00000000; }
#win-minimize::before, #win-maximize::before, #win-close::before { content: "●"; font-family: "Iosevka"; font-size: 22px; line-height: 22px; }
${dots}
#win-minimize:hover, #win-maximize:hover, #win-close:hover { background: #00000000; }

#workspace { background: ${quickWallpaper() === "missing" ? "#141414" : `#000000${dim}`}; }

#rail-nav { border-color: var(--rice-line); border-width: 0 1px 0 0; }
${servers}
${home}
${folders}
#sidebar-nav { border-color: var(--rice-line); border-width: 0 1px 0 0; border-radius: 0; }
#guild-header-row { border-color: var(--rice-line); border-width: 0 0 1px 0; }
#mh.kchannel-list.*kcat-* { color: #ebebeb; }
#member-list-aside { background: #00000000; border-color: var(--rice-line); border-width: 0 0 0 1px; }

#user-panels-host { left: 72px; bottom: 0; padding-right: 56px; }
#user-panels { background: #00000000; border-radius: 0; border-color: var(--rice-line); border-width: 1px 1px 0 0; padding-left: 0; padding-right: 0; }
#mute-chevron, #deafen-chevron { width: 16px; }
#mute-button div, #deafen-button div { background-tint: #ffffff6a; }
#account-row { gap: 0; padding-left: 4px; padding-right: 2px; }

#composer-area { padding: 0; margin: 0; }
#composer-backing { background: #00000000; border-radius: 0; border-color: var(--rice-line); border-width: 1px 0 0 0; }
/* Discord runs the messages 16px under the bar, which it draws solid. This one is see-through, so they stop at its line */
#chat-messages-document { padding-bottom: 16px; }
#composer-scroller { padding-left: 30px; }
#composer-scroller::before { content: "❯"; position: absolute; left: 14px; top: 16px; color: #d6d6d6; font-family: "Iosevka"; font-size: 18px; font-weight: 600; line-height: 20px; }

${hide(options.hideBell, "#tb-bell")}${hide(options.hideInbox, "#inbox")}${hide(options.hideGift, "GiftIcon > div")}${hide(options.hideApps, "#apps")}${hide(options.hideSticker, "#sticker")}${hide(options.hideStore, "#dm-nitro-row, #dm-shop-row, #dm-quests")}${hide(options.hideQuestBar, "#quest-bar")}${hide(options.hideAddServer, "#rail-add")}${hide(options.hideDiscover, "#rail-discover")}${hide(options.hideVideoCall, "#tb-video-call")}
/* the start of a DM's header: the call button in the camera's place, the rice bowl in the call button's, and the
   camera, when it shows, in front of both. The bowl is there on a Sunbird that puts plugin buttons in DMs */
#tb-voice-call { position: relative; left: 40px; }
#tb-video-call { position: relative; left: -80px; }
#sunbird-header-dm-* { position: relative; left: -200px; }
/* and it is a floating window like the dialogs: one thin frame around both panes, the page's title in a slim bar */
#layer-trap-user-settings > #*-scrim > #* > #el, #layer-trap-user-settings #*-scrim > #* > div:not([id]) { padding-top: 0; border: 1px solid #ffffff33; border-radius: 8px 8px 0 0; overflow: hidden; background: #141414e0; }
#user-settings-sidebar-landmark { border-color: var(--rice-line); border-width: 0 1px 0 0; }
#layer-trap-user-settings > #*-scrim > #* > #el > #el > #el:first-child { border-color: var(--rice-line); border-width: 0 0 1px 0; }
/* drawn like the rice's own window: one sheet that lets a little of the app through, a path over the
   list, tabs from edge to edge, a # in front of a page's sections and a status bar along the bottom */
#user-settings-*, #layer-trap-user-settings > #*-scrim > #* > div > div { background: #14141400; }
#user-settings-search { background: #ffffff0a; border: 1px solid #ffffff1f; }
#user-settings-close { background: #14141400; width: 26px; height: 26px; margin-top: -3px; }
#user-settings-close svg { width: 16px; height: 16px; }
#user-settings-sidebar-landmark::before { content: "~/.config/discord/"; height: 49px; padding: 15px 16px 0 16px; border-color: var(--rice-line); border-width: 0 0 1px 0; color: #808080; font-size: 14px; line-height: 18px; }
#user-settings-sidebar, #user-settings-sidebar-scroller { padding-left: 0; padding-right: 0; margin-left: 0; margin-right: 0; }
#user-settings-sidebar-scroller ButtonBase > #us-*, #user-settings-sidebar-scroller ButtonBase > #sunbird-* { border-radius: 0; height: 30px; min-height: 30px; padding-left: 8px; }
#user-settings-sidebar-scroller > #*-list-item > #*-below { margin-left: 16px; }
#user-settings-sidebar-footer { padding-left: 9px; padding-right: 9px; }
#user-settings-content-anchor #settings-category-anchor-* { position: relative; }
#user-settings-content-anchor #settings-category-anchor-*::before { content: "#"; position: absolute; left: -20px; top: 12px; color: #808080; font-size: 20px; line-height: 24px; }
/* Discord makes it as big as a small window: this leaves room around it, and the page follows. The room at the sides
   is a border in the colour of --background-scrim, because Discord's dimming gets as narrow as the window. The
   boxes inside it differ between a narrow and a wide window, and only a named one takes ::before, so the status bar
   hangs on the numbered box around them. A faint line of Discord's own frame is left just below it */
#layer-trap-user-settings { border-width: 0 24px; border-color: #000000b3; }
#layer-trap-user-settings #*-scrim > #* { padding: 32px 0 41px 0; }
#layer-trap-user-settings #*-scrim > #*::before { content: "SETTINGS"; position: absolute; left: 0; bottom: 14px; width: 84px; height: 27px; padding: 5px 0 0 13px; background: ${accent()}; color: #141414; font-size: 13px; line-height: 18px; font-weight: 600; }
#layer-trap-user-settings #*-scrim > #*::after { content: "esc close"; position: absolute; left: 84px; right: 0; bottom: 14px; height: 27px; padding: 5px 0 0 14px; background: #141414e0; border-color: #ffffff33; border-width: 0 1px 1px 0; color: #808080; font-size: 13px; line-height: 18px; }

#mana-modal-content > div > div > #el { background: #121212f2; border: 1px solid #ffffff33; border-radius: 8px; overflow: hidden; }
#mana-modal-content > div > div > #el > #mh.0.0.0.0 { border-color: var(--rice-line); border-width: 0 0 1px 0; padding: 7px 100px 7px 14px; margin: -24px -80px 0 -24px; }
#mana-modal-content > div > div > #el > #el { margin-top: -7px; margin-right: -8px; }
#mana-modal-content > div > div > #el > #el svg { width: 16px; height: 16px; }
#mana-modal-content > div > div > #el > div:not([id]) { border-color: var(--rice-line); border-width: 1px 0 0 0; padding-top: 12px; padding-bottom: 12px; }
#overlay-trap-* > div > div > #el, #overlay-trap-* ScaleFade > div > div > #el { background: #121212f2; border: 1px solid #ffffff33; border-radius: 8px; }
#emoji-picker-dialog { background: #121212f2; border: 1px solid #ffffff33; border-radius: 8px; }
#emoji-picker-trap, #emoji-picker { background: #121212f2; }
#chat-item > #msg { margin-left: 4px; border-radius: 11px; }
${solidWithoutWallpaper}
`;
}

// ---------------------------------------------------------------------------------------------------
// the wallpaper for when the plugin shows the look itself (the theme file has its own copy of this), as a
// block of Quick CSS for Sunbird's shader-background plugin: the picture covering the window, shaded where
// the misty sky is brightest, with a little film grain. No quotes or
// apostrophes inside the shader: Sunbird's CSS reader would take them for the start of a string.
// RICE_BLUR and RICE_GRAIN are numbers the block is written with: shader-background reads no @param from
// Quick CSS, so the shader cannot ask for them. The dim is not in here: the look draws it, so its slider
// needs no new block

const WALLPAPER_SHADER = `fn rice_noise(p: vec2f) -> f32 {
   var q = fract(vec3f(p.x, p.y, p.x) * 0.1031);
   q = q + dot(q, vec3f(q.y, q.z, q.x) + 33.33);
   return fract((q.x + q.y) * q.z);
}

fn rice_picture(pos: vec2f) -> vec3f {
   let uv = sunbird_cover(pos);
   let radius = RICE_BLUR * sunbird.scale;
   if (radius < 0.5) {
      return sunbird_image(uv).rgb;
   }
   // how far one window pixel is in the picture, then two rings of six samples around the middle
   let size = sunbird_image_size();
   let step = 1.0 / (size * max(sunbird.resolution.x / size.x, sunbird.resolution.y / size.y));
   var sum = sunbird_image(uv).rgb;
   for (var i = 0; i < 6; i++) {
      let a = f32(i) * 1.0471976;
      let near = vec2f(cos(a), sin(a)) * radius * 0.5;
      let far = vec2f(cos(a + 0.5235988), sin(a + 0.5235988)) * radius;
      sum = sum + sunbird_image(uv + near * step).rgb + sunbird_image(uv + far * step).rgb;
   }
   return sum / 13.0;
}

@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
   let p = pos.xy / sunbird.resolution;
   var color = rice_picture(pos.xy);

   // shade: darker around the top right, then towards the edges
   let sky = 0.4 * (1.0 - clamp(length((p - vec2f(0.7, 0.0)) / vec2f(0.6, 0.8)), 0.0, 1.0));
   let edge = 0.45 * clamp((length((p - vec2f(0.6, 0.4)) / 0.8485281) - 0.35) / 0.65, 0.0, 1.0);
   color = color * (1.0 - sky) * (1.0 - edge);

   // grain: the same for a pixel every frame, so it does not flicker
   let grain = (rice_noise(floor(pos.xy / sunbird.scale)) - 0.5) * 0.035 * RICE_GRAIN;
   return vec4f(clamp(color + grain, vec3f(0.0), vec3f(1.0)), 1.0);
}
}
`;

/** The Quick CSS that draws the wallpaper with the wallpaper tab's numbers. */
function wallpaperCss() {
  return `/**
 * @name discord-rice wallpaper
 * @image ${WALLPAPER_FILE}
 */
@shader background {
const RICE_BLUR: f32 = ${options.blur.toFixed(1)};
const RICE_GRAIN: f32 = ${options.grain ? "1.0" : "0.0"};

${WALLPAPER_SHADER}`;
}

/**
 * The same as the line of Sunbird's themes.json that holds the Quick CSS. Sunbird's settings have no box for
 * it, so that file is the only way in, and there the block has to be one JSON string.
 */
function wallpaperLine() {
  return `"quick_css": ${JSON.stringify(wallpaperCss())}`;
}

/**
 * Where the wallpaper comes from. With the look through the theme file: "file", or "over" when Quick CSS
 * holds a wallpaper block, which goes over the theme file's. With the plugin's own look, whether Quick CSS
 * holds the block: "set" with these numbers, "other" with others, or "missing".
 */
function wallpaperState() {
  const quick = quickWallpaper();
  if (via !== "file" || quick === "unknown") return quick;
  return quick === "missing" ? "file" : "over";
}

/** Whether Quick CSS holds the wallpaper block: "set", "other", "missing", or "unknown" when it can't be read. */
function quickWallpaper() {
  let quick = "";
  try {
    quick = phoenix.themes?.quickCss() ?? "";
  } catch {
    return "unknown";
  }
  const block = quick.includes("@shader background");
  const plain = (/** @type {string} */ text) => text.replace(/\s+/g, " ").trim();
  if (plain(quick).includes(plain(wallpaperCss()))) return "set";
  return block ? "other" : "missing";
}

// ---------------------------------------------------------------------------------------------------
// applying

/**
 * What is hidden through Sunbird's own switch, and the function that shows it again: both call buttons at once.
 * The video call button alone goes by its name, with a rule.
 * @type {(() => void) | null}
 */
let showCalls = null;

/**
 * Whether the look should go the plugin's own way because the rice window is open: only that way can carry
 * the rules that lay the window out. It needs the wallpaper in Quick CSS, or the window would cost the
 * wallpaper for as long as it is open.
 */
function ownForWindow() {
  return Boolean(panel) && !["missing", "unknown"].includes(quickWallpaper());
}

/** Whether this plugin has Sunbird put Iosevka in the place of Discord's font. */
let fontHeld = false;

/**
 * Has Sunbird itself put Iosevka in the place of Discord's font, on top of the look's own @font-face lines.
 * Sunbird forgets a look's font files whenever the look changes and reads them again a moment later. On
 * Discord 2.0.101989 most text was seen to go back to Discord's font after the rice window closed, and to
 * stay so. A font a plugin asks for is not forgotten when the look changes. Only with the theme file there:
 * the fonts folder comes with it, and without the files Discord would fall back to a third font.
 * @param {Phoenix.Themes} themes
 */
function holdFont(themes) {
  const fonts = phoenix.fonts;
  try {
    if (!fonts || !fonts.supported()) return;
    const wanted =
      options.on && options.font === "iosevka" && themes.list().some(entry => entry.id === THEME_FILE);
    if (wanted === fontHeld) return;
    if (wanted) fonts.set({ main: "Iosevka", mono: "Iosevka" });
    else fonts.clear();
    fontHeld = wanted;
  } catch (error) {
    phoenix.log.warn(`discord-rice: font: ${error}`);
  }
}

function apply() {
  const themes = phoenix.themes;
  if (!themes || !themes.supported()) {
    phoenix.ui.toast("discord-rice: this Discord build can't be themed");
    return;
  }
  const before = via;
  holdFont(themes);
  try {
    if (!options.on) {
      via = "off";
      // the rice's own window keeps its layout while it is open
      if (panel) themes.setCss(windowCss());
      else themes.clear();
    } else if (!ownForWindow() && applyFile(themes)) {
      via = "file";
    } else {
      via = "own";
      if (!themes.setCss(lookCss() + windowCss())) phoenix.log.warn("discord-rice: Sunbird took nothing from the look");
    }
  } catch (error) {
    phoenix.ui.toast(`discord-rice: ${error}`);
  }
  // the wallpaper came from the theme file until now, and the plugin's own look has none without Quick CSS
  if (before === "file" && via === "own" && wallpaperState() === "missing") {
    phoenix.ui.toast("discord-rice: the theme file can't show that, so the wallpaper now needs one more step. see the wallpaper tab");
  }
  const plain = options.on && sunbirdFolders();
  if (plain && !releasePlainFolders && folderUi.plainFolderIcons) {
    try {
      releasePlainFolders = folderUi.plainFolderIcons();
    } catch (error) {
      phoenix.log.warn(`discord-rice: plain folders: ${error}`);
    }
  } else if (!plain && releasePlainFolders) {
    releasePlainFolders();
    releasePlainFolders = null;
  }
  const hideCalls = options.on && options.hideCalls;
  if (hideCalls && !showCalls) {
    showCalls = phoenix.ui.hide("dm.call");
  } else if (!hideCalls && showCalls) {
    showCalls();
    showCalls = null;
  }
}

let applyQueued = false;

/** Applies soon, once, however many changes a dragged slider sends. */
function applySoon() {
  if (applyQueued) return;
  applyQueued = true;
  phoenix.sleep(60).then(() => {
    applyQueued = false;
    apply();
    // the window says which way the look went and where the wallpaper comes from
    updatePanel();
  });
}

// ---------------------------------------------------------------------------------------------------
// the window, drawn like the old rice's: a config file open in a terminal.
//
// Sunbird gives a JavaScript plugin a fixed set of rows for a window (text, a box of code, a row of
// buttons, a text box), one under the other. The window is built from those rows, and then laid out by
// theme rules of its own: Sunbird's rules reach its own windows too, the body by "#sunbird-panel-<id>", a
// row by its place in the body and a button by "#sunbird-modal-btn-<row>-<button>". So the row of tab
// buttons becomes the list down the left side, a row of small buttons becomes a slider's blocks, a tick box
// is a button without a box around it, and the last row is the status bar.
//
// Those rules travel with the plugin's own look. While the theme file shows the look instead, the plugin
// can add no rules, and the window shows the same rows plainly, one under the other.

/** @typedef {{ s: Phoenix.PageSection, css?: (row: string, index: number) => string }} Row */

/** @type {Phoenix.FloatingPanelHandle | null} */
let panel = null;
let tab = String(store.get("tab") ?? "about");
/** What is typed in the colour box and not a full colour yet. */
let colourDraft = options.colour;
/** "reset defaults" was pressed once and waits for the second press. */
let resetArmed = false;
let resetTurn = 0;

/** The old rice's bowl. */
const BOWL = [
  "        (   (   (",
  "       )   )   )",
  "        (   (   (",
  "      .-'''''''''-.",
  "   .-'  . ' . ' .  '-.",
  " (_____________________)",
  "  \\                   /",
  "   '.               .'",
  "     '-._________.-'",
];

/** The values the old rice's sliders stop at. */
const CORNERS = [0, 1, 2, 3, 4, 6, 8, 10, 12];
const DIM = Array.from({ length: 21 }, (_, step) => step / 20);
const BLUR = [0, 3, 6, 9, 12, 15, 18, 21, 24];
/** The home logos, in the old rice's order. */
const HOME_ICONS = [
  "arch", "alpine", "artix", "cachyos", "debian", "endeavouros", "fedora", "garuda", "gentoo", "kali", "manjaro",
  "mint", "nixos", "nobara", "opensuse", "popos", "ubuntu", "void", "zorin", "tux", "discord",
];

/** The old window's sizes: 880 by 600, a 37px title bar, a 168px list of tabs, names in a 125px column. */
const WINDOW_WIDTH = 880;
const WINDOW_HEIGHT = 600;
const BAR = 37;
const SIDE = 168;
const NAMES = 125;
/** Where a description starts when it is beside its tick box. */
const BESIDE = 200;
const STATUS = 25;
/** Under this width the old window put its list of tabs above the page instead of beside it. */
const NARROW_WIDTH = 620;
/** The tall row of tabs the narrow window draws under the title bar. */
const TAB_ROW = 31;
/** How much lower the page starts in the narrow window, clearing the tabs and reset line. */
const NARROW_HEAD = TAB_ROW + 30;
/** What Sunbird draws above a window's rows: its own title row and the space around it. */
const SUNBIRD_HEAD = 41;
/** Its colours, brightest text to faintest, then the lines and the selection. */
const T1 = "#fafafa";
const T2 = "#ebebeb";
const T4 = "#a3a3a3";
const T5 = "#808080";
const LINE = "#ffffff1f";
/** The selection colour: the theme's accent, so a colour of your own colours the window too. */
const SEL = () => tint(0.877, 0.09, "#d6d6d6");
const INK = "#141414";
const HOVER = "#ffffff0f";
const NONE = "#00000000";
/** The window's own dark surface, so scrolled rows never show through its fixed bars. */
const PANEL_BG = "#141414";
const RED = "#df7e86";

/** Whether the window's own layout rules are in force. */
const styled = () => via !== "file";

/** Discord's window size in points, from the host when it has phoenix.ui.windowSize. */
let windowPoints = null;

/** Reads the window size once; leaves the last one in place when the host can't say. */
function readWindowSize() {
  try {
    const size = typeof phoenix.ui.windowSize === "function" ? phoenix.ui.windowSize() : null;
    if (size && Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0) {
      windowPoints = { width: size.width, height: size.height };
    }
  } catch {}
  return windowPoints;
}

/**
 * The rice window's box: the old 880 by 600, shrunk to 94% of Discord's width and 88% of its height when
 * Discord's window is smaller, as the old CSS's min(880px, 94vw) / min(600px, 88vh) did.
 * @returns {{ width: number, height: number, narrow: boolean }}
 */
function windowBox() {
  if (!windowPoints) return { width: WINDOW_WIDTH, height: WINDOW_HEIGHT, narrow: false };
  const width = Math.max(500, Math.min(WINDOW_WIDTH, Math.round(windowPoints.width * 0.94)));
  const height = Math.max(340, Math.min(WINDOW_HEIGHT, Math.round(windowPoints.height * 0.88)));
  return { width, height, narrow: width <= NARROW_WIDTH };
}

/**
 * The corner that puts the rice window in the middle of Discord's window, or the top left one when the host
 * can't say how big Discord's window is: a rule moves it from there (see windowCss).
 * @returns {{ x: number, y: number }}
 */
function windowCorner() {
  if (!windowPoints) return { x: 0, y: 0 };
  const box = windowBox();
  return {
    x: Math.max(0, Math.round((windowPoints.width - box.width) / 2)),
    y: Math.max(0, Math.round((windowPoints.height - box.height) / 2)),
  };
}

/** The narrow window's state, for rows that stack their label above their buttons. */
const narrowWindow = () => styled() && windowBox().narrow;
/** A button of the window, as a rule names it. */
const button = (/** @type {number} */ row, /** @type {number} */ at) => `#sunbird-modal-btn-${row}-${at}`;
/** Sunbird multiplies every corner by the corner size over 8, so one meant in pixels is written that much bigger. */
const corner = (/** @type {number} */ px) =>
  options.on && options.corners > 0 ? `${Math.round((px * 80) / options.corners) / 10}px` : `${px}px`;
/** How wide words are in the window's font: Iosevka at 13px, where every character is 6.5px. */
const wide = (/** @type {string} */ text) => Math.ceil(text.length * 6.5);
/**
 * Words drawn on a named part by a rule, in the old window's font. Discord's buttons bring a font, size and
 * weight of their own that no rule reaches, so a laid-out button has a blank label and its words come from
 * here. Without a colour they take the part's, and follow it under the mouse.
 */
const words = (/** @type {string} */ part, /** @type {string} */ text, /** @type {number} */ left, /** @type {number} */ top, more = "") =>
  `${part} { content: "${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"; position: absolute; left: ${left}px; top: ${top}px; font-family: "Iosevka"; font-size: 13px; line-height: 19px; ${more} }`;
/** A button's own box, emptied: what is left is a place to press. */
const blank = (/** @type {string} */ id, /** @type {number} */ width, /** @type {number} */ height, more = "") =>
  `${id} { width: ${width}px; min-width: 0; height: ${height}px; min-height: 0; padding: 0; border-width: 0; border-radius: 0; background: ${NONE}; ${more} }`;
/** A button's label: its own in the plain window, blank where the rules draw it. */
const label = (/** @type {string} */ text) => (styled() ? " " : text);
/** One of a few: a thin box, filled when it is the chosen one. */
const pill = (/** @type {string} */ id, /** @type {string} */ text, /** @type {boolean} */ chosen) => {
  const shape = `width: ${wide(text) + 20}px; min-width: 0; height: 23px; min-height: 0; padding: 0; border-radius: ${corner(Math.min(options.corners, 3))};`;
  return chosen
    ? `${id}, ${id}:hover { ${shape} border: 1px solid ${SEL()}; background: ${SEL()}; color: ${INK}; }
${words(`${id}::before`, text, 9, 2, "font-weight: 600;")}`
    : `${id} { ${shape} border: 1px solid ${LINE}; background: ${NONE}; color: ${T4}; }
${id}:hover { background: ${NONE}; border-color: #ffffff33; color: ${T2}; }
${words(`${id}::before`, text, 9, 2)}`;
};

/** One option changed: keep it, show it, and draw the window again. */
function change(/** @type {keyof typeof DEFAULTS} */ key, /** @type {unknown} */ value) {
  setOption(key, /** @type {never} */ (value));
  applySoon();
  redraw();
}

/** "── name ─────": a heading's line in the plain window. Iosevka's characters are all one width, so it can fill the page. */
function rule(/** @type {string} */ name) {
  return `── ${name} ${"─".repeat(Math.max((options.font === "iosevka" && options.on ? 110 : 44) - name.length, 4))}`;
}

/**
 * A line of dim text. `inset` moves it in from the left, under a control or a tick box's name.
 * @returns {Row}
 */
function faint(/** @type {string} */ text, inset = 0, above = 6) {
  return {
    s: { type: "text", title: text, text: "" },
    css: row => `${row} { margin-top: ${above}px; padding-left: ${inset}px; }\n${row} > div { color: ${T5}; }`,
  };
}

/** A box of code with the box taken off: the one kind of row with a name, so rules can draw on it. */
const bareCode = (/** @type {number} */ index, more = "") =>
  `#sunbird-code-${index} { padding: 0; border-width: 0; border-radius: 0; background: ${NONE}; ${more} }`;

/**
 * A heading inside a tab: its name, and a line from there to the right edge.
 * @returns {Row}
 */
function heading(/** @type {string} */ name) {
  if (!styled()) return faint(rule(name), 0, 16);
  return {
    s: { type: "code", monospace: true, text: `── ${name}` },
    css: (row, index) =>
      `${row} { margin-top: ${compact() ? 20 : 24}px; margin-bottom: ${compact() ? 0 : -4}px; }
${bareCode(index, `color: ${T5};`)}
#sunbird-code-${index}::after { content: ""; position: absolute; left: ${Math.round((name.length + 4) * 6.25)}px; right: 0; top: 9px; height: 1px; background: ${LINE}; }`,
  };
}

/**
 * What every tab starts with: "# name" and a line about it.
 * @returns {Row[]}
 */
function lead(/** @type {string} */ text) {
  if (!styled()) return [{ s: { type: "text", text: `# ${tab}` } }, faint(text, 0, 2)];
  return [
    {
      s: { type: "code", monospace: true, text: " " },
      css: (row, index) =>
        `${bareCode(index, "height: 22px;")}
${words(`#sunbird-code-${index}::before`, "#", 0, 0, `color: ${T5}; font-size: 15px; font-weight: 600; line-height: 22px;`)}
${words(`#sunbird-code-${index}::after`, tab, 15, 0, `color: ${T1}; font-size: 15px; font-weight: 600; line-height: 22px;`)}`,
    },
    {
      s: { type: "code", monospace: true, text },
      css: (row, index) => `${row} { margin-top: 2px; }\n${bareCode(index, `color: ${T5};`)}`,
    },
  ];
}

/**
 * Whether tick boxes have their description beside them instead of under them. The hide tab is a long list,
 * and the window's title bar and list of tabs would scroll away with it: this way it needs no scrolling. The
 * longest description takes 430px, so a window with less room keeps them under the names.
 */
const compact = () => tab === "hide" && styled() && !narrowWindow() && windowBox().width >= SIDE + 44 + BESIDE + 430;

/**
 * "[x] name": a tick box, with what it does under its name, or beside it in a long list (see compact).
 * @param {keyof typeof DEFAULTS} key
 * @returns {Row[]}
 */
function check(key, /** @type {string} */ name, /** @type {string} */ description = "") {
  const on = options[key] === true;
  const box = on ? "[x]" : "[ ]";
  /** @type {Row[]} */
  const rows = [
    {
      s: { type: "buttons", buttons: [{ label: label(`${box} ${name}`), onPress: () => change(key, !on) }] },
      css: (row, index) =>
        `${row} { margin-top: ${compact() ? 7 : 10}px; }
${blank(button(index, 0), wide(`${box} ${name}`), 19)}
${button(index, 0)}:hover { background: ${NONE}; }
${words(`${button(index, 0)}::before`, box, 0, 1, on ? `color: ${T1}; font-weight: 600;` : `color: ${T5};`)}
${words(`${button(index, 0)}::after`, name, 26, 1, `color: ${on ? T2 : T4};`)}`,
    },
  ];
  if (description && compact()) {
    const { s } = faint(description);
    // up beside the tick box, which is 19px high
    rows.push({ s, css: row => `${row} { margin-top: -17px; margin-left: ${BESIDE}px; }\n${row} > div { color: ${T5}; }` });
  } else if (description) rows.push(faint(description, styled() ? 26 : 0, styled() ? 2 : 0));
  return rows;
}

/**
 * A row with its name on the left, as the old window's settings are. Laid out, the name is drawn from the
 * row's first button, one column to its left.
 * @param {Phoenix.PageButton[]} buttons
 * @param {(index: number) => string} look the rules for its buttons
 * @returns {Row[]}
 */
function field(/** @type {string} */ name, /** @type {string} */ description, buttons, look, gap = 4, edge = 1) {
  const narrow = narrowWindow();
  /** @type {Row[]} */
  const rows = [
    {
      s: { type: "buttons", title: styled() ? undefined : name, buttons },
      css: (row, index) =>
        `${row} { margin-top: ${narrow ? 32 : 14}px; padding-left: ${narrow ? 0 : NAMES}px; }
${row} > div { gap: ${gap}px; align-items: center; }
${look(index)}
${words(`${button(index, 0)}::after`, name, narrow ? 0 : -NAMES - edge, narrow ? -18 : 2 - edge, `width: ${wide(name) + 4}px; color: ${T2};`)}`,
    },
  ];
  if (description) rows.push(faint(description, styled() && !narrow ? NAMES : 0, edge ? 5 : 6));
  return rows;
}

/**
 * One of a few: a row of boxes, the chosen one filled.
 * @param {keyof typeof DEFAULTS} key
 * @param {[value: string, text: string][]} choices
 * @returns {Row[]}
 */
function choice(key, /** @type {string} */ name, /** @type {string} */ description, choices) {
  return field(
    name,
    description,
    choices.map(([value, text]) => ({
      label: label(text),
      primary: !styled() && options[key] === value,
      onPress: () => change(key, value),
    })),
    index => choices.map(([value, text], at) => pill(button(index, at), text, options[key] === value)).join("\n"),
  );
}

/**
 * A slider drawn as blocks, one per value it stops at: ‹ ▮▮▮█▯▯▯ › 3px. The arrows step it. Laid out, every
 * block is a button of its own and a press on one goes straight there; plain, the blocks are one button that
 * steps on and starts over after the last.
 * @param {keyof typeof DEFAULTS} key
 * @param {number[]} values
 * @param {(value: number) => string} show
 * @returns {Row[]}
 */
function range(key, /** @type {string} */ name, /** @type {string} */ description, values, show) {
  const value = Number(options[key]);
  const at = Math.max(0, values.findIndex(stop => stop >= value - 1e-9));
  const go = (/** @type {number} */ to) => change(key, values[Math.min(Math.max(to, 0), values.length - 1)]);
  const next = () => go(at === values.length - 1 ? 0 : at + 1);
  if (!styled()) {
    const cells = values.map((_, index) => (index < at ? "▮" : index === at ? "█" : "▯")).join("");
    return field(
      name,
      description,
      [
        { label: "‹", onPress: () => go(at - 1) },
        { label: `${cells}  ${show(values[at])}`, onPress: next },
        { label: "›", onPress: () => go(at + 1) },
      ],
      () => "",
    );
  }
  const last = values.length + 1;
  const shown = show(values[at]);
  return field(
    name,
    description,
    [
      { label: " ", onPress: () => go(at - 1) },
      ...values.map((_, index) => ({ label: " ", onPress: () => go(index) })),
      { label: " ", onPress: () => go(at + 1) },
      { label: " ", onPress: next },
    ],
    index =>
      [
        ...[0, last].map(
          step =>
            `${blank(button(index, step), 13, 19, `margin: 0 4px 0 ${step ? 4 : 0}px; color: ${T5};`)}
${button(index, step)}:hover { background: ${NONE}; color: ${T1}; }
${words(`${button(index, step)}::before`, step ? "›" : "‹", 2, 0)}`,
        ),
        ...values.map(
          (_, cell) =>
            `${blank(button(index, cell + 1), 9, 16)}
${button(index, cell + 1)} { border-radius: ${corner(1)}; background: ${cell < at ? T4 : cell === at ? T1 : LINE}; }
${button(index, cell + 1)}:hover { background: ${T2}; }`,
        ),
        `${blank(button(index, last + 1), Math.max(wide(shown), 33), 19)}
${button(index, last + 1)}:hover { background: ${NONE}; }
${words(`${button(index, last + 1)}::before`, shown, 0, 0, `color: ${T2};`)}`,
      ].join("\n"),
    2,
    0,
  );
}

/**
 * A row of ordinary buttons, drawn as the old window's boxes.
 * @param {Phoenix.PageButton[]} buttons
 * @returns {Row}
 */
function actions(buttons) {
  return {
    s: {
      type: "buttons",
      buttons: styled() ? buttons.map(each => ({ ...each, label: " ", primary: false })) : buttons,
    },
    css: (row, index) =>
      `${row} { margin-top: 14px; }\n${row} > div { gap: 4px; }\n${buttons.map((each, at) => pill(button(index, at), each.label, false)).join("\n")}`,
  };
}

/** The bowl and a fetch-style summary side by side, as on the old rice's about tab. */
function aboutText() {
  const wallpaper = {
    file: "misty forest",
    over: "from Quick CSS, over the theme file's",
    set: "misty forest",
    other: "your own Quick CSS",
    missing: "not set, see the wallpaper tab",
    unknown: "?",
  };
  const shown = { file: "through the theme file", own: "by the plugin", off: "-" };
  const rows = [
    ["theme", options.on ? `discord-rice ${PLUGIN_VERSION}` : "off"],
    ...(themeFileBehind() ? [["theme file", "older, run the installer again"]] : []),
    ["shown", shown[via]],
    ["client", "Discord Phoenix, through Sunbird"],
    ["wm", "tiled, no gaps"],
    ["font", options.font === "iosevka" ? "Iosevka" : "Discord's own"],
    ["colors", options.colours === "custom" ? accent() : "greyscale"],
    ["corners", `${options.corners}px`],
    ["wallpaper", wallpaper[wallpaperState()]],
  ];
  const fetch = ["rice@discord", "------------", ...rows.map(([name, value]) => name.padEnd(11) + value)];
  const lines = [];
  for (let line = 0; line < Math.max(BOWL.length, fetch.length); line++) {
    lines.push(`${(BOWL[line] ?? "").padEnd(28)}${fetch[line] ?? ""}`.trimEnd());
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------------------
// folder looks

/** What a newer Sunbird adds to phoenix.ui: a picture for a folder, its own plain folders, and a row in a folder's menu. */
const folderUi = /** @type {{ setFolderIcon?: (folder: string, url: string) => () => void, plainFolderIcons?: () => () => void, addMenuAction?: (row: { target: string, label: string, onPress: (menu: { id: string, folderId?: string }) => void }) => () => void }} */ (
  /** @type {unknown} */ (phoenix.ui)
);
/** The pictures showing now: a folder's id, and what takes its picture away. */
const folderPictures = /** @type {Map<string, () => void>} */ (new Map());
/** The folder the servers tab picks a look for: the one whose menu was used last. */
let lookFolder = "";
/** Gives Sunbird's own plain folders back, while they are held. */
let releasePlainFolders = /** @type {(() => void) | null} */ (null);

/**
 * Whether Sunbird draws the plain folders and not the rice's rules. A rule can't tell one folder from
 * another, so the rules' folder icon would lie over every folder's picture; Sunbird's plain folders leave
 * a folder with a picture alone. So Sunbird draws them from the first look on, and the rules do until then.
 */
function sunbirdFolders() {
  return options.plainFolders && folderPictures.size > 0 && !!folderUi.plainFolderIcons;
}

/** A folder's saved look, the name of a picture, or "" for Discord's own grid. */
function folderLook(/** @type {string} */ folder) {
  const look = store.get("folder." + folder);
  return typeof look === "string" && /^(icon|ascii)-[a-z-]+$/.test(look) ? look : "";
}

/** Shows a folder's saved look, or takes its picture away when it has none. */
function showFolderLook(/** @type {string} */ folder) {
  const remove = folderPictures.get(folder);
  if (remove) remove();
  folderPictures.delete(folder);
  const look = folderLook(folder);
  if (!look || !folderUi.setFolderIcon) return;
  try {
    folderPictures.set(folder, folderUi.setFolderIcon(folder, `${LOOKS_URL}${look}.png`));
  } catch (error) {
    phoenix.log.warn(`discord-rice: folder look: ${error}`);
  }
}

/** Keeps a folder's look and shows it. */
function setFolderLook(/** @type {string} */ folder, /** @type {string} */ look) {
  if (look) store.set("folder." + folder, look);
  else store.delete("folder." + folder);
  const before = sunbirdFolders();
  showFolderLook(folder);
  // the first look hands the plain folders to Sunbird, and the last one gone hands them back to the rules
  if (before !== sunbirdFolders()) apply();
  redraw();
}

/**
 * The looks to pick from, for the folder whose menu was used last: the old rice's icons and ASCII tags.
 * @returns {Row[]}
 */
function folderRows() {
  if (!folderUi.setFolderIcon) {
    return [faint("a look per folder needs a newer Sunbird than this one: it has no way for a plugin to set a folder's picture yet.", 0, 16)];
  }
  if (!lookFolder) {
    return [heading("folder look"), faint("right-click a folder in the server list and pick Folder look.")];
  }
  const now = folderLook(lookFolder);
  const picks = (/** @type {string} */ name, /** @type {[look: string, text: string][]} */ looks) =>
    field(
      name,
      "",
      looks.map(([look, shown]) => ({
        label: label(shown),
        primary: !styled() && now === look,
        onPress: () => setFolderLook(lookFolder, look),
      })),
      // a rule's text can't hold a backslash, so the pill shows the set-minus sign, which Iosevka draws the same
      index => looks.map(([look, shown], at) => pill(button(index, at), shown.replace(/\\/g, "∖"), now === look)).join("\n"),
    );
  return [
    heading("folder look"),
    faint(
      options.plainFolders && !folderUi.plainFolderIcons
        ? "for the folder you right-clicked. this Sunbird can't show a picture under plain folders: switch plain folders off above to see it."
        : "for the folder you right-clicked. the picture takes the place of its folder icon, or its 2×2 grid, while the folder is closed.",
    ),
    ...picks("icon", [["", "none"], ...LOOKS.map(([, , drawing]) => /** @type {[string, string]} */ ([`icon-${drawing}`, drawing]))]),
    ...picks("ascii", LOOKS.map(([name, ascii]) => /** @type {[string, string]} */ ([`ascii-${name}`, ascii]))),
  ];
}

/** Opens a tab. */
function openTab(/** @type {string} */ name) {
  tab = name;
  resetArmed = false;
  store.set("tab", name);
  redraw();
}

/** Closes the window, and with it the rules that lay it out. */
function closePanel() {
  sizeWatch++;
  if (panel) panel.close();
  panel = null;
  apply();
}

/**
 * The window's own title bar, in place of Sunbird's: the name, the file it pretends to edit, and a line
 * under them. Only the laid-out window has it.
 * @returns {Row[]}
 */
function bar() {
  return [
    {
      s: { type: "code", monospace: true, text: " " },
      css: (row, index) =>
        `${row} { position: absolute; left: 0; right: 0; top: 0; }
${bareCode(index, `height: ${BAR}px; border-color: ${LINE}; border-width: 0 0 1px 0; background: ${PANEL_BG};`)}
${words(`#sunbird-code-${index}::before`, "discord-rice", 14, 8, `color: ${T1}; font-weight: 600;`)}
${words(`#sunbird-code-${index}::after`, `~/.config/discord-rice/${tab}.conf`, 102, 8, `color: ${T5};`)}`,
    },
    {
      s: { type: "buttons", buttons: [{ label: "", onPress: closePanel }] },
      css: (row, index) =>
        `${row} { position: absolute; right: 8px; top: 7px; }
${blank(button(index, 0), 24, 23, `border-radius: ${corner(Math.min(options.corners, 3))}; color: ${T4};`)}
${button(index, 0)}:hover { background: ${HOVER}; color: ${T1}; }
${words(`${button(index, 0)}::before`, "✕", 5, 1, "font-size: 15px;")}`,
    },
  ];
}

/**
 * The list of tabs: down the left side when the window is laid out, a row of buttons when it is plain.
 * @returns {Row}
 */
function tabs() {
  return {
    s: {
      type: "buttons",
      buttons: TABS.map((name, index) => ({
        label: label(`${index + 1}  ${name}`),
        primary: !styled() && name === tab,
        onPress: () => openTab(name),
      })),
    },
    css: (row, index) =>
      narrowWindow()
        ? `${row} { position: absolute; left: 0; right: 0; top: ${BAR - 1}px; height: ${TAB_ROW - 1}px; padding: 5px 8px; border-color: ${LINE}; border-width: 0 0 1px 0; background: ${PANEL_BG}; }
${row} > div { flex-direction: row; flex-wrap: wrap; gap: 4px; }
${TABS.map((name, at) => {
  const id = button(index, at);
  const chosen = name === tab;
  const width = wide(`${at + 1}  ${name}`) + 12;
  return `${blank(id, width, 21, chosen ? `background: ${SEL()}; color: ${INK};` : `color: ${T4};`)}
${id}:hover { ${chosen ? `background: ${SEL()}; color: ${INK};` : `background: ${HOVER}; color: ${T2};`} }
${words(`${id}::before`, String(at + 1), 6, 2, `color: ${chosen ? "#1414148c" : T5};${chosen ? " font-weight: 600;" : ""}`)}
${words(`${id}::after`, name, 18, 2, chosen ? "font-weight: 600;" : "")}`;
}).join("\n")}`
        : `${row} { position: absolute; left: 0; top: ${BAR - 1}px; bottom: ${STATUS}px; width: ${SIDE}px; padding: 8px 0; border-color: ${LINE}; border-width: 0 1px 0 0; background: ${PANEL_BG}; }
${row} > div { flex-direction: column; flex-wrap: nowrap; gap: 1px; }
${TABS.map((name, at) => {
  const id = button(index, at);
  const chosen = name === tab;
  return `${blank(id, SIDE - 1, 27, chosen ? `background: ${SEL()}; color: ${INK};` : `color: ${T4};`)}
${id}:hover { ${chosen ? `background: ${SEL()}; color: ${INK};` : `background: ${HOVER}; color: ${T2};`} }
${words(`${id}::before`, String(at + 1), 14, 3, `color: ${chosen ? "#1414148c" : T5};${chosen ? " font-weight: 600;" : ""}`)}
${words(`${id}::after`, name, 31, 3, chosen ? "font-weight: 600;" : "")}`;
}).join("\n")}`,
  };
}

/**
 * The old rice's "reset defaults", which asks twice: at the foot of the list of tabs.
 * @returns {Row}
 */
function reset() {
  const text = resetArmed ? "↺ sure? click again" : "↺ reset defaults";
  return {
    s: {
      type: "buttons",
      buttons: [
        {
          label: label(text),
          danger: !styled() && resetArmed,
          onPress: () => {
            const turn = ++resetTurn;
            if (!resetArmed) {
              resetArmed = true;
              redraw();
              phoenix.sleep(4000).then(() => {
                if (turn !== resetTurn) return;
                resetArmed = false;
                redraw();
              });
              return;
            }
            resetArmed = false;
            for (const key of Object.keys(DEFAULTS)) setOption(/** @type {never} */ (key), /** @type {never} */ (DEFAULTS[key]));
            colourDraft = "";
            apply();
            updatePanel();
          },
        },
      ],
    },
    css: (row, index) =>
      narrowWindow()
        ? `${row} { position: absolute; right: 14px; top: ${BAR + TAB_ROW - 1 + 4}px; }
${blank(button(index, 0), Math.max(wide(text) + 16, 100), 21, `background: ${PANEL_BG}; color: ${resetArmed ? RED : T5};`)}
${button(index, 0)}:hover { background: ${PANEL_BG}; color: ${resetArmed ? RED : T2}; }
${words(`${button(index, 0)}::before`, text, 0, 2)}`
        : `${row} { position: absolute; left: 14px; bottom: ${STATUS + 8}px; }
${blank(button(index, 0), SIDE - 28, 25, `color: ${resetArmed ? RED : T5};`)}
${button(index, 0)}:hover { background: ${NONE}; color: ${resetArmed ? RED : T2}; }
${words(`${button(index, 0)}::before`, text, 0, 4)}`,
  };
}

/**
 * The status bar along the bottom. Its "RICE" block and the version on the right are drawn by the window's
 * rules, so the box itself leaves room for them.
 * @returns {Row}
 */
function status() {
  const shown = { file: "through the theme file", own: "by the plugin", off: "discord's own look" };
  const state = `theme ${options.on ? "on" : "off"}`;
  const small = `font-family: "Iosevka"; font-size: 12px; line-height: 17px;`;
  return {
    s: {
      type: "code",
      monospace: true,
      text: styled() ? `${state}    ${shown[via]}` : ` RICE  │  ${state}  │  ${shown[via]}  │  discord-rice ${PLUGIN_VERSION}`,
    },
    css: (row, index) =>
      `${row} { position: absolute; left: 0; right: 0; bottom: 0; }
#sunbird-code-${index} { height: ${STATUS}px; padding: 3px 12px 3px 60px; border-radius: 0; border-color: ${LINE}; border-width: 1px 0 0 0; background: ${PANEL_BG}; color: ${T5}; }
#sunbird-code-${index}::before { content: "RICE"; position: absolute; left: 0; top: 0; height: ${STATUS - 1}px; padding: 3px 12px 0 12px; background: ${SEL()}; color: ${INK}; font-weight: 600; ${small} }
#sunbird-code-${index}::after { content: "discord-rice ${PLUGIN_VERSION}"; position: absolute; right: 12px; top: 3px; color: ${T5}; ${small} }`,
  };
}

/** @returns {Row[]} */
function body() {
  if (tab === "look") {
    /** @type {Row[]} */
    const rows = [
      ...lead("font, corners, colours and the window. changes show straight away."),
      ...choice("font", "font", "iosevka is the terminal font the theme is drawn for.", [
        ["iosevka", "iosevka"],
        ["discord", "discord's own"],
      ]),
      ...range("corners", "corners", "avatars and pills stay round.", CORNERS, value => (value === 0 ? "sharp" : `${value}px`)),
      ...choice("colours", "colours", "grey, or one colour of your own for buttons, links and pings.", [
        ["grey", "grey"],
        ["custom", "custom"],
      ]),
    ];
    if (options.colours === "custom") {
      rows.push({
        s: {
          type: "field",
          title: "colour",
          description: "as #rrggbb, like #7aa2f7. it applies once it is a full colour.",
          value: colourDraft,
          onInput: text => {
            colourDraft = text;
            if (/^#[0-9a-fA-F]{6}$/.test(text.trim())) {
              setOption("colour", text.trim());
              applySoon();
            }
          },
        },
        css: row => `${row} { margin-top: 14px; }`,
      });
    }
    rows.push(
      heading("window"),
      ...check("greyDots", "grey window dots", "instead of yellow / green / red. they light up on hover."),
      ...choice("drag", "drag window by", "the top edge of the whole window and the gap left of the window dots, and the whole header wherever Sunbird can do that. a grip makes the gap wider.", [
        ["edge", "edge and gap"],
        ["grip", "a wider grip"],
      ]),
    );
    return rows;
  }

  if (tab === "wallpaper") {
    const state = wallpaperState();
    const note = {
      file:
        "the wallpaper comes from the theme file. darken, blur and grain act at once, and there is nothing to paste. " +
        "this window is drawn plainly, because Sunbird would drop the wallpaper for its own layout. to have both, put the wallpaper into Quick CSS too:",
      over:
        "Sunbird's Quick CSS still holds a wallpaper block, and it goes over the theme file's: blur and grain stay as that block has them. " +
        "quit Discord, take the quick_css line out of themes.json (one folder above the themes folder), and they follow the sliders below, but this window is then drawn plainly.",
      set: "the wallpaper block is in Sunbird's Quick CSS, with the blur and grain below.",
      other: "Sunbird's Quick CSS holds a wallpaper block with another blur or grain, or another wallpaper. to use the ones below, put a new line in place of the old one:",
      missing: "Sunbird's Quick CSS has no wallpaper block yet, so the window is plain dark. to put it there:",
      unknown: "could not read Sunbird's Quick CSS.",
    };
    const about =
      via === "file"
        ? "Sunbird's shader-background plugin draws it as the theme file says."
        : "Sunbird's shader-background plugin draws it from a block in Sunbird's Quick CSS, which only you can put there. " +
          "darken acts at once; blur and grain are part of the block." +
          (whyOwn ? ` (a block, because ${whyOwn}.)` : "");
    // Sunbird keeps its Quick CSS in a file and has no box for it, and it writes that file while Discord runs
    const steps =
      state === "file" || state === "missing" || state === "other"
        ? [
            "1. press copy the wallpaper line, then quit Discord all the way, from its tray icon too.",
            "2. open themes.json in a text editor. it is one folder above the themes folder.",
            "3. paste the line right after the first {, or over the quick_css line if there is one. put a comma after it unless only a } follows.",
            "4. save, and start Discord again.",
          ]
        : [];
    /** @type {Phoenix.PageButton[]} */
    const buttons = [
      {
        label: "open themes folder",
        onPress: () => {
          try {
            phoenix.themes?.openThemesDir();
          } catch (error) {
            phoenix.ui.toast(`discord-rice: ${error}`);
          }
        },
      },
      { label: "check again", onPress: redraw },
    ];
    if (via !== "file" || state === "file") {
      buttons.unshift({
        label: "copy the wallpaper line",
        primary: state !== "set" && state !== "file",
        onPress: () => {
          phoenix.ui.copy(wallpaperLine());
          phoenix.ui.toast("copied. it goes into themes.json, with Discord closed");
        },
      });
    }
    return [
      ...lead("the picture behind everything."),
      faint(`image: ${WALLPAPER_FILE} in Sunbird's themes folder. put any PNG or JPEG there under that name. ${about}`, 0, 10),
      state === "set" || state === "file"
        ? faint(note[state])
        : { s: { type: "notice", title: "quick css", text: note[state] }, css: row => `${row} { margin-top: 10px; }` },
      ...steps.map(step => faint(step)),
      ...range("dim", "darken", "raise it if text gets hard to read.", DIM, value => `${Math.round(value * 100)}%`),
      ...range("blur", "blur", "blurs the wallpaper, like a see-through terminal on hyprland or niri.", BLUR, value => (value ? `${value}px` : "off")),
      ...check("grain", "film grain", "a little noise over the wallpaper."),
      actions(buttons),
    ];
  }

  if (tab === "hide") {
    return [
      ...lead("[x] = hidden. changes show straight away."),
      heading("channel header"),
      ...check("hideInbox", "inbox button"),
      ...check("hideBell", "notification bell", "right-click a channel for the same settings."),
      ...check(
        "hideVideoCall",
        "video call button",
        via === "file" && themeFileBehind()
          ? "in DMs. this one needs the new theme file: run the installer again."
          : "in DMs. voice call stays; turn your camera on once in the call.",
      ),
      ...check("hideCalls", "both call buttons", "in DMs, voice and video."),
      heading("chat bar"),
      ...check("hideGift", "gift button"),
      ...check("hideApps", "apps button", "the apps / activities launcher."),
      ...check("hideSticker", "sticker button"),
      heading("lists"),
      ...check("hideQuestBar", "quests", "the card above your user panel."),
      ...check("hideStore", "nitro, shop, quests tabs", "the rows at the top of the DM list."),
      heading("server list"),
      ...check("hideAddServer", "add a server button", "the + under your servers. invites still work; untick to create one."),
      ...check("hideDiscover", "discover button", "the compass under your servers."),
    ];
  }

  if (tab === "servers") {
    return [
      ...lead("the server list on the left."),
      ...check("plainFolders", "plain folders", "a closed folder shows a folder icon instead of a 2×2 grid."),
      ...check("narrowServers", "narrow server list", "52px with smaller icons, as in the old rice. off is Discord's 72px."),
      ...choice(
        "homeIcon",
        "home logo",
        "your distro on the home button. discord brings back discord's own.",
        HOME_ICONS.map(name => [name, name === "popos" ? "pop!_os" : name]),
      ),
      ...folderRows(),
      faint("not in Phoenix yet: hiding single servers, b/w icons. Sunbird's rules can't tell one server from another.", 0, 16),
    ];
  }

  return [
    ...lead("what's running, and a few tips."),
    {
      s: { type: "code", text: aboutText(), monospace: true },
      css: (row, index) =>
        `${row} { margin-top: 12px; }\n${bareCode(index, `color: ${T2};`)}`,
    },
    heading("status"),
    ...check(
      "on",
      "theme",
      wallpaperState() === "file"
        ? "off brings back Discord's own look, without the wallpaper."
        : "off brings back Discord's own look. a wallpaper in Quick CSS stays behind it.",
    ),
    heading("tips"),
    faint("· drag Discord's window by its top edge, by the gap left of the window dots, or by any empty part of the header if your Sunbird can do that."),
    faint("· the wallpaper is a file in Sunbird's themes folder: the wallpaper tab opens it.", 0, 2),
    faint(
      "· not in Phoenix yet, because Sunbird has no way to do them: per-server hiding, blur behind menus, " +
        "a light bar on the menu item under the mouse, times in [brackets], a home logo that turns.",
      0,
      2,
    ),
  ];
}

/** Every row of the window, top to bottom. The first few and the last are placed around the others. */
function rows() {
  return [...(styled() ? bar() : []), tabs(), reset(), ...body(), status()];
}

/** @returns {Phoenix.PageSection[]} */
function sections() {
  return rows().map(row => row.s);
}

/**
 * What Sunbird draws around the rows. The laid-out window brings its own title bar, so Sunbird's is left
 * empty and the rows are moved up over it. It sits in the middle of Discord's window, as the old one did,
 * and does not move.
 * @returns {Phoenix.FloatingPanelChrome & { title: string }}
 */
function chrome() {
  const box = windowBox();
  return styled()
    ? { title: "\u00a0", closable: false, minimizable: false, dismissOnOutsidePress: true, drag: "header", width: box.width, maxHeight: box.height }
    : { title: `discord-rice\u00a0\u00a0~/.config/discord-rice/${tab}.conf`, closable: true, minimizable: false, dismissOnOutsidePress: true, drag: "header", width: Math.min(730, box.width), maxHeight: "fit" };
}

/**
 * The window's own layout, as theme rules for the window that is open: the body covers the whole window
 * (Sunbird keeps 12px around it, and its own title row above), and the page starts under the title bar,
 * right of the list of tabs.
 *
 * The first rule puts the window in the middle on a Sunbird that can't say how big Discord's window is. Any
 * other gets the corner from the plugin (see windowCorner), as this rule finds nothing since Sunbird 0.8.9.
 * That box has no name: it is found as a nameless box in the last of Discord's overlays, which is where
 * Sunbird keeps its windows. A toast is an overlay after that one, so while one shows the window waits in
 * the top left corner. Naming more than the last overlay would move Discord's own popouts too.
 */
function windowCss() {
  if (!panel || !styled()) return "";
  const body = `#sunbird-panel-${panel.id}`;
  const box = windowBox();
  const top = box.narrow ? BAR + NARROW_HEAD : BAR + 14;
  const left = box.narrow ? 22 : SIDE + 22;
  const all = rows();
  // the page's room under the title bar and above the status bar sits on its first and last row: as padding
  // of the window it would be added to the height of the bars, and every page would scroll into empty space
  const first = bar().length + 3;
  return `
@font-face { font-family: "Iosevka"; src: url("fonts/Iosevka-Regular.ttf"); }
@font-face { font-family: "Iosevka"; src: url("fonts/Iosevka-SemiBold.ttf"); }
${
    windowPoints
      ? ""
      : `#workspace > div:not([id]) > div:not([id]):last-child > div:not([id]) { left: 50%; margin-left: -${box.width / 2}px; top: 50%; margin-top: -${box.height / 2}px; }`
  }
${body} { width: ${box.width - 2}px; min-height: ${box.height - 2}px; margin: -${SUNBIRD_HEAD}px -12px -12px -12px; padding: 0 22px 0 ${left}px; gap: 0; }
${all
  .map((row, index) => (row.css ? row.css(`${body} > div:nth-child(${index + 1})`, index) : ""))
  .join("\n")}
${body} > div:nth-child(${first}) { margin-top: ${top}px; }
${body} > div:nth-child(${all.length - 1}) { padding-bottom: ${STATUS + 22}px; }
`;
}

/** Draws the window's rows again. */
function updatePanel() {
  if (!panel) return;
  if (!panel.update({ ...chrome(), sections: sections() })) panel = null;
}

/** Draws the window again, rows and layout: the rules name rows by their place, so they follow every change. */
function redraw() {
  updatePanel();
  if (!panel || via === "file") return;
  try {
    const themes = phoenix.themes;
    if (themes && themes.supported()) themes.setCss((via === "own" ? lookCss() : "") + windowCss());
  } catch (error) {
    phoenix.log.warn(`discord-rice: ${error}`);
  }
}

/** Puts the laid-out window back in the middle. */
function toMiddle() {
  if (!panel || !styled()) return;
  const { x, y } = windowCorner();
  panel.move(x, y);
}

function openPanel() {
  if (panel) {
    closePanel();
    return;
  }
  if (!TABS.includes(tab)) tab = "about";
  colourDraft = options.colour;
  resetArmed = false;
  readWindowSize();
  // the laid-out window goes in the middle. Sunbird lets a window be as tall as the room under its corner,
  // which is always enough there. The plain window opens where it was left
  const middle = windowCorner();
  const x = store.get("panelX");
  const y = store.get("panelY");
  panel = phoenix.ui.showFloatingPanel({
    ...chrome(),
    sections: sections(),
    x: styled() ? middle.x : typeof x === "number" ? x : undefined,
    y: styled() ? middle.y : typeof y === "number" ? y : undefined,
    onClose: () => {
      panel = null;
      apply();
    },
    onMove: (left, top) => {
      if (styled()) {
        // the laid-out window stays in the middle, as the old one did
        toMiddle();
        return;
      }
      store.set("panelX", left);
      store.set("panelY", top);
    },
  });
  // the layout rules name the window by its number, which is known only now, and the look may change its
  // route for an open window
  apply();
  updatePanel();
  // with the theme file in use the window becomes the laid-out one only now
  toMiddle();
  watchWindowSize();
}

let sizeWatch = 0;

/** Follows Discord's window while the rice window is open, resizing and reflowing it as the old 94vw/88vh did. */
function watchWindowSize() {
  const mine = ++sizeWatch;
  const step = () => {
    if (mine !== sizeWatch || !panel) return;
    const was = windowBox();
    const from = windowCorner();
    readWindowSize();
    const now = windowBox();
    if (now.width !== was.width || now.height !== was.height || now.narrow !== was.narrow) redraw();
    const at = windowCorner();
    if (at.x !== from.x || at.y !== from.y) toMiddle();
    phoenix.sleep(250).then(step);
  };
  phoenix.sleep(250).then(step);
}

// ---------------------------------------------------------------------------------------------------
// start

// Discord's own icons are the only ones a header button can show, and it has no rice bowl: "Food" is the
// nearest.
const removeButton = phoenix.ui.addHeaderButton({
  icon: "res://ic_mana_food",
  label: "discord-rice",
  onPress: openPanel,
});

// Sunbird puts header buttons after the member list's, which a direct message doesn't have, so /rice opens the
// window from any chat. Nothing is sent: a command that returns nothing sends nothing.
/** @type {(() => void) | null} */
let removeCommand = null;
try {
  removeCommand = phoenix.commands.register({
    name: "rice",
    description: "Open or close the discord-rice window",
    execute: () => {
      openPanel();
    },
  });
} catch (error) {
  phoenix.log.info(`discord-rice: no /rice on this Sunbird: ${error}`);
}

phoenix.settings.define({
  open: {
    type: "button",
    title: "Open the discord-rice window",
    description: "The same window as the button in the channel header.",
    onPress: openPanel,
  },
});

// the saved folder looks first: with one showing, the look is applied another way (see sunbirdFolders)
for (const key of store.keys()) {
  if (key.startsWith("folder.")) showFolderLook(key.slice(7));
}

apply();

// the row in a folder's menu that opens the servers tab for that folder. A Sunbird from before folder rows
// refuses the target, and the tab then says what is missing.
/** @type {(() => void) | null} */
let removeFolderRow = null;
try {
  if (folderUi.setFolderIcon && folderUi.addMenuAction) {
    removeFolderRow = folderUi.addMenuAction({
      target: "folder",
      label: "Folder look",
      onPress: menu => {
        lookFolder = String(menu.folderId ?? menu.id ?? "");
        if (!lookFolder) return;
        tab = "servers";
        store.set("tab", tab);
        if (panel) redraw();
        else openPanel();
      },
    });
  }
} catch (error) {
  phoenix.log.info(`discord-rice: no Folder look row on this Sunbird: ${error}`);
}

// said once for each version of the theme file, when that is where the look comes from
if ((via === "file" || whyOwn.includes("older one")) && themeFileBehind() && store.get("themeTold") !== THEME_VERSION) {
  store.set("themeTold", THEME_VERSION);
  phoenix.ui.toast("discord-rice was updated, but its theme file is an older one. run the installer again to get the new one");
}

// the first start with the plugin: show the window once, as the old rice does
if (store.get("welcomed") !== true) {
  store.set("welcomed", true);
  openPanel();
}

phoenix.onUnload(() => {
  sizeWatch++;
  removeButton();
  if (removeCommand) removeCommand();
  if (panel) panel.close();
  panel = null;
  if (showCalls) showCalls();
  showCalls = null;
  if (removeFolderRow) removeFolderRow();
  for (const remove of folderPictures.values()) remove();
  folderPictures.clear();
  if (releasePlainFolders) releasePlainFolders();
  releasePlainFolders = null;
});

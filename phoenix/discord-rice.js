// @description discord-rice on Phoenix: the look, and the discord-rice window that sets it
// @version 0.5.0
// @author Plyxen
// @platform desktop

// A plugin for Sunbird (github.com/sunbird-tools/sunbird), a third-party mod for Discord Phoenix. It does
// nothing in the old Discord: Vencord and BetterDiscord use the plugins in vencord-plugins and
// betterdiscord.
//
// What it does: it applies the discord-rice look, and puts a button in the channel header that opens the
// discord-rice window, where every switch acts at once (about, look, wallpaper, hide, servers). It asks for no
// permissions, so it cannot read messages, use your account or reach the web.
//
// The look reaches Sunbird in one of two ways, and the plugin picks:
//
// 1. Through the theme file. On a Sunbird that lets a plugin set a theme file's options
//    (phoenix.themes.params and setParam, in prerelease builds from 19 December 2026 on), the plugin applies
//    discord-rice.theme.css and sets its options from the window. The wallpaper is then part of the theme
//    file, which Sunbird's shader-background plugin reads: dim, blur and grain act at once and there is
//    nothing to paste.
// 2. By itself. A theme file has at most 16 options, fewer than this window: it has none for another font,
//    the wide server list, the grip, a home logo other than Arch's, Discord's own folders, or the coloured
//    window dots. With one of those chosen, on an older Sunbird, or without the theme file, the plugin hands
//    Sunbird the finished look instead. shader-background does not see a look a plugin handed over; it does
//    see Sunbird's Quick CSS. So the wallpaper is then a block of Quick CSS, which the wallpaper tab writes
//    for you to paste once (Settings > Sunbird > Themes > Quick CSS).
//
// Next to this plugin, in Sunbird's themes folder: discord-rice.theme.css, discord-rice-wallpaper.jpg and
// the fonts folder. The theme file also works without this plugin, with its options behind the cog in
// Sunbird's Themes tab. With the plugin, leave that cog alone: the plugin puts its own choices back
// whenever it applies the look.
//
// Install: Settings > Sunbird > Plugins > Install from File, and pick this file.

const PLUGIN_VERSION = "0.5.0";
const TABS = ["about", "look", "wallpaper", "hide", "servers"];
// The drawings in fonts/discord-rice-icons.ttf, in the order of their characters (U+E000 onwards). The file is
// built by tools/build-icons.py from the drawings in the old theme; a new one goes at the end of both lists.
const ICONS = [
  "folder", "arch", "alpine", "artix", "cachyos", "debian", "endeavouros", "fedora", "garuda", "gentoo",
  "kali", "manjaro", "mint", "nixos", "nobara", "opensuse", "popos", "tux", "ubuntu", "void", "zorin",
];
/** The character a drawing has in the icon font. */
const icon = (/** @type {string} */ name) => String.fromCharCode(0xe000 + Math.max(ICONS.indexOf(name), 0));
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
  return missing;
}

/** The theme file's options, by their names there, for what is chosen here. */
function fileOptions() {
  const shown = (/** @type {boolean} */ hidden) => (hidden ? "none" : "show");
  return {
    accent: accent(),
    corners: Math.round((options.corners / 8) * 1000) / 1000,
    dim: Math.min(Math.max(options.dim, 0), 1),
    blur: options.blur,
    grain: options.grain,
    dots: "#8a8a8a",
    bell: shown(options.hideBell),
    inbox: shown(options.hideInbox),
    gift: shown(options.hideGift),
    apps: shown(options.hideApps),
    sticker: shown(options.hideSticker),
    store: shown(options.hideStore),
    questbar: shown(options.hideQuestBar),
    addserver: shown(options.hideAddServer),
    discover: shown(options.hideDiscover),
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
    const wanted = Object.entries(fileOptions());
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
// the look, as Sunbird's theme rules, for when the theme file can't show it. The names after # are Discord's own and can change with an update:
// a rule whose name is gone does nothing, and the rest keeps working.

function lookCss() {
  const hide = (/** @type {boolean} */ hidden, /** @type {string} */ selector) =>
    hidden ? `${selector} { display: none; }\n` : "";
  const dots = options.greyDots
    ? `#win-minimize::before, #win-maximize::before, #win-close::before { color: #8a8a8a; }`
    : `#win-minimize::before { color: #febc2e; }
#win-maximize::before { color: #28c840; }
#win-close::before { color: #ff5f57; }`;
  const font =
    options.font === "iosevka"
      ? `@font-face { font-family: "gg sans"; src: local("Iosevka"); }
@font-face { font-family: "gg sans mono"; src: local("Iosevka"); }`
      : "";
  // the server list is 52px wide, not 72: Discord keeps 72px for it whatever its own width, so the whole
  // body moves 20px to the left and the list 20px back to the right; the icons shrink from 48px to 40px
  const servers = options.narrowServers
    ? `#app-body { margin-left: -20px; }
#rail-nav { left: 20px; width: 52px; min-width: 52px; max-width: 52px; }
#rail, #rail-list { width: 52px; min-width: 52px; max-width: 52px; }
#rail-list #mana-tooltip-hover { left: 6px; width: 40px; height: 40px; }
#home, #udm, #guild, #folder, #rail-add, #rail-discover { padding-left: 0; padding-right: 20px; }
#home { top: 4px; }`
    : "";
  // dragging the window. Discord has one strip that drags it, and a button under that strip can't be
  // pressed, so the strip is either the thin top edge of the whole window, or a grip with room of its own
  // in the header
  const grip = options.drag === "grip";
  const reserved = grip ? 284 : 184;
  const drag = grip
    ? `#frame-drag { top: 0; left: auto; right: 170px; width: 100px; height: 48px; min-height: 48px; }
#frame-drag::before { content: "⠿"; position: absolute; left: 42px; top: 14px; color: #ffffff3d; font-family: "Iosevka"; font-size: 16px; line-height: 20px; }`
    : `#frame-drag { top: 0; left: 0; right: 0; height: 16px; min-height: 16px; }`;
  // the home button: a distro logo in place of Discord's, on the tile Discord draws. "node" is every box
  // inside that is not a container, here Discord's own icon
  const home =
    options.homeIcon !== "discord" && ICONS.indexOf(options.homeIcon) > 0
      ? `#home #home-face node { display: none; }
#home #mana-tooltip-hover::before { content: "${icon(options.homeIcon)}"; position: absolute; left: 8px; top: ${options.narrowServers ? 11 : 17}px; color: #d6d6d6; font-family: "discord-rice icons"; font-size: 24px; line-height: 24px; }`
      : "";
  // plain folders: one folder icon on a tile in place of the four small server pictures
  const folders = options.plainFolders
    ? `#folder node { display: none; }
#folder #mana-tooltip-hover { background: #ffffff0f; border-radius: 8px; }
#folder #mana-tooltip-hover::before { content: "${icon("folder")}"; position: absolute; left: ${options.narrowServers ? 10 : 14}px; top: ${options.narrowServers ? 10 : 14}px; color: #a3a3a3; font-family: "discord-rice icons"; font-size: 20px; line-height: 20px; }`
    : "";
  // the wallpaper's dim: black over the picture and under everything else, as see-through as the slider says
  const dim = Math.round(Math.min(Math.max(options.dim, 0), 1) * 255)
    .toString(16)
    .padStart(2, "0");

  return `:root {
    --bg-primary: #14141400;
    --bg-secondary: #14141414;
    --bg-tertiary: #14141429;
    --bg-elevated: #1c1c1cf2;
    --channeltextarea-background: #ffffff0a;
    --text-normal: #d6d6d6;
    --text-muted: #a3a3a3;
    --ui-border-color: #ffffff1f;
    --accent-color: ${accent()};
    --background-mod-subtle: #ffffff0f;
    --background-mod-normal: #ffffff1a;
    --background-mod-strong: #ffffff29;
    --background-modifier-hover: #ffffff0f;
    --background-modifier-active: #ffffff1a;
    --background-modifier-selected: #ffffff24;
    --radius-scale: ${(options.corners / 8).toFixed(3)};
    --rice-line: #ffffff1f;
}

@font-face { font-family: "Iosevka"; src: url("fonts/Iosevka-Regular.ttf"); }
@font-face { font-family: "Iosevka"; src: url("fonts/Iosevka-SemiBold.ttf"); }
@font-face { font-family: "discord-rice icons"; src: url("fonts/discord-rice-icons.ttf"); }
${font}

#workspace > #app-title { position: absolute; top: 8px; right: -20px; width: 120px; height: 32px; background: #00000000; padding: 0; margin: 0; }
#title-bar { background: #00000000; justify-content: flex-end; gap: 8px; padding: 0; margin: 0; height: 32px; width: 120px; }
#nav-back, #nav-forward, #title-bar #app-title, #bug-reporter { display: none; }
#channel-header { padding-right: ${reserved}px; border-color: var(--rice-line); border-width: 0 0 1px 0; }
#friends-new-gdm { margin-right: ${reserved}px; }
BalanceWidgetPill > div { margin-right: ${reserved - 4}px; }

${drag}

#window-controls { top: 8px; right: 8px; gap: 2px; }
#window-controls svg { display: none; }
#win-minimize, #win-maximize, #win-close { width: 26px; height: 32px; background: #00000000; }
#win-minimize::before, #win-maximize::before, #win-close::before { content: "●"; font-family: "Iosevka"; font-size: 22px; line-height: 22px; }
${dots}
#win-minimize:hover, #win-maximize:hover { background: #ffffff1a; }
#win-close:hover { background: #d0403c; }

#workspace { background: #000000${dim}; }

#rail-nav { border-color: var(--rice-line); border-width: 0 1px 0 0; }
${servers}
${home}
${folders}
#sidebar-nav { border-color: var(--rice-line); border-width: 0 1px 0 0; border-radius: 0; }
#guild-header-row { border-color: var(--rice-line); border-width: 0 0 1px 0; }
#member-list-aside { background: #00000000; border-color: var(--rice-line); border-width: 0 0 0 1px; }

#user-panels-host { left: 72px; bottom: 0; padding-right: 56px; }
#user-panels { background: #00000000; border-radius: 0; border-color: var(--rice-line); border-width: 1px 1px 0 0; padding-left: 0; padding-right: 0; }
#mute-chevron, #deafen-chevron { width: 16px; }
#account-row { gap: 0; padding-left: 4px; padding-right: 2px; }

#composer-area { padding: 0; margin: 0; }
#composer-backing { background: #00000000; border-radius: 0; border-color: var(--rice-line); border-width: 1px 0 0 0; }
#composer-scroller { padding-left: 30px; }
#composer-scroller::before { content: "❯"; position: absolute; left: 14px; top: 16px; color: #d6d6d6; font-family: "Iosevka"; font-size: 18px; font-weight: 600; line-height: 20px; }

${hide(options.hideBell, "#tb-bell")}${hide(options.hideInbox, "#inbox")}${hide(options.hideGift, "GiftIcon > div")}${hide(options.hideApps, "#apps")}${hide(options.hideSticker, "#sticker")}${hide(options.hideStore, "#dm-nitro-row, #dm-shop-row, #dm-quests")}${hide(options.hideQuestBar, "#quest-bar")}${hide(options.hideAddServer, "#rail-add")}${hide(options.hideDiscover, "#rail-discover")}
#user-settings-* { background: #181818; }
#user-settings-content-anchor, #user-settings-content { background: #141414; }
#user-settings-search { background: #ffffff0a; }
#user-settings-close { background: #14141400; }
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
 * Where the wallpaper comes from. With the look through the theme file: "file", or "over" when Quick CSS
 * holds a wallpaper block, which goes over the theme file's. With the plugin's own look, whether Quick CSS
 * holds the block: "set" with these numbers, "other" with others, or "missing".
 */
function wallpaperState() {
  let quick = "";
  try {
    quick = phoenix.themes?.quickCss() ?? "";
  } catch {
    return "unknown";
  }
  const block = quick.includes("@shader background");
  if (via === "file") return block ? "over" : "file";
  const plain = (/** @type {string} */ text) => text.replace(/\s+/g, " ").trim();
  if (plain(quick).includes(plain(wallpaperCss()))) return "set";
  return block ? "other" : "missing";
}

// ---------------------------------------------------------------------------------------------------
// applying

/**
 * What is hidden through Sunbird's own switch, and the function that shows it again. The call buttons have
 * no name a rule could use, so they go this way.
 * @type {(() => void) | null}
 */
let showCalls = null;

function apply() {
  const themes = phoenix.themes;
  if (!themes || !themes.supported()) {
    phoenix.ui.toast("discord-rice: this Discord build can't be themed");
    return;
  }
  const before = via;
  try {
    if (!options.on) {
      themes.clear();
      via = "off";
    } else if (applyFile(themes)) {
      via = "file";
    } else {
      if (!themes.setCss(lookCss())) phoenix.log.warn("discord-rice: Sunbird took nothing from the look");
      via = "own";
    }
  } catch (error) {
    phoenix.ui.toast(`discord-rice: ${error}`);
  }
  // the wallpaper came from the theme file until now, and the plugin's own look has none without Quick CSS
  if (before === "file" && via === "own" && wallpaperState() === "missing") {
    phoenix.ui.toast("discord-rice: the theme file can't show that, so the wallpaper now needs Quick CSS. see the wallpaper tab");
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
    redraw();
  });
}

// ---------------------------------------------------------------------------------------------------
// the window

/** @type {Phoenix.FloatingPanelHandle | null} */
let panel = null;
let tab = String(store.get("tab") ?? "about");
/** What is typed in the colour box and not a full colour yet. */
let colourDraft = options.colour;

/**
 * A switch that sets one option and applies it.
 * @param {keyof typeof DEFAULTS} key
 * @param {string} title
 * @param {string} description
 * @returns {Phoenix.PageSection}
 */
function toggle(key, title, description) {
  return {
    type: "switch",
    title,
    description,
    value: options[key] === true,
    onToggle: on => {
      setOption(key, /** @type {never} */ (on));
      applySoon();
      redraw();
    },
  };
}

/** A fetch-style summary, like the old rice's about tab. */
function aboutText() {
  const wallpaper = {
    file: "misty forest",
    over: "from Quick CSS, over the theme file's",
    set: "misty forest",
    other: "your own Quick CSS",
    missing: "not set, see the wallpaper tab",
    unknown: "?",
  };
  const shown = { file: "discord-rice, through the theme file", own: "discord-rice, by the plugin", off: "off" };
  const rows = [
    ["theme", shown[via]],
    ["plugin", `discord-rice ${PLUGIN_VERSION}`],
    ["client", "Discord Phoenix, through Sunbird"],
    ["wm", "tiled, no gaps"],
    ["font", options.font === "iosevka" ? "Iosevka" : "Discord's own"],
    ["colors", options.colours === "custom" ? accent() : "greyscale"],
    ["wallpaper", wallpaper[wallpaperState()]],
  ];
  const lines = ["rice@discord", "------------"];
  for (const [name, value] of rows) lines.push(name.padEnd(11) + value);
  return lines.join("\n");
}

/** @returns {Phoenix.PageSection[]} */
function sections() {
  if (tab === "look") {
    /** @type {Phoenix.PageSection[]} */
    const rows = [
      { type: "text", title: "# look", text: "font, corners, colours and the window. changes show straight away." },
      {
        type: "select",
        title: "font",
        description: "discord's own keeps iosevka for the prompt and the window dots.",
        value: options.font,
        options: [
          { label: "iosevka", value: "iosevka" },
          { label: "discord's own", value: "discord" },
        ],
        onChange: value => {
          setOption("font", value === "discord" ? "discord" : "iosevka");
          applySoon();
          redraw();
        },
      },
      {
        type: "slider",
        title: "corners",
        readout: options.corners === 0 ? "sharp" : `${options.corners}px`,
        min: 0,
        max: 12,
        step: 1,
        value: options.corners,
        onSlide: value => {
          setOption("corners", Math.round(value));
          applySoon();
          redraw();
        },
      },
      {
        type: "select",
        title: "colours",
        description: "grey, or one colour of your own for buttons, links and pings.",
        value: options.colours,
        options: [
          { label: "grey", value: "grey" },
          { label: "one colour of your own", value: "custom" },
        ],
        onChange: value => {
          setOption("colours", value === "custom" ? "custom" : "grey");
          applySoon();
          redraw();
        },
      },
    ];
    if (options.colours === "custom") {
      rows.push({
        type: "field",
        title: "your colour",
        description: "as #rrggbb. it applies once it is a full colour.",
        value: colourDraft,
        onInput: text => {
          colourDraft = text;
          if (/^#[0-9a-fA-F]{6}$/.test(text.trim())) {
            setOption("colour", text.trim());
            applySoon();
          }
        },
      });
    }
    rows.push(
      toggle("greyDots", "grey window dots", "instead of yellow / green / red. the close dot still turns red under the mouse."),
      {
        type: "select",
        title: "drag the window by",
        description: "Discord lets one strip drag the window, and a button under it can't be pressed. so: a thin strip along the top edge of the whole window, or a grip next to the window dots.",
        value: options.drag,
        options: [
          { label: "its top edge", value: "edge" },
          { label: "a grip in the header", value: "grip" },
        ],
        onChange: value => {
          setOption("drag", value === "grip" ? "grip" : "edge");
          applySoon();
          redraw();
        },
      },
    );
    return rows;
  }

  if (tab === "wallpaper") {
    const state = wallpaperState();
    const status = {
      file: "the wallpaper comes from the theme file. dim, blur and grain act at once, and there is nothing to paste.",
      over:
        "Sunbird's Quick CSS still holds a wallpaper block, and it goes over the theme file's: blur and grain stay as that block has them. " +
        "delete the block there (Settings > Sunbird > Themes > Quick CSS) and they follow the sliders below.",
      set: "the wallpaper block is in Sunbird's Quick CSS, with the blur and grain below.",
      other: "Sunbird's Quick CSS holds a wallpaper block with another blur or grain, or another wallpaper. to use the ones below, copy the block and paste it over the old one.",
      missing: "Sunbird's Quick CSS has no wallpaper block yet, so the window is plain dark. copy the block below and paste it there.",
      unknown: "could not read Sunbird's Quick CSS.",
    };
    const about =
      via === "file"
        ? "Sunbird's shader-background plugin draws it as the theme file says, with the numbers below."
        : "Sunbird's shader-background plugin draws it from a block of Quick CSS, which only you can paste: " +
          "Settings > Sunbird > Themes > Quick CSS. dim acts at once; blur and grain are part of the block." +
          (whyOwn ? ` (a block, because ${whyOwn}.)` : "");
    return [
      {
        type: "text",
        title: "# wallpaper",
        text: `the picture is ${WALLPAPER_FILE} in Sunbird's themes folder: put any PNG or JPEG there under that name. ${about}`,
      },
      state === "set" || state === "file"
        ? { type: "text", text: status[state] }
        : { type: "notice", title: "quick css", text: status[state] },
      {
        type: "slider",
        title: "dim",
        readout: options.dim.toFixed(2),
        min: 0,
        max: 1,
        step: 0.05,
        value: options.dim,
        onSlide: value => {
          setOption("dim", Math.round(value * 20) / 20);
          applySoon();
          redraw();
        },
      },
      {
        type: "slider",
        title: "blur",
        readout: options.blur === 0 ? "sharp" : `${options.blur}px`,
        min: 0,
        max: 24,
        step: 1,
        value: options.blur,
        onSlide: value => {
          setOption("blur", Math.round(value));
          applySoon();
          redraw();
        },
      },
      {
        type: "switch",
        title: "film grain",
        value: options.grain,
        onToggle: on => {
          setOption("grain", on);
          applySoon();
          redraw();
        },
      },
      {
        type: "buttons",
        buttons: [
          ...(via === "file"
            ? []
            : [
                {
                  label: "copy the wallpaper block",
                  primary: state !== "set",
                  onPress: () => {
                    phoenix.ui.copy(wallpaperCss());
                    phoenix.ui.toast("copied. paste it into Quick CSS in Settings > Sunbird > Themes");
                  },
                },
              ]),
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
        ],
      },
    ];
  }

  if (tab === "servers") {
    return [
      { type: "text", title: "# servers", text: "the server list. changes show straight away." },
      {
        type: "select",
        title: "home icon",
        description: "your distro's logo on the home button, or Discord's own.",
        value: options.homeIcon,
        options: [{ label: "discord's own", value: "discord" }, ...ICONS.slice(1).map(name => ({ label: name, value: name }))],
        onChange: value => {
          setOption("homeIcon", value === "discord" || ICONS.indexOf(value) > 0 ? value : "arch");
          applySoon();
          redraw();
        },
      },
      toggle("narrowServers", "narrow server list", "52px with smaller icons, as in the old rice. off is Discord's 72px."),
      toggle("plainFolders", "plain folders", "a folder shows a folder icon instead of four small server pictures."),
      toggle("hideAddServer", "hide the add a server button", "the + under your servers. hidden, an invite link still joins a server."),
      toggle("hideDiscover", "hide the discover button", "the compass under your servers."),
      {
        type: "text",
        text: "not in Phoenix yet: hiding single servers, a look per folder, grey server icons. Sunbird's rules can't tell one server or folder from another.",
      },
    ];
  }

  if (tab === "hide") {
    return [
      { type: "text", title: "# hide", text: "on = hidden. changes show straight away." },
      toggle("hideStore", "nitro, shop and quests", "the three rows at the top of the DM list."),
      toggle("hideQuestBar", "quest bar", "the quest card above your name."),
      toggle("hideGift", "gift button", "in the chat bar."),
      toggle("hideApps", "apps button", "in the chat bar."),
      toggle("hideSticker", "sticker button", "in the chat bar."),
      toggle("hideBell", "notification bell", "in the channel header. right-click a channel for its notification settings."),
      toggle("hideInbox", "inbox button", "next to the window dots."),
      toggle("hideCalls", "call buttons in DMs", "the voice and video call buttons in a DM's header. Sunbird hides both or neither."),
    ];
  }

  return [
    { type: "code", text: aboutText(), monospace: true },
    toggle(
      "on",
      "theme",
      wallpaperState() === "file"
        ? "off brings back Discord's own look, without the wallpaper."
        : "off brings back Discord's own look. a wallpaper in Quick CSS stays behind it.",
    ),
    {
      type: "text",
      text:
        "not in Phoenix yet, because Sunbird has no way to do them: a look per folder, per-server hiding, " +
        "glass menus, the solid bar on the selected channel, times in [brackets].",
    },
    {
      type: "buttons",
      buttons: [
        {
          label: "reset defaults",
          danger: true,
          onPress: () => {
            for (const key of Object.keys(DEFAULTS)) setOption(/** @type {never} */ (key), /** @type {never} */ (DEFAULTS[key]));
            colourDraft = "";
            apply();
            redraw();
          },
        },
      ],
    },
  ];
}

/** @returns {Phoenix.PanelHeaderItem[]} */
function header() {
  return TABS.map((name, index) => ({
    type: "button",
    label: `${index + 1} ${name}`,
    primary: name === tab,
    onPress: () => {
      tab = name;
      store.set("tab", name);
      redraw();
    },
  }));
}

/** The title, as wide for every tab (no-break spaces after the short names), so the tabs stay put. */
function title() {
  return `~/.config/discord-rice/${`${tab}.conf`.padEnd(14, "\u00a0")}`;
}

function redraw() {
  if (!panel) return;
  panel.setHeader(header());
  if (!panel.update({ title: title(), sections: sections() })) panel = null;
}

function openPanel() {
  if (panel) {
    panel.close();
    panel = null;
    return;
  }
  if (!TABS.includes(tab)) tab = "about";
  colourDraft = options.colour;
  const x = store.get("panelX");
  const y = store.get("panelY");
  panel = phoenix.ui.showFloatingPanel({
    title: title(),
    sections: sections(),
    header: header(),
    width: 730,
    maxHeight: "fit",
    minimizable: false,
    x: typeof x === "number" ? x : undefined,
    y: typeof y === "number" ? y : undefined,
    onClose: () => {
      panel = null;
    },
    onMove: (left, top) => {
      store.set("panelX", left);
      store.set("panelY", top);
    },
  });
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

phoenix.settings.define({
  open: {
    type: "button",
    title: "Open the discord-rice window",
    description: "The same window as the button in the channel header.",
    onPress: openPanel,
  },
});

apply();

// the first start with the plugin: show the window once, as the old rice does
if (store.get("welcomed") !== true) {
  store.set("welcomed", true);
  openPanel();
}

phoenix.onUnload(() => {
  removeButton();
  if (panel) panel.close();
  panel = null;
  if (showCalls) showCalls();
  showCalls = null;
});

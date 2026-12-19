// @description discord-rice on Phoenix: the rice button in the channel header, and its panel
// @version 0.2.0
// @author Plyxen
// @platform desktop

// A plugin for Sunbird (github.com/sunbird-tools/sunbird), a third-party mod for Discord Phoenix. It does
// nothing in the old Discord: Vencord and BetterDiscord use the plugins in vencord-plugins and
// betterdiscord.
//
// The look itself is discord-rice.theme.css, the theme file next to this one. This plugin adds what a theme
// file cannot: a button in the channel header that opens the discord-rice panel, with the theme's on/off
// switch, a font of your own, and where every other option is. It asks for no permissions, so it cannot
// read messages, use your account or reach the web.
//
// Sunbird gives a plugin no way to change a theme's settings, so the theme's options (colours, corners,
// wallpaper, what is hidden) stay where Sunbird puts them: Settings > Sunbird > Themes > the cog on
// discord-rice.
//
// Install: Settings > Sunbird > Plugins > Install from File, and pick this file.

const THEME_FILE = "discord-rice.theme.css";
const PLUGIN_VERSION = "0.2.0";
const TABS = ["about", "theme", "font"];

const store = phoenix.storage;

/**
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
function saved(key, fallback) {
  const value = store.get(key);
  return value === undefined || value === null ? fallback : /** @type {T} */ (value);
}

// ---------------------------------------------------------------------------------------------------
// the theme

/** The theme file as Sunbird lists it, or null when it is not in the themes folder. */
function themeEntry() {
  try {
    const themes = phoenix.themes;
    if (!themes || !themes.supported()) return null;
    return themes.list().find(theme => theme.id === THEME_FILE || theme.id.endsWith("/" + THEME_FILE)) ?? null;
  } catch (error) {
    phoenix.log.warn(`discord-rice: could not list the themes: ${error}`);
    return null;
  }
}

/** @param {boolean} on */
function setTheme(on) {
  const themes = phoenix.themes;
  if (!themes || !themes.supported()) {
    phoenix.ui.toast("discord-rice: this Discord build can't be themed");
    return;
  }
  try {
    if (on) {
      const entry = themeEntry();
      if (!entry) {
        phoenix.ui.toast(`discord-rice: ${THEME_FILE} is not in the themes folder`);
        return;
      }
      themes.apply(entry.id);
    } else {
      themes.clear();
    }
  } catch (error) {
    phoenix.ui.toast(`discord-rice: ${error}`);
  }
}

// ---------------------------------------------------------------------------------------------------
// fonts

/**
 * The installed family called `name`, whatever its case, or "" when there is none.
 * @param {string} name
 * @param {string[]} families
 */
function installed(name, families) {
  const wanted = name.trim().toLowerCase();
  return wanted ? families.find(family => family.toLowerCase() === wanted) ?? "" : "";
}

/**
 * Sets Discord's two fonts from what the panel saved. Empty names leave the fonts to the theme file, which
 * brings Iosevka. A family the computer doesn't have is left out: Sunbird would show the system's font for
 * it, which is further from the rice than the theme's.
 * @param {boolean} say whether to tell the user about a font that is not installed
 */
function applyFonts(say) {
  const fonts = phoenix.fonts;
  if (!fonts || !fonts.supported()) {
    if (say) phoenix.ui.toast("discord-rice: this Discord build's fonts can't be changed");
    return;
  }
  const askedMain = saved("font", "");
  const askedMono = saved("codeFont", "");
  if (!askedMain.trim() && !askedMono.trim()) {
    fonts.clear();
    return;
  }
  const families = fonts.list();
  const main = installed(askedMain, families);
  const mono = installed(askedMono, families);
  if (say) {
    for (const [asked, found] of [[askedMain, main], [askedMono, mono]]) {
      if (asked.trim() && !found) phoenix.ui.toast(`discord-rice: no font called "${asked.trim()}" is installed`);
    }
  }
  if (main || mono) fonts.set({ main, mono });
  else fonts.clear();
}

// ---------------------------------------------------------------------------------------------------
// the panel

/** @type {Phoenix.FloatingPanelHandle | null} */
let panel = null;
let tab = saved("tab", "about");
/** What was typed in the font boxes and not applied yet. */
let draftFont = saved("font", "");
let draftCodeFont = saved("codeFont", "");

/** A fetch-style summary, like the old rice's about tab. */
function aboutText() {
  const entry = themeEntry();
  const theme = entry ? (entry.active ? "discord-rice, on" : "discord-rice, off") : "discord-rice, file not found";
  const font = saved("font", "").trim() || "Iosevka (the theme's)";
  const rows = [
    ["theme", theme],
    ["plugin", `discord-rice ${PLUGIN_VERSION}`],
    ["client", "Discord Phoenix, through Sunbird"],
    ["wm", "tiled, no gaps"],
    ["font", font],
    ["colors", "greyscale"],
    ["wallpaper", "misty forest"],
  ];
  const lines = ["rice@discord", "------------"];
  for (const [name, value] of rows) lines.push(name.padEnd(11) + value);
  return lines.join("\n");
}

/** @returns {Phoenix.PageSection[]} */
function sections() {
  if (tab === "theme") {
    const entry = themeEntry();
    return [
      {
        type: "switch",
        title: "theme",
        description: entry
          ? "turns discord-rice on or off. off brings back Discord's own look."
          : `${THEME_FILE} is not in the themes folder, so there is nothing to turn on.`,
        value: !!(entry && entry.active),
        onToggle: on => {
          setTheme(on);
          redraw();
        },
      },
      {
        type: "text",
        title: "options",
        text:
          "colours, corners, the wallpaper's dim, blur and grain, and what is hidden are the theme's own " +
          "settings. Sunbird keeps them in Settings > Sunbird > Themes: press the cog on discord-rice.",
      },
      {
        type: "buttons",
        buttons: [
          {
            label: "reload theme",
            onPress: () => {
              try {
                phoenix.themes?.reload();
              } catch (error) {
                phoenix.ui.toast(`discord-rice: ${error}`);
              }
              redraw();
            },
          },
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
        ],
      },
    ];
  }
  if (tab === "font") {
    return [
      {
        type: "text",
        title: "font",
        text: "the theme brings Iosevka. for another one, type the name of a font installed on this computer and press apply. empty boxes go back to the theme's.",
      },
      {
        type: "field",
        title: "font",
        value: draftFont,
        onInput: text => {
          draftFont = text;
        },
      },
      {
        type: "field",
        title: "code font",
        description: "for code blocks.",
        value: draftCodeFont,
        onInput: text => {
          draftCodeFont = text;
        },
      },
      {
        type: "buttons",
        buttons: [
          {
            label: "apply",
            primary: true,
            onPress: () => {
              store.set("font", draftFont.trim());
              store.set("codeFont", draftCodeFont.trim());
              applyFonts(true);
              redraw();
            },
          },
          {
            label: "the theme's font",
            onPress: () => {
              draftFont = "";
              draftCodeFont = "";
              store.set("font", "");
              store.set("codeFont", "");
              applyFonts(false);
              redraw();
            },
          },
        ],
      },
    ];
  }
  return [
    { type: "code", text: aboutText(), monospace: true },
    {
      type: "text",
      text: "the rice on Discord Phoenix. the look is the theme file; this button is the plugin. options are in the theme tab.",
    },
  ];
}

/** @returns {Phoenix.PanelHeaderItem[]} */
function header() {
  return TABS.map(name => ({
    type: "button",
    label: name,
    primary: name === tab,
    onPress: () => {
      tab = name;
      store.set("tab", name);
      redraw();
    },
  }));
}

function redraw() {
  if (!panel) return;
  panel.setHeader(header());
  if (!panel.update({ title: "discord-rice", sections: sections() })) panel = null;
}

function openPanel() {
  if (panel) {
    panel.close();
    panel = null;
    return;
  }
  if (!TABS.includes(tab)) tab = "about";
  draftFont = saved("font", "");
  draftCodeFont = saved("codeFont", "");
  panel = phoenix.ui.showFloatingPanel({
    title: "discord-rice",
    sections: sections(),
    header: header(),
    width: 420,
    maxHeight: "fit",
    minimizable: false,
    x: saved("panelX", undefined),
    y: saved("panelY", undefined),
    onClose: () => {
      panel = null;
    },
    onMove: (x, y) => {
      store.set("panelX", x);
      store.set("panelY", y);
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
    title: "Open the discord-rice panel",
    description: "The same panel as the button in the channel header.",
    onPress: openPanel,
  },
});

applyFonts(false);

// the first start with the plugin: show the panel once, as the old rice does
if (!saved("welcomed", false)) {
  store.set("welcomed", true);
  openPanel();
}

phoenix.onUnload(() => {
  removeButton();
  if (panel) panel.close();
  panel = null;
  const fonts = phoenix.fonts;
  if (fonts && fonts.supported()) fonts.clear();
});

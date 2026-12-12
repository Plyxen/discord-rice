// @description discord-rice on Phoenix: the rice's fonts, and Nitro, Shop, Quests and the gift button hidden
// @version 0.1.0
// @author Plyxen
// @platform desktop

// EXPERIMENTAL AND UNTESTED. A plugin for Sunbird (github.com/sunbird-tools/sunbird), a third-party mod
// for Discord Phoenix. Written from Sunbird's plugin API (crates/runtime/phoenix.d.ts, read on
// 2026-12-12) and checked against its types, never run in Discord Phoenix. It does nothing in the old
// Discord: Vencord and BetterDiscord use the plugins in vencord-plugins and betterdiscord.
//
// It does the two things the Phoenix theme file next to it cannot: fonts and hiding. It asks for no
// permissions, so it cannot read messages, use your account or reach the web.
//
// Install: Settings > Sunbird > install a plugin from a file, and pick this file.

// What Sunbird can hide on desktop, by its own names. The old theme hides more (the quest card,
// nameplates, the apps button, the bell...), which Sunbird has no name for.
const STORE_TABS = ["dm.nitro", "dm.shop", "dm.quests"];
const GIFT_BUTTON = ["composer.gift"];
const CALL_BUTTONS = ["dm.call"];

const settings = phoenix.settings.define({
  font: {
    type: "text",
    title: "Font",
    description: "A font installed on this computer, by name. Empty for Discord's own.",
    default: "Iosevka",
    onChange: () => applyFonts(true),
  },
  codeFont: {
    type: "text",
    title: "Code font",
    description: "The same, for code blocks.",
    default: "Iosevka",
    onChange: () => applyFonts(true),
  },
  hideStoreTabs: {
    type: "switch",
    title: "Hide Nitro, Shop and Quests",
    description: "The three rows at the top of the DM list.",
    default: true,
    onChange: applyHiding,
  },
  hideGiftButton: {
    type: "switch",
    title: "Hide the gift button",
    description: "In the chat bar.",
    default: true,
    onChange: applyHiding,
  },
  hideCallButtons: {
    type: "switch",
    title: "Hide the call buttons in a DM",
    description: "Both of them: Sunbird cannot hide the camera and keep the voice call, as the old theme does.",
    default: false,
    onChange: applyHiding,
  },
});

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
 * Sets Discord's two fonts. A family the computer doesn't have is left out: Sunbird would show the
 * system's font for it, which is further from the rice than Discord's own.
 * @param {boolean} say whether to tell the user about a font that is not installed
 */
function applyFonts(say) {
  const fonts = phoenix.fonts;
  if (!fonts || !fonts.supported()) {
    if (say) phoenix.ui.toast("discord-rice: this Discord build's fonts can't be changed");
    return;
  }
  const families = fonts.list();
  const main = installed(settings.font, families);
  const mono = installed(settings.codeFont, families);
  if (say) {
    for (const [asked, found] of [[settings.font, main], [settings.codeFont, mono]]) {
      if (asked.trim() && !found) phoenix.ui.toast(`discord-rice: no font called "${asked.trim()}" is installed`);
    }
  }
  if (main || mono) fonts.set({ main, mono });
  else fonts.clear();
}

/**
 * What is hidden now: Sunbird's name for it, and the function that shows it again.
 * @type {Map<string, () => void>}
 */
const hidden = new Map();

/**
 * @param {string[]} ids
 * @param {boolean} hide
 */
function setHidden(ids, hide) {
  for (const id of ids) {
    const show = hidden.get(id);
    if (hide && !show) {
      hidden.set(id, phoenix.ui.hide(id));
    } else if (!hide && show) {
      show();
      hidden.delete(id);
    }
  }
}

function applyHiding() {
  setHidden(STORE_TABS, settings.hideStoreTabs);
  setHidden(GIFT_BUTTON, settings.hideGiftButton);
  setHidden(CALL_BUTTONS, settings.hideCallButtons);
}

applyFonts(false);
applyHiding();

phoenix.onUnload(() => {
  for (const show of hidden.values()) show();
  hidden.clear();
});

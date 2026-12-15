/*
 * discord-rice (https://github.com/Plyxen/discord-rice)
 * Copyright (c) 2026 Pota
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// The DiscordRice settings, and what they do: theme variables set on <body> (and the two colours on <html>)
// from a small style sheet, and the ASCII wallpaper. The settings window (ui.tsx) only reads and writes these.

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";
import { showToast } from "@webpack/common";

export const THEME_FILE = "discord-rice.theme.css";
// the colours file: what a wallpaper colour tool (matugen, pywal, wallust...) writes into the themes folder
export const COLOURS_FILE = "discord-rice-colours.theme.css";
// the online-theme link (Settings → Vencord → Themes → Online Themes), served by jsDelivr from the repo
export const THEME_LINK = "https://cdn.jsdelivr.net/gh/Plyxen/discord-rice@main/discord-rice.theme.css";
// this repo's theme file, from wherever it is served (jsDelivr, GitHub's raw files or pages): not another
// theme that merely has the same file name, such as somebody's own copy of it
export function isOurLink(link: string) {
    try {
        const url = new URL(link);
        return url.pathname.endsWith("/" + THEME_FILE) && /plyxen/i.test(url.hostname + url.pathname);
    } catch {
        return false;
    }
}

// Is this a whole link to a picture, as opposed to one that is still being typed? Anything used as the
// wallpaper is asked for from that site straight away, so half a link must not be.
export function isPictureLink(text: string) {
    if (text.startsWith("data:image/")) return true;
    try {
        const url = new URL(text);
        return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && url.pathname.length > 1;
    } catch {
        return false;
    }
}
export const settings = definePluginSettings({
    hideInbox: { type: OptionType.BOOLEAN, description: "Hide the inbox button", default: true, hidden: true },
    hideNameplates: { type: OptionType.BOOLEAN, description: "Hide nameplates", default: true, hidden: true },
    hideQuests: { type: OptionType.BOOLEAN, description: "Hide quests", default: true, hidden: true },
    hideClipsStatus: { type: OptionType.BOOLEAN, description: "Hide the clips line under a game's name", default: true, hidden: true },
    hideStoreTabs: { type: OptionType.BOOLEAN, description: "Hide Nitro / Shop / Quests tabs", default: true, hidden: true },
    hideGiftButton: { type: OptionType.BOOLEAN, description: "Hide the gift button", default: true, hidden: true },
    hideAppsButton: { type: OptionType.BOOLEAN, description: "Hide the apps button", default: true, hidden: true },
    hideStickerButton: { type: OptionType.BOOLEAN, description: "Hide the sticker button", default: false, hidden: true },
    hideNotificationButton: { type: OptionType.BOOLEAN, description: "Hide the notification bell", default: true, hidden: true },
    hideVideoCallButton: { type: OptionType.BOOLEAN, description: "Hide the video call button", default: true, hidden: true },
    hideAddServerButton: { type: OptionType.BOOLEAN, description: "Hide the Add a Server button", default: false, hidden: true },
    hideDiscoverButton: { type: OptionType.BOOLEAN, description: "Hide the Discover button", default: false, hidden: true },
    plainFolders: { type: OptionType.BOOLEAN, description: "Plain folder icons", default: true, hidden: true },
    monoServerIcons: {
        type: OptionType.SELECT, description: "Black-and-white server icons", hidden: true,
        options: [
            { label: "On", value: "on" },
            { label: "Colour under the mouse", value: "hover" },
            { label: "Off", value: "off", default: true }
        ]
    },
    glassMenus: { type: OptionType.BOOLEAN, description: "Frosted-glass menus", default: true, hidden: true },
    // the old checkbox, from when Arch was the only logo. Only read once, to carry "off" over to homeIcon
    archLogo: { type: OptionType.BOOLEAN, description: "Arch logo on the home button (old setting)", default: true, hidden: true },
    homeIcon: {
        type: OptionType.SELECT, description: "Logo on the home button", hidden: true,
        options: [
            { label: "Arch", value: "arch", default: true },
            { label: "Alpine", value: "alpine" },
            { label: "Artix", value: "artix" },
            { label: "CachyOS", value: "cachyos" },
            { label: "Debian", value: "debian" },
            { label: "EndeavourOS", value: "endeavouros" },
            { label: "Fedora", value: "fedora" },
            { label: "Garuda", value: "garuda" },
            { label: "Gentoo", value: "gentoo" },
            { label: "Kali", value: "kali" },
            { label: "Manjaro", value: "manjaro" },
            { label: "Linux Mint", value: "mint" },
            { label: "NixOS", value: "nixos" },
            { label: "Nobara", value: "nobara" },
            { label: "openSUSE", value: "opensuse" },
            { label: "Pop!_OS", value: "popos" },
            { label: "Ubuntu", value: "ubuntu" },
            { label: "Void", value: "void" },
            { label: "Zorin", value: "zorin" },
            { label: "Tux", value: "tux" },
            { label: "Discord's own", value: "discord" }
        ]
    },
    monoWindowControls: { type: OptionType.BOOLEAN, description: "Grey window dots", default: true, hidden: true },
    grain: { type: OptionType.BOOLEAN, description: "Film grain", default: true, hidden: true },
    font: {
        type: OptionType.SELECT, description: "Font", hidden: true,
        options: [
            { label: "Iosevka", value: "iosevka", default: true },
            { label: "Discord's own", value: "discord" }
        ]
    },
    corners: { type: OptionType.SLIDER, description: "Corners", markers: [0, 1, 2, 3, 4, 6, 8, 10, 12], default: 3, hidden: true },
    colours: {
        type: OptionType.SELECT, description: "Colours", hidden: true,
        options: [
            { label: "Grey", value: "grey", default: true },
            { label: "One colour of your own", value: "custom" },
            { label: "From a wallpaper tool (matugen, pywal, wallust...)", value: "file" }
        ]
    },
    colour: { type: OptionType.STRING, description: "Your own colour, as #rrggbb", default: "", hidden: true },
    wallpaper: { type: OptionType.STRING, description: "Wallpaper link", default: "", hidden: true },
    wallpaperDim: { type: OptionType.SLIDER, description: "Wallpaper dim", markers: [0, 0.25, 0.5, 0.75, 1], default: 0.5, hidden: true },
    wallpaperBlur: { type: OptionType.SLIDER, description: "Wallpaper blur", markers: [0, 6, 12, 18, 24], default: 0, hidden: true },
    asciiWallpaper: {
        type: OptionType.SELECT, description: "ASCII wallpaper", hidden: true,
        options: [
            { label: "Off", value: "off", default: true },
            { label: "Characters", value: "ramp" },
            { label: "Digits", value: "digits" },
            { label: "Binary", value: "binary" }
        ]
    },
    asciiSize: { type: OptionType.SLIDER, description: "ASCII character size", markers: [6, 8, 10, 12, 14, 16], default: 10, hidden: true },
    seenWelcome: { type: OptionType.BOOLEAN, description: "Welcome popup shown", default: false, hidden: true }
});

export type Store = typeof settings.store;

export const DEFAULTS: Partial<Store> = {
    hideInbox: true, hideNameplates: true, hideQuests: true, hideStoreTabs: true, hideGiftButton: true,
    hideAppsButton: true, hideStickerButton: false, hideNotificationButton: true, hideVideoCallButton: true,
    hideClipsStatus: true, hideAddServerButton: false, hideDiscoverButton: false, plainFolders: true, monoServerIcons: "off", glassMenus: true,
    archLogo: true, homeIcon: "arch", monoWindowControls: true, grain: true, font: "iosevka", corners: 3, colours: "grey",
    colour: "", wallpaper: "", wallpaperDim: 0.5, wallpaperBlur: 0, asciiWallpaper: "off", asciiSize: 10
};

// a colour as the colours option takes it: #rrggbb, nothing else, since it is written into a style sheet
export const isColour = (text: string) => /^#[0-9a-f]{6}$/i.test(text);

// a line break inside a CSS string ends it, so those are written as escapes too
const cssString = (s: string) => `"${s.replace(/["\\]/g, "\\$&").replace(/[\n\r\f]/g, c => `\\${c.charCodeAt(0).toString(16)} `)}"`;
const onOff = (b: boolean) => b ? "on" : "off";

export const FONTS: Record<string, [string, string, string]> = {
    iosevka: ["'Iosevka'", "'Iosevka'", "Iosevka"],
    discord: ["''", "''", "Discord's own"]
};

/* ---------------- ASCII wallpaper ---------------- */

let asciiUrl: string | null = null; // a blob: link, so the style sheet stays small
let asciiKey = ""; // what the wallpaper is wanted from now; a drawing made for anything else is thrown away
let asciiTimer: ReturnType<typeof setTimeout> | undefined; // the one thing waiting: a drawing, or another try
let asciiWaits = 0; // looks for the theme's own picture that found none yet
const ASCII_TRIES = [5_000, 20_000, 60_000]; // waits before trying a picture again that didn't load

function loadImage(src: string, crossOrigin: boolean) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        if (crossOrigin) img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

// the picture the wallpaper is made from: the link set here, or the theme's built-in one
function wallpaperSource() {
    const custom = settings.store.wallpaper.trim();
    if (custom) return custom;
    const value = getComputedStyle(document.documentElement).getPropertyValue("--wallpaper-default").trim();
    return value.match(/^url\((['"]?)([\s\S]*)\1\)$/)?.[2] ?? null;
}

// a small seeded random, so the digits stay put when the wallpaper is redrawn
function random(seed: number) {
    let t = (seed + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const RAMP = " .,:;-~=+*#%@";

async function drawAscii(src: string, mode: string, cell: number) {
    const img = await loadImage(src, !src.startsWith("data:"));
    await document.fonts.load(`600 ${cell}px Iosevka`).catch(() => void 0);

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.min(Math.round(screen.width * scale), 3840);
    const H = Math.min(Math.round(screen.height * scale), 2160);
    const fontPx = cell * scale;

    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d")!;
    ctx.font = `600 ${fontPx}px Iosevka, ui-monospace, monospace`;
    const cw = ctx.measureText("0").width || fontPx * 0.5;
    const ch = fontPx * 1.2;
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);

    // shrink the picture to one pixel per character, cropped to the screen's shape
    const small = document.createElement("canvas");
    small.width = cols;
    small.height = rows;
    const sctx = small.getContext("2d", { willReadFrequently: true })!;
    const ir = img.naturalWidth / img.naturalHeight;
    const or = W / H;
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
    if (ir > or) { sw = sh * or; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / or; sy = (img.naturalHeight - sh) / 2; }
    sctx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
    const px = sctx.getImageData(0, 0, cols, rows).data; // throws if the site doesn't allow reading it
    // a blurred copy, to pull out local detail: flat mist or sky alone would just turn into stripes
    sctx.filter = "blur(6px)";
    sctx.drawImage(small, 0, 0);
    const blurred = sctx.getImageData(0, 0, cols, rows).data;

    // brightness per character: part overall brightness, part detail (brightness minus its surroundings),
    // then stretched so the darkest 2% are black and the brightest 2% white
    const n = cols * rows;
    const luma = (d: Uint8ClampedArray, i: number) => (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const g = luma(px, i);
        lum[i] = 0.45 * g + 0.55 * (0.5 + (g - luma(blurred, i)) * 3);
    }
    const sorted = Float32Array.from(lum).sort();
    const lo = sorted[Math.floor(n * 0.02)];
    const hi = Math.max(sorted[Math.floor(n * 0.98)], lo + 0.01);

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "top";
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const i = y * cols + x;
            const b = Math.min(1, Math.max(0, (lum[i] - lo) / (hi - lo)));
            let char: string, alpha: number;
            if (mode === "ramp") {
                // denser characters for brighter spots, all of them a bit see-through
                const v = Math.pow(b, 1.4);
                char = RAMP[Math.round(v * (RAMP.length - 1))];
                if (char === " ") continue;
                alpha = 0.3 + 0.45 * v;
            } else {
                // the same random digits everywhere; brightness only changes how strongly they show
                const digits = mode === "binary" ? "01" : "0123456789";
                char = digits[Math.floor(random(i) * digits.length)];
                alpha = 0.05 + 0.8 * Math.pow(b, 1.8);
            }
            ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
            ctx.fillText(char, x * cw, y * ch);
        }
    }
    const blob = await new Promise<Blob | null>(resolve => out.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("Couldn't encode the ASCII wallpaper");
    return URL.createObjectURL(blob);
}

function setAsciiUrl(url: string | null) {
    if (asciiUrl) URL.revokeObjectURL(asciiUrl);
    asciiUrl = url;
}

// redraw the ASCII wallpaper when its source, style or size changes
function syncAscii() {
    const { asciiWallpaper: mode, asciiSize: cell } = settings.store;
    if (mode === "off") {
        asciiKey = "";
        clearTimeout(asciiTimer);
        setAsciiUrl(null);
        return;
    }
    const src = wallpaperSource();
    if (!src) {
        // the theme loads after plugins start, so its built-in wallpaper may not be there yet
        clearTimeout(asciiTimer);
        if (asciiWaits++ < 20) asciiTimer = setTimeout(syncAscii, 1500);
        return;
    }
    asciiWaits = 0;
    const key = `${mode}|${cell}|${src.length}|${src.slice(0, 200)}`;
    if (key === asciiKey) return;
    asciiKey = key;
    drawSoon(key, src, mode, cell, 0);
}

// Draws after a short wait, so a slider being dragged draws once. `tries` counts the times this picture
// didn't load.
function drawSoon(key: string, src: string, mode: string, cell: number, tries: number) {
    clearTimeout(asciiTimer);
    asciiTimer = setTimeout(async () => {
        let url: string | null = null;
        try {
            url = await drawAscii(src, mode, cell);
        } catch {
            // url stays empty, which is dealt with below
        }
        // The settings changed while drawing, or the plugin was switched off: whatever came of this drawing,
        // good or bad, is no longer wanted, and must not undo what a newer one did
        if (asciiKey !== key) {
            if (url) URL.revokeObjectURL(url);
            return;
        }
        if (url) {
            setAsciiUrl(url);
            return applyStyle(false);
        }
        // It failed, so the drawing that is up is of something else: the plain picture shows meanwhile
        if (asciiUrl) {
            setAsciiUrl(null);
            applyStyle(false);
        }
        // If the picture loads when nothing is read from it, the site is what forbids the reading, and
        // trying again won't help. If it doesn't load at all, the link is wrong or there is no network
        // (Discord just started, say): that is tried a few more times before saying so
        const blocked = await loadImage(src, false).then(() => true, () => false);
        if (asciiKey !== key) return;
        if (!blocked && tries < ASCII_TRIES.length) {
            asciiTimer = setTimeout(() => drawSoon(key, src, mode, cell, tries + 1), ASCII_TRIES[tries]);
            return;
        }
        showToast({
            text: blocked
                ? "Couldn't turn that wallpaper into ASCII. The site doesn't let Discord read the picture; try an imgur link."
                : "Couldn't load the wallpaper picture to turn it into ASCII. Check the link, or try an imgur link.",
            variant: "critical"
        });
    }, 300);
}

/* ---------------- colours from a file ---------------- */

// The names a colours file may give the two colours, first match wins. The first of each is the theme's
// own; the rest are what colour tools call them, so that a tool's own output can be used as it is:
// matugen's and Material You's surface and primary, pywal's and wallust's background and color4
const TINT_NAMES = ["rice-tint", "tint", "background", "surface"];
const ACCENT_NAMES = ["rice-accent", "accent", "primary", "color4"];

// One of those colours out of the file's text, as #rrggbb. The file may be CSS (--name: #hex;), JSON
// ("name": "#hex"), or plain name = #hex lines. The name must be the whole name: "primary" is not found
// in "on-primary" or "primary_container"
function colourIn(text: string, names: string[]) {
    for (const name of names) {
        const m = new RegExp(`(?<![\\w-])(?:--|\\$|@)?${name}["']?\\s*[:=]\\s*["']?#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])`, "i").exec(text);
        if (m) return "#" + (m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1].slice(0, 6)).toLowerCase();
    }
    return null;
}

// the tint and the accent in a colours file. One of them alone is used for both; none gives null
export function coloursIn(text: string): [tint: string, accent: string] | null {
    const tint = colourIn(text, TINT_NAMES);
    const accent = colourIn(text, ACCENT_NAMES);
    const one = tint ?? accent;
    return one ? [tint ?? one, accent ?? one] : null;
}

// The two colours in the colours file, while colours are set to come from it. The plugin reads the file
// itself every few seconds, so it needn't be switched on as a theme and Discord follows a new wallpaper
let fileColours: [tint: string, accent: string] | null = null;
let fileTimer: ReturnType<typeof setInterval> | undefined;

async function readColoursFile() {
    let found: typeof fileColours = null;
    try {
        const text = await VencordNative.themes.getThemeData(COLOURS_FILE);
        if (typeof text === "string") {
            found = coloursIn(text);
            // a file with no colour in it may be one the tool is half way through writing: keep what there was
            if (!found) return;
        }
    } catch {
        // no such file (yet): grey
    }
    if (!fileTimer || (found?.[0] === fileColours?.[0] && found?.[1] === fileColours?.[1])) return;
    fileColours = found;
    applyStyle(false);
}

function syncColoursFile() {
    const on = settings.store.colours === "file";
    if (on === !!fileTimer) return;
    if (on) {
        fileTimer = setInterval(readColoursFile, 3000);
        readColoursFile();
    } else {
        clearInterval(fileTimer);
        fileTimer = undefined;
        fileColours = null;
    }
}

/* ---------------- theme variables ---------------- */

let styleEl: HTMLStyleElement | null = null;

export function applyStyle(checkAscii = true) {
    const s = settings.store;
    // someone who had unticked the old "arch logo" checkbox keeps Discord's logo
    if (s.archLogo === false) {
        s.archLogo = true;
        s.homeIcon = "discord";
    }
    // the choice was called "matugen" for the one version that only took matugen's file
    if ((s.colours as string) === "matugen") s.colours = "file";
    if (checkAscii) syncColoursFile(); // starts or stops the reading of the colours file, before its colours are used
    const [font, codeFont] = FONTS[s.font] ?? FONTS.iosevka;
    const vars: Record<string, string> = {
        "--hide-nameplates": onOff(s.hideNameplates),
        "--hide-quests": onOff(s.hideQuests),
        "--hide-clips-status": onOff(s.hideClipsStatus),
        "--hide-store-tabs": onOff(s.hideStoreTabs),
        "--hide-gift-button": onOff(s.hideGiftButton),
        "--hide-apps-button": onOff(s.hideAppsButton),
        "--hide-sticker-button": onOff(s.hideStickerButton),
        "--hide-notification-button": onOff(s.hideNotificationButton),
        "--hide-video-call-button": onOff(s.hideVideoCallButton),
        "--hide-add-server-button": onOff(s.hideAddServerButton),
        "--hide-discover-button": onOff(s.hideDiscoverButton),
        "--plain-folders": onOff(s.plainFolders),
        "--mono-server-icons": s.monoServerIcons,
        "--glass-menus": onOff(s.glassMenus),
        "--home-icon": s.homeIcon,
        "--mono-window-controls": onOff(s.monoWindowControls),
        "--grain": onOff(s.grain),
        "--font": font,
        "--code-font": codeFont,
        "--corners": `${s.corners}px`,
        "--wallpaper-dim": String(s.wallpaperDim),
        "--wallpaper-blur": `${Number(s.wallpaperBlur) || 0}px`
    };
    const wallpaper = s.wallpaper.trim();
    if (asciiUrl && s.asciiWallpaper !== "off") vars["--wallpaper"] = `url(${cssString(asciiUrl)})`;
    else if (wallpaper) vars["--wallpaper"] = `url(${cssString(wallpaper)})`;

    if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = "vc-discord-rice";
    }
    // Colours go on <html>, where the theme makes its colour names. Grey switches off whatever a theme
    // file sets; a colour of your own is both the tint and the accent; "file" is the two colours read
    // from the colours file, and until there are any, whatever the theme files say is left alone
    const colour = (s.colour ?? "").trim();
    const own = s.colours === "custom" && isColour(colour) ? colour : "initial";
    const pair = s.colours === "file" ? fileColours : [own, own];
    const root = pair ? `\n:root:root {\n    --rice-tint: ${pair[0]};\n    --rice-accent: ${pair[1]};\n}` : "";

    // "html body" outranks the theme's plain "body" block, wherever the two style sheets end up
    styleEl.textContent = `html body {\n${Object.entries(vars).map(([k, v]) => `    ${k}: ${v};`).join("\n")}\n}${root}`;
    if (!styleEl.isConnected) document.head.appendChild(styleEl);

    if (checkAscii) syncAscii();
}

export function set<K extends keyof Store>(key: K, value: Store[K]) {
    settings.store[key] = value;
    applyStyle();
}

export function resetAll() {
    Object.assign(settings.store, DEFAULTS);
    applyStyle();
}

export function teardown() {
    // nothing may come back after this: no waiting drawing or retry, and a drawing under way finds that
    // its key is no longer the wanted one
    clearTimeout(asciiTimer);
    asciiKey = "";
    asciiWaits = 0;
    setAsciiUrl(null);
    clearInterval(fileTimer);
    fileTimer = undefined;
    fileColours = null;
    styleEl?.remove();
}

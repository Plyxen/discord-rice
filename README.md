# discord-rice

Discord made to look like a tiling-WM Linux rice: a theme and a few small plugins, for [Vencord](https://vencord.dev) and [BetterDiscord](https://betterdiscord.app). One installer sets up all of it, and it keeps itself up to date. Discord's new app, Phoenix, has [a version of its own](#discord-phoenix).

![discord-rice: tiled panes on a misty wallpaper, Iosevka, a fetch code block, folder icons in the server list](screenshots/discord-rice.webp)

## The theme

`discord-rice.theme.css`. One file, written against Discord's own styles. It loads nothing else but the font.

- **Tiled, no gaps.** One misty wallpaper behind the whole window, with the columns split by 1px lines. No floating panels, boxes or shadows, and no top bar. Calls show the wallpaper behind the tiles too, instead of black.
- **Greyscale.** Made to sit on a black-and-white desktop. Only status dots, unread badges and red "danger" buttons keep a muted colour. Server icons and folders keep their own colours, unless you switch **b/w icons** on.
- **Or tinted.** The greys can take a colour: one of your own, or the ones a tool such as [matugen](https://github.com/InioX/matugen) or pywal takes from your wallpaper, followed live. See [Colours](#colours).
- **Terminal touches.** Iosevka everywhere, and the chat bar is a `❯` prompt whose line lights up while you type. The selected channel is a solid bar like ranger's cursor (a faint tint for the voice channel you're in), categories are bold like directories in `ls`, and message times sit in `[brackets]`.
- **Menus like rofi.** Right-click menus, the emoji/GIF picker and other popouts are dark frosted glass with a thin border.
- **Dialogs like a terminal window.** Invite, create-channel and "are you sure?" dialogs look like the discord-rice settings window: a title bar with a line under it, a small close button, a line above the buttons, and the same glass as the menus.
- **Plain folders.** A closed folder shows a folder icon instead of a 2×2 grid of tiny server icons. With the folder plugin it can show a picture, an icon or a bit of ASCII instead.
- **ASCII wallpaper.** With the discord-rice plugin, the wallpaper can be redrawn out of characters, digits or 0s and 1s, like the fetch screenshots on r/unixporn.
- **Less clutter.** Nitro, Shop and Quests are gone from the DM list, and so are the quest card above your user panel, nameplates behind names, the notification bell in the channel header, the video call button in DMs (voice call stays), and the gift and apps buttons in the chat bar. The DM profile button hides while Discord has it greyed out.
- **Small fixes.** The game page (click the game you're playing) opens as a smaller centred window, so its close button isn't stuck under the window controls. Drag the window by the empty space in the channel header, or in the server header above the channel list. On small windows the header search box shrinks so the channel name stays readable.
- **Light on Discord.** No other theme is loaded underneath, and the rules are written and measured so that clicking around and switching channels costs about the same as with no theme at all.

### Install

You need [Vencord](https://vencord.dev) (or [Vesktop](https://github.com/Vencord/Vesktop), which has Vencord built in) or [BetterDiscord](https://betterdiscord.app). The theme works on its own; the plugins below are optional extras.

**On Discord Phoenix**, the new native app, the mod is Sunbird and the files are others, but the installer is the same. Go to [Install on Phoenix](#install-on-phoenix).

**The installer.** It first asks which Discord to set up: Sunbird (for Discord Phoenix), Vencord (with Vesktop) or BetterDiscord. Move with the arrow keys and press Enter, or tick more than one with Space first. Then it shows what there is for that one, the theme and every plugin on its own: Space ticks or unticks, Enter goes on, Left goes back, Q quits. Nothing is downloaded or changed before the last Enter. A mod you don't have can't be picked, and the menu says where to get it; the installer doesn't install Sunbird or BetterDiscord itself. With plain Discord and no mod at all, it offers to set up Vencord for you. In a window that can't show the menu (PowerShell ISE, or a very small one) you get one list and pick by number.

Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.ps1 | iex
```

Linux and macOS:

```sh
curl -fsSL https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.sh | bash
```

If you'd rather read a script before running it, download the repo and run `install.ps1` or `install.sh` from its folder; they do the same from the local files. What they do with what you ticked:

- **Vencord and Vesktop:** the theme file goes into the themes folder.
- **BetterDiscord:** the theme file and the plugins, which are single files that go into its plugins folder.
- **Sunbird, on Discord Phoenix:** its own theme file, wallpaper, fonts and plugin, and the [discord-quests](https://github.com/Plyxen/discord-quests) board. See [Install on Phoenix](#install-on-phoenix).
- **The Vencord plugins,** which are not ticked to begin with if you have Vencord without them: see [The plugins](#the-plugins). This is the only part that needs anything else installed (git and Node.js). If one is missing, the installer offers to install it and does so only if you say yes.

Then turn the theme on in Discord: **Settings → Vencord → Themes** (or **Settings → Themes** under BetterDiscord) **→ discord-rice**. In BetterDiscord, also turn the plugins on under **Settings → Plugins**.

What isn't ticked is left as it is, never removed. Run the installer again and the ticks start with what you have, so pressing Enter updates that and nothing you left out comes back. The updaters leave out what you left out, too. These options skip the menu, except `-InstallTools`, `-Orion`, `-QuestAutomation`, `-VencordDir` and `-NoInject`, which go with it:

| Windows | Linux, macOS | |
| --- | --- | --- |
| `-ThemeOnly` | `--theme-only` | The theme only. BetterDiscord still gets its updater plugin. |
| `-Plugins` | `--plugins` | Everything, the Vencord plugins too. |
| `-InstallTools` | `--install-tools` | With the plugins, install git and Node.js without asking, if they are missing. |
| `-Orion` | `--orion` | With the plugins, also add Orion without asking, or update it. See [Orion](#orion). |
| `-QuestAutomation` | `--quest-automation` | On Phoenix, turn on all three parts of discord-quests' automation without asking. See [Quests on Phoenix](#quests-on-phoenix). |
| `-VencordDir <folder>` | `--vencord-dir <folder>` | Where the Vencord source is, or where to download it to. |
| `-NoInject` | `--no-inject` | Build Vencord with the plugins, but don't point Discord at the build. |
| `-Phoenix` | `--phoenix` | Only [Discord Phoenix](#install-on-phoenix), and nothing in the other mods: everything for it but the quest automation. |
| `-Uninstall` | `--uninstall` | Remove what the installer put in. Vencord, BetterDiscord and Sunbird themselves stay. |

To pass an option to the one-line form: `curl ... | bash -s -- --plugins`, or on Windows `& ([scriptblock]::Create((irm https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.ps1))) -Plugins`. Running the installer again replaces what it installed and leaves everything else alone.

**A theme file you edited is kept.** Before replacing a theme file that is already there, the installer asks GitHub whether it is one of this repo's own versions (it sends the file's git id, nothing of the file itself). An untouched older version is simply replaced. One you changed by hand, or one GitHub couldn't say anything about, is kept next to the new file as `discord-rice.theme.css.bak`. Changes made in the discord-rice window, QuickCSS or Custom CSS aren't in the theme file and stay as they are.

**By hand, Vencord: online link.** In Discord, open **Settings → Vencord → Themes → Online Themes** and paste:

```
https://cdn.jsdelivr.net/gh/Plyxen/discord-rice@main/discord-rice.theme.css
```

**By hand, as a file.** Download `discord-rice.theme.css`, open the themes folder (**Settings → Vencord → Themes → Open Themes Folder**, or **Settings → Themes → Open Themes Folder** under BetterDiscord), drop the file in, and turn on **discord-rice** in the list. Edits to the file show up live.

### Updates

| How you have it | The theme | The plugins |
| --- | --- | --- |
| Vencord with the plugins | `RiceUpdater` replaces the theme file | `RiceUpdater` fetches them, rebuilds Vencord and offers a restart |
| The same in a Flatpak Discord | `RiceUpdater` replaces the theme file | `RiceUpdater` tells you when GitHub has new ones; run the installer again to get them (see below) |
| Vencord, online link | Vencord fetches it on every start; jsDelivr can take up to a day to pick up a new version | |
| Vencord, theme file only | Doesn't update. Use the link instead, or run the installer again | |
| BetterDiscord | `DiscordRiceUpdater` replaces the theme file | `DiscordRiceUpdater` replaces the plugin files, and BetterDiscord reloads them on the spot |

The [Phoenix version](#update-on-phoenix) has no updater; run the installer again to update it.

An install from before the updaters existed (November 2026) has neither of them: run the installer once, and it keeps itself up to date from then on.

Both updaters work the same way. Shortly after Discord starts, and every six hours after that, they ask GitHub whether this repo has a new commit, fetch what changed, check each file against GitHub's listing, and put it in place. They talk to nothing but this repo.

- **Your own changes are safe.** A file is only replaced if nobody changed it on your PC since the updater last looked at it. If you edited the theme file or a plugin, the update is held back and you are told; **Replace my changes** in the updater's settings takes it anyway, and keeps your theme file as `.bak`.
- **Check whenever you like.** The about tab of the [discord-rice window](#discord-rice-settings) says what the last check found and has a **check for updates** button, which looks on GitHub and installs what is new. When a file of yours was held back, **replace my changes** shows up next to it (click it twice).
- **You choose how.** `RiceUpdater` (under **Settings → Vencord → Plugins**) and `DiscordRiceUpdater` (behind its cog under **Settings → Plugins** in BetterDiscord) can install updates by themselves, tell you first, or not check at all. In Vencord, new plugins load when Discord restarts; the notification's click does that.
- **A Flatpak Discord can't update the plugins by itself.** It is only let into Vencord's build folder, not its source, and it can't run the build. So there `RiceUpdater` keeps the theme file up to date and, when GitHub has newer plugins than the ones Vencord was built with, says so once: run the installer again, which copies them in and builds. If you gave the Flatpak access to your home folder, the updater can fetch the new files but still not build; it says so once per update, and running the installer again (or building Vencord yourself) finishes it.
- **If building fails** anywhere else (Node.js not found from inside Discord, say), you are told once per update and it is tried again on every start; building Vencord yourself or running the installer again also finishes it.
- An updater that installs by itself means trusting this repo's future commits, like with any program that updates itself. "Tell me first" or "Don't check" are there if you'd rather not.

### Options

The easy way is inside Discord: the **rice bowl button** in the channel header, where the inbox button used to be, opens the discord-rice window, a small terminal-style settings tool with every option below. The same window is under **Settings → discord-rice** (in the Vencord section), or in BetterDiscord behind the cog of the DiscordRice plugin. It comes from the DiscordRice plugin, which also opens it once the first time you start Discord with it. Changes apply straight away.

Without the plugin, every option is a CSS variable at the top of the theme file. You can edit the file, or leave it alone and put your changes in the mod's own CSS box, which is read after the theme: **Settings → Vencord → Themes → Edit QuickCSS**, or BetterDiscord's **Custom CSS**. For example `body { --hide-sticker-button: on; --corners: 0px; }`.

| Variable | Default | What it does |
| --- | --- | --- |
| `--wallpaper` | misty forest | Any image, e.g. `url('https://i.imgur.com/....jpg')`. imgur, Pinterest (`i.pinimg.com`), github.io and raw.githubusercontent.com links work. |
| `--wallpaper-dim` | `0.5` | How dark the wallpaper is, from 0 to 1. Raise it if text is hard to read. |
| `--wallpaper-blur` | `0px` | Blurs the wallpaper, for the look of a see-through terminal on a blurring compositor such as Hyprland or niri. `12px` is a good start. |
| `--grain` | `on` | Film grain over the wallpaper. |
| `--font` | `'Iosevka'` | `''` for Discord's own. `--code-font` is the same for code blocks. |
| `--corners` | `3px` | Corner size. `0px` for dead sharp. Avatars and pills stay round. |
| `--plain-folders` | `on` | Closed folders show a folder icon. `off` brings back the 2×2 grid. |
| `--mono-server-icons` | `off` | `on` makes server icons and folders black-and-white. `hover` does too, but shows colour under the mouse. |
| `--glass-menus` | `on` | Frosted-glass menus, pickers and dialogs. `off` makes them solid. The tint and blur are `--float-tint` and `--float-blur` (in the `:root` block). |
| `--hide-quests` | `on` | The quest card above your user panel, and quest embeds in chat. |
| `--hide-nameplates` | `on` | The picture strips behind names in the member list, DM list and user panel. Shop and settings previews stay. |
| `--hide-clips-status` | `on` | The "Clips Off" / "Clips On" line under a game's name, above your user panel. The switch is still in Settings > Clips. |
| `--hide-store-tabs` | `on` | Nitro Home, Shop and Quests in the DM list. |
| `--hide-gift-button` | `on` | Gift button in the chat bar. |
| `--hide-apps-button` | `on` | Apps / activities button in the chat bar. |
| `--hide-sticker-button` | `off` | Sticker button in the chat bar. |
| `--hide-notification-button` | `on` | The bell in the channel header. Right-click a channel for the same settings. |
| `--hide-video-call-button` | `on` | The camera in the DM header. The voice call button stays, and you can turn your camera on once in the call. |
| `--hide-add-server-button` | `off` | The + under your servers. Hidden, an invite link still joins a server, but nothing creates one. |
| `--hide-discover-button` | `off` | The compass under your servers. |
| `--home-icon` | `arch` | Your distro's logo on the home button: `alpine`, `arch`, `artix`, `cachyos`, `debian`, `endeavouros`, `fedora`, `garuda`, `gentoo`, `kali`, `manjaro`, `mint`, `nixos`, `nobara`, `opensuse`, `popos`, `ubuntu`, `void`, `zorin`, or `tux` for any Linux. `discord` brings back Discord's logo. |
| `--mono-window-controls` | `on` | Grey window dots instead of red / yellow / green. `--dot-size` is their size. |
| `--corner-room` | `168px` | Room kept free at the right end of the channel header, where the inbox, plugin buttons and window dots sit now that there is no top bar (in the `:root` block). It is room for two buttons; the theme adds 40px by itself for each further one, such as Discord's "update ready" arrow or a plugin's button. |
| `--line`, `--line-focus`, `--float-border` | faint / light grey | The lines between panes, the chat bar's line while typing, and the border around menus (in the `:root` block). |
| `--mention` | faint grey band | The background of messages that ping you (in the `:root` block). |
| `--ping-floor` | `0.65` | A ping in a role's colour is never darker than this, so a black or very dark role can still be read. `0` is black, `1` is white, and `0` leaves every colour as the server set it (in the `:root` block). |

The rest of the `:root` block is the colours: text, the see-through layers and solid surfaces, the light greys that stand in for Discord's blurple, and the muted status colours, each with a comment saying where it shows up.

The wallpaper is embedded in the theme (the long line at the bottom), so it needs no hosting. `background.jpg` is the same image, at only 736×414, so for a sharper look point `--wallpaper` at a bigger copy.

### Colours

The theme is grey, and stays grey until you give it a colour. **colours** on the look tab of the discord-rice window has three choices:

- **grey**, as the theme is made.
- **custom** takes one colour, typed as `#rrggbb`.
- **from a tool** takes the colours a wallpaper colour tool makes: [matugen](https://github.com/InioX/matugen), pywal, wallust and the like.

Text, menus and dialogs get a little of the colour. The lines between the panes, the borders of menus, links, the home logo, the selection bars and the light buttons get more. How light each thing is stays as it is in grey, so text reads as well as before. Status dots, badges and "danger" keep their own colours.

Without the plugin, the two colours are CSS variables on `:root` (not on `body`, like the options above): `:root { --rice-tint: #7aa2f7; --rice-accent: #7aa2f7; }` in the mod's CSS box. `--rice-tint` is for the greys and `--rice-accent` for the parts that get more; with only the tint set, the accent is the same colour.

#### From a wallpaper tool

The plugin reads one file, `discord-rice-colours.theme.css` in the themes folder, and looks at it again every few seconds. Whatever writes that file works, there is nothing to switch on, and Discord follows a new wallpaper without a restart.

The file can be CSS, JSON or plain `name = #hex` lines. The two colours are looked for under these names, and the first one that is there is taken:

| Colour | Names |
| --- | --- |
| tint | `rice-tint`, `tint`, `background`, `surface` |
| accent | `rice-accent`, `accent`, `primary`, `color4` |

So a tool's own output can often be used as it is: pywal's `colors.css` has `background` and `color4`, and the file that steam-rice's matugen template writes has `tint` and `accent`. A colour is `#rgb`, `#rrggbb` or `#rrggbbaa`. With only one of the two in the file, it is used for both.

**matugen.** Save [`matugen/discord-rice-colours.theme.css`](matugen/discord-rice-colours.theme.css) from this repo, and add it to matugen's `config.toml` as a template that is written into the themes folder. With Vencord on Linux:

```toml
[templates.discord-rice]
input_path = '~/.config/matugen/templates/discord-rice-colours.theme.css'
output_path = '~/.config/Vencord/themes/discord-rice-colours.theme.css'
```

The template takes `surface` for the tint and `primary` for the accent. For other colours, change the two names in your copy.

**Any other tool.** Have it write a file with the two lines `--rice-tint: #...;` and `--rice-accent: #...;` to that place, from a template of its own. Or link the colours file it already writes to that name, as for pywal:

```sh
ln -s ~/.cache/wal/colors.css ~/.config/Vencord/themes/discord-rice-colours.theme.css
```

The themes folder is `~/.config/vesktop/themes` for Vesktop, `~/.config/BetterDiscord/themes` for BetterDiscord, and under `~/.var/app/com.discordapp.Discord/config/` for Discord from Flatpak. Run the tool once, then pick **from a tool** in the discord-rice window.

Without the plugin, the file has to be a theme that sets `--rice-tint` and `--rice-accent` on `:root`, which is what the matugen template writes: switch **discord-rice colours** on in the themes list, next to discord-rice. Vencord and BetterDiscord read a theme file again when it changes.

## The plugins

There are four, and they come for both mods. They're optional: the theme works without them.

| Plugin | What it does |
| --- | --- |
| DiscordRice | The settings window, the theme's switches and the ASCII wallpaper. |
| FolderPictures | A look of its own for a server folder: a picture, an icon or a bit of ASCII. |
| CodeBlockButton | A ``` button in the popup you get when you select text in the chat box. |
| RiceUpdater (in BetterDiscord: DiscordRiceUpdater) | Keeps the theme file and the plugins up to date, see [Updates](#updates). |

### In BetterDiscord

The plugins are the `.plugin.js` files in `betterdiscord/`. The installer copies them into BetterDiscord's plugins folder; by hand, open **Settings → Plugins → Open Plugins Folder** and drop them in. Then turn them on in that list. Nothing has to be built.

- DiscordRice and FolderPictures are the very same code as the Vencord plugins, built into one file each, so the window, the switches and the folder looks are the same. The settings window opens from the rice bowl button and from the cog of the DiscordRice plugin; there is no page for it in Discord's settings.
- CodeBlockButton is written separately for BetterDiscord, because the Vencord one works by rewriting Discord's own code, which BetterDiscord can't do. It does the same job: it puts the selected text inside ``` and takes them off again on a second click.
- To build the two shared ones after changing their source: `node betterdiscord/src/build.mjs <a Vencord source folder>`. It uses the bundler from that Vencord folder and installs nothing.

### In Vencord

The plugins are the folders in `vencord-plugins/`. User plugins can't be added to the normal Vencord install; they need Vencord built from its source.

**With the installer.** Pick Vencord in its menu and tick the ones you want, or run it with `-Plugins` / `--plugins`. It needs [git](https://git-scm.com) and [Node.js](https://nodejs.org) (22 or newer). If one is missing, it offers to install it: with winget on Windows (the installer that comes with Windows, which asks for your permission), or with brew, apt, dnf or pacman elsewhere, showing the command before running it. A package manager's Node.js can be older than Vencord needs; the installer says so and stops there. Then it does the rest:

1. If Discord or Vesktop already runs a Vencord source build, it uses that. Otherwise it downloads Vencord's source into a `Vencord` folder in your user folder.
2. It copies the plugin folders into `src/userplugins/` and builds Vencord. The package manager Vencord uses (pnpm) is fetched for that one run if you don't have it.
3. If Discord didn't run that build already, it points Discord at it with Vencord's own installer. Quit Discord first; the script waits. On Linux this is done for every place Discord is installed in (a Flatpak, a package in `/opt` or `/usr`, a folder in your home), because the script can't know which one you start; each also gets the theme where its Vencord looks for it, which for a Flatpak is under `~/.var/app`. A Discord that came from a package (pacman, apt, dnf) or is a Flatpak for the whole system may only be changed by an administrator: there the installer shows the same step with `sudo` and runs it if you say yes. When Discord is later updated by the package manager or Flatpak, that update can undo this step; if the theme and plugins are gone after one, run the installer again. The snap of Discord can't be changed by Vencord at all.

Fully restart Discord afterwards. The plugins are on by default, and your Vencord settings and themes carry over. **Settings → Vencord → Updater** keeps working: it pulls Vencord and rebuilds, and the plugins stay. For **Vesktop**, point it at the build yourself: **Settings → Vesktop Settings → Vencord Location** → the `dist` folder inside the Vencord folder.

#### Orion

The installer's menu also has [Orion](https://github.com/nyxxbit/discord-quest-completer). It is never ticked by itself, and ticking it asks once more.

- **What it is.** Somebody else's Vencord plugin (OrionQuests) that completes Discord Quests without playing them. It is not part of discord-rice, and nothing in it is checked or kept up by this repo.
- **The risk.** Orion's own README says Discord has been restricting accounts for quest automation since April 2026. Read it before you say yes; that part is between you and your account.
- **Why it is offered here.** Vencord runs one build at a time, and Orion's own installers bring a whole Vencord of their own, which drops these plugins. Putting Orion into the same build is how both stay.
- **What saying yes does.** It downloads Orion's newest code from its own repo into `src/userplugins/discord-quest-completer` and builds Vencord with it. If Orion is already in the build under another name, it is left as it is. If Vencord doesn't build with Orion in it, Orion is taken out again and the rest is installed.
- **Afterwards.** Turn on **OrionQuests** under **Settings → Vencord → Plugins**. RiceUpdater never touches it; run the installer again with `-Orion` / `--orion` to update it. Uninstalling discord-rice leaves Orion in place: delete its folder to remove it.

**By hand.** This is what the installer does, with [pnpm](https://pnpm.io) installed. Vencord's own guide is [here](https://docs.vencord.dev/installing/custom-plugins/).

```sh
git clone https://github.com/Vendicated/Vencord
cd Vencord
pnpm install --frozen-lockfile
```

Copy the folders from `vencord-plugins/` into `Vencord/src/userplugins/` (create the folder if it isn't there), so you end up with `src/userplugins/discordRice/index.tsx` and so on. Then build it and install it into Discord:

```sh
pnpm build
pnpm inject
```

Fully restart Discord (quit from the tray, not just the window). For Vesktop, skip `pnpm inject` and set the Vencord Location as above.

After changing a plugin yourself, copy it in again, run `pnpm build`, and restart Discord.

### discord-rice settings

`discordRice` puts a rice bowl button in the channel header, in place of the inbox button (you can bring the inbox back with the "inbox button" switch). The button opens the discord-rice window: a small terminal-style settings tool, styled like the rest of the rice. The same window is under **Settings → discord-rice** and in the Vencord toolbox, and it opens by itself once, the first time you start Discord with the plugin.

![The discord-rice window on its look tab: a tab list on the left, font choices, block sliders for corners and gaps, and [x] switches](screenshots/settings.webp)

| Tab | What's in it |
| --- | --- |
| about | A neofetch-style summary (your name `@discord`, the theme and its version, font, corners, wallpaper, folders, plugins and a colour row), **check for updates** with what the last check found, the **theme** switch, which plugins are on, and tips. |
| look | Font, corners, [colours](#colours), frosted-glass menus and grey window dots. |
| wallpaper | The wallpaper link, how dark it is, blur, film grain, and the ASCII wallpaper. |
| hide | The inbox button, notification bell, video call button, chat bar buttons, nameplates, quests and store tabs. |
| servers | Plain folders, black-and-white icons and the home button's logo (Arch, or another distro's). |
| folders | Every server folder with its look. Open one to pick an ASCII or icon preset, type your own text, or set a picture from a link or a file. Needs FolderPictures. |

- The number keys 1–6 switch tabs, space flips a switch, the arrow keys move a slider, and Esc closes the window. **↺ reset defaults** (click it twice) puts every option back.
- The **theme** switch turns the theme on or off, whether you installed it as a file or as the online link.
- It works by setting the theme's CSS variables from a small style sheet, which beats the theme file's defaults. Turn the plugin off and the theme file's own values come back.

**ASCII wallpaper** redraws the wallpaper (yours or the default one) out of text, sized to your screen:

![The misty forest redrawn out of digits behind the whole window](screenshots/ascii-wallpaper.webp)

| Mode | Looks like |
| --- | --- |
| Characters | `.:-=+*#%@`, denser characters where the picture is brighter. |
| Digits | Random digits everywhere, brighter where the picture is. This one looks best on the misty forest. |
| Binary | The same with `0` and `1`. |

The character size slider goes from 6px (fine, more detail) to 16px (chunky). The wallpaper has to allow being read by the page: the default one and imgur links do, and if one doesn't you get a message and the normal wallpaper stays.

### Folder looks

`folderPictures` gives a server folder its own look, inside the folder and framed by its colour, in place of the folder icon or the 2×2 grid. Right-click a folder → **Folder look**:

- **Picture from file…** Pictures are cropped square from the middle and shrunk to 128px. GIFs up to 1 MB are kept as they are, so they stay animated.
- **Picture from link…** Paste an image link. For Pinterest, open the pin, right-click the picture → **Copy image address** (an `i.pinimg.com` link) and paste that. imgur and Discord image links work too. Pinterest and imgur pictures are cropped and saved like files; other sites only work if Discord allows loading from them.
- **ASCII** A few characters in the folder's colour, in the code font. There are presets, or **Your own text…** for up to 5 characters.
- **Icon** A line icon in the folder's colour.
- **Back to normal** shows up once a folder has a look.

![Right-click a folder → Folder look → ASCII, with the presets listed](screenshots/folder-look-menu.webp)

The presets come in pairs, the same name as ASCII and as an icon:

| Preset | ASCII | Preset | ASCII |
| --- | --- | --- | --- |
| Important | `!!` | Anime | `^.^` |
| Semi important | `!` | Hot | `~*~` |
| Random | `??` | Night | `zZ` |
| Games | `[>]` | Chill | `c[_]` |
| Friends | `<3` | Bots | `[o_o]` |
| Music | `d\|b` | Dead | `x_x` |
| Code | `</>` | Archive | `[_]` |
| School / work | `[=]` | Home | `~/` |
| Art | `*~` | Terminal | `>_` |
| Memes | `:P` | Fast | `/!\` |

- The **folders** tab of the discord-rice window lists every folder with its look; open one to change it. **Settings → Vencord → Plugins → FolderPictures** has a plainer list with a preset picker and File / Link / Text / Reset buttons.
- Looks are stored locally and never uploaded.
- With `--mono-server-icons` on, pictures are black-and-white like everything else in the server list.

### Code block button

`codeBlockButton` adds a ``` button next to `<>` in the popup that appears when you select text in the chat box. It wraps the selection in a code block, and clicking it again unwraps it.

### Updater

`riceUpdater.desktop` is the plugin behind [Updates](#updates). Its settings (**Settings → Vencord → Plugins → RiceUpdater**) have the three ways to handle an update, a line saying what the last check found, and **Check now** and **Replace my changes** buttons. The same line and buttons are on the about tab of the discord-rice window. It only looks after the theme file (if you use one) and the plugin folders that come from this repo; other user plugins you have are not touched.

## Discord Phoenix

Phoenix is Discord's rebuilt app, in early access for Nitro members since December 2026. It is a native program, not a web page, so the theme, Vencord, BetterDiscord and the plugins above **do not load in it**. It has a rice of its own, in the [`phoenix`](phoenix) folder: a plugin and a theme file for [Sunbird](https://github.com/sunbird-tools/sunbird), a third-party mod for Phoenix. If you'd rather keep the old rice, switch back to the old app in Phoenix's settings (it is per device, and you can switch again later).

**Before you install Sunbird, know what it is:** its launcher loads code into Discord and downloads the newest version of that code on every start, without a signature check, and like any client mod it is against Discord's terms.

### Install on Phoenix

1. **Sunbird.** Install it as [its own guide](https://github.com/sunbird-tools/sunbird#install) says for your system, in version 0.8.7 or newer, and start Discord through it once.
2. **The rice.** Run the same installer as for the old app.

   Windows, in PowerShell:

   ```powershell
   irm https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.ps1 | iex
   ```

   Linux and macOS:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.sh | bash
   ```

   Pick Sunbird in the menu. It finds Sunbird's folder and puts the theme, the wallpaper, the fonts and the rice plugin into it. If `shader-background` is missing, Sunbird's own plugin that draws the wallpaper, that is in the menu too: it comes from [Sunbird's plugin registry](https://plugins.sunbird.tools) and is checked against the checksum listed there. `-Phoenix` (`--phoenix`) skips the menu and does only this part.
3. **Restart Discord.** Quit it all the way, from its tray icon too, and start it through Sunbird. When Sunbird asks whether `shader-background` may run native code, that is the part that draws the wallpaper. Say no if you'd rather not; the window is then plain dark.

The look is on at once, and a discord-rice button sits in the channel header. It opens the discord-rice window (about, look, wallpaper, hide, servers), where every switch acts at once. Direct messages have no such button: type `/rice` there, or in any other chat. With the choices it starts with, the wallpaper comes with the theme file and there is nothing left to do. A few choices the theme file has no option for need one more step for the wallpaper: see [Theme file or plugin](#theme-file-or-plugin). So does the window's own layout, the terminal look: without that step the window is drawn plainly, so that opening it doesn't cost you the wallpaper.

### Quests on Phoenix

The installer's menu has [discord-quests](https://github.com/Plyxen/discord-quests) as well, a quest board for Sunbird that opens with `/quests`. It downloads the newest release from GitHub and checks it against the checksum listed there.

**Its automation is three lines of its own**, never ticked by themselves: **Auto-accept** accepts Orb quests for you, **Auto-complete** completes the accepted ones without you playing or watching, by telling Discord that you did, and **Auto-claim** claims the reward. Each asks once more when you tick it. Discord has been restricting accounts for quest automation since April 2026, so that part is between you and your account. If you tick any of them, all three are set the way you ticked them, so the ones you leave out are turned off; with none ticked they stay as they are. Discord has to be closed for this step, because Sunbird writes the same settings file while it runs; the installer waits for you. The switches are also in Sunbird's settings, under **Plugins → Discord Quests**.

### Hide Channel on Phoenix

`hide-channel` is a small plugin of its own, also in the installer's menu. Right-click a channel in a server and pick **Hide Channel**, and it leaves the list. To get it back, right-click the server's icon and pick **Hidden Channels**. It only changes what your own Discord shows: nothing changes on the server, and nobody else sees a difference. A hidden channel is away altogether, so it has no unread mark until you show it again. Categories and threads can't be hidden, only the channels themselves.

It doesn't need the rice. To get only this plugin, paste this in Sunbird under **Plugins → Install from URL**:

```
https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/hide-channel.js
```

### Install on Phoenix by hand

The installer does nothing you can't do yourself. After installing Sunbird, in Discord's settings under **Sunbird**:

1. **The wallpaper plugin.** In **Plugin Catalog**, install `shader-background`, turn it on, and allow its native code when Sunbird asks: that is the part that draws. Do this one first, because Sunbird only shows its **Themes** tab while `shader-background` or `desktop-themes` is on. If you don't want to allow native code, take `desktop-themes` instead; the window is then plain dark, without a wallpaper.
2. **The theme's files.** [Download this repo as a ZIP](https://github.com/Plyxen/discord-rice/archive/refs/heads/main.zip) and unpack it. In Sunbird, open **Themes → Open Themes Folder**, and copy these three from the ZIP's `phoenix` folder into it: `discord-rice.theme.css`, `discord-rice-wallpaper.jpg` and the whole `fonts` folder.
3. **The rice plugin.** In **Plugins → Install from URL**, paste:

   ```
   https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/discord-rice.js
   ```

   Or pick `discord-rice.js` from the unpacked folder with **Install from File**.

**The theme without the plugin:** leave out step 3 (or untick the plugin in the installer's menu) and turn on **discord-rice** in the Themes tab. Its options are behind the cog there.

### Update on Phoenix

**The plugins update by themselves** if **Automatic updates** was ticked in the installer. That adds [this project's plugin list](phoenix/sunbird-plugins.json) to Sunbird's plugin repositories, and Sunbird then gets newer versions of the rice plugin, `hide-channel` and `discord-quests` from it when Discord starts, checked against the checksums in the list. Sunbird 0.8.7 and older show a banner to press first; newer ones install by themselves while **Auto-update Sunbird on launch** is on. An update that asks for more permissions than the plugin has is refused. To stop it, remove the repository in Sunbird's **Plugin Catalog**. Without the installer, add it there with **Add Repository** and install them from it:

```
https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/sunbird-plugins.json
```

**The theme file doesn't update by itself**: Sunbird has no way to update a theme, and a plugin can't write files. When a new version of the plugin needs a newer theme file, it says so once, and the about tab of the discord-rice window keeps showing it. Then run the installer again and restart Discord. It replaces the theme and the plugin and keeps your choices, your own wallpaper, and, as `.bak`, a theme or plugin file you edited.

By hand: **Plugins → Install from URL** with the plugin's link from above, and **Themes → Install from URL** with this one. Do both, since the two belong together.

```
https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/discord-rice.theme.css
```

Sunbird updates itself when it starts, and updates for `shader-background` and the other plugins from its catalog are in its settings.

### Remove it from Phoenix

Run the installer with `-Uninstall -Phoenix` (`--uninstall --phoenix`), or without `-Phoenix` to remove the rice from every mod. It takes `hide-channel` and `discord-quests` out too, and leaves Sunbird itself, `shader-background` and a wallpaper of your own. Then restart Discord.

By hand:

1. In **Plugins**, uninstall `discord-rice`.
2. In **Themes**, delete **discord-rice**. If you put the wallpaper block in Quick CSS, [take it out again](#theme-file-or-plugin). In the themes folder, delete `discord-rice-wallpaper.jpg` and the `fonts` folder (if another theme put fonts there too, only the files that came from here).
3. In **Plugins**, uninstall `shader-background` if no other theme uses it. Do this last: the Themes tab goes with it.

Removing Sunbird itself is in [its guide](https://github.com/sunbird-tools/sunbird#install).

### If something is off on Phoenix

- **There is no Themes tab:** `shader-background` (or `desktop-themes`) is not on. Install it from Sunbird's **Plugin Catalog**, or tick it in the installer's menu.
- **"No Access", "This app isn't available for your account" or "This build expires":** Discord was started without Sunbird, from its own icon or by starting with Windows. Don't log out. Quit it from its icon next to the clock and start it with the **Sunbird** icon, and pin that one instead.
- **No wallpaper, only dark grey:** `shader-background` is off, its native code was not allowed, or the picture is not in the themes folder. If all three are fine, the discord-rice window's wallpaper tab says whether one of your choices needs [the wallpaper block](#theme-file-or-plugin).
- **Another font, or empty spots where the home logo and the folder icons should be:** the `fonts` folder is not next to the theme file in the themes folder.
- **The colours are there but the layout is not:** Sunbird is too old, or a Discord update got ahead of it. Restart Discord through Sunbird, which fetches its newest version.
- **The window only drags by its top edge:** that is how it is for now. See [Dragging the window](#dragging-the-window).
- Anything else: [open an issue](https://github.com/Plyxen/discord-rice/issues/new/choose), with a screenshot and the versions of Discord and Sunbird.

The theme and the plugin have run on one PC (Windows, Discord 2.0.101652, Sunbird's prerelease build of 18 December 2026). Sunbird 0.8.7 has the same calls, but the rice has not been run on it, nor on Linux or macOS. The names the layout rules use are Discord's own and change with its updates; a rule whose name is gone does nothing until this repo catches up. Reports are welcome.

### What is in the folder

| File | What it does |
| --- | --- |
| `sunbird-plugins.json` | The list Sunbird updates the plugins from. `tools/build-index.py` writes it. |
| `discord-rice.js` | A Sunbird plugin, and the main piece: it applies the look and adds the discord-rice button to the channel header and the `/rice` command, which open the discord-rice window (about, look, wallpaper, hide, servers). Every switch in it acts at once. It asks for one permission, `http`, for one thing: Sunbird shows a folder's picture only from a link, and the folder looks are pictures in this repo. |
| `folder-looks` | The folder looks' pictures: an icon and an ASCII tag for each of the old rice's twenty looks. The plugin shows them from GitHub, so they need no installing. |
| `discord-rice-wallpaper.jpg` | The wallpaper. Replace it with any PNG or JPEG of the same name. |
| `fonts` | Iosevka in two weights, and two small fonts of the rice's own, because a font is the only way a Sunbird look can draw a shape of its own: `discord-rice-icons-2.ttf` holds the distro logos and the folder icon, and `discord-rice-tiles-2.ttf` the rounded tiles behind the home logo and the folders. `tools/build-icons.py` builds both, the icons from the drawings in the old theme. |
| `discord-rice.theme.css` | The same look as a theme file. With the choices it starts with, the plugin shows the look through this file, so it holds the wallpaper too. It also works without the plugin, with its options in Sunbird's Themes tab. |
| `discord-rice-phone.theme.css` | The rice's colours for Discord on a phone. See [On a phone](#on-a-phone). |

### The look and the window

The look is what the old app's rice has: its colours name for name (dim channel names and icons, softened red, green and yellow, light buttons with dark words, faint fills under the mouse), the dimmed wallpaper, Iosevka, no top bar (its buttons sit at the right end of the channel header, next to three dots for the window that take their colour under the mouse), the 52px server list with 40px pictures and 48px folders, thin lines between the panes, a flat user panel under the channel list, a distro logo on the home button that lights up under the mouse, plain folder icons on a tile, a faint bar with light words on the selected channel, the `❯` prompt, a message hover band with corners that stops short of the left edge, floating windows (right-click and dropdown menus, the emoji picker, dialogs) with a thin light border and the small corners, tooltips with the one thin line Discord gives them, dialogs as terminal windows (the title in a bar with a line under it, a small close button in that bar, a line above the buttons), Discord's settings in the same kind of window, and less clutter.

The discord-rice window sets the font, corner size, accent colour, window dots, server list width, home logo, folder icons and wallpaper dim, and what is hidden: the Nitro, Shop and Quests rows, the quest bar above your name, the gift, apps and sticker buttons, the bell, the inbox, the video call button in DMs or both call buttons, and the add-a-server and discover buttons.

The window is laid out like the old rice's, as a config file in a terminal: its own title bar with the file's path and a close button, the tabs down the left side with **reset defaults** (which asks twice) at their foot, the bowl and a summary on the about tab, `[x]` tick boxes, sliders made of blocks between two arrows (a press on a block goes straight there), choices as a row of boxes with the chosen one filled, ruled headings, and a status bar. Sunbird gives a plugin's window one column of rows and Discord's own buttons, so the plugin places and draws every part with rules of its own. It opens in the middle of Discord's window and stays there (while a toast shows it waits in the top left corner). Clicking anywhere outside it closes it too, as its close button does (on Sunbird builds with `dismissOnOutsidePress`, which 0.8.7 doesn't have yet; there only the button does). Its selection colour is the theme's accent, so a colour of your own colours the window too. Those rules can only go with a look the plugin hands over itself; while the window is open the plugin hands Sunbird its own look instead of the theme file, and closing it puts the theme file back. With the wallpaper in Quick CSS nothing is lost; without that block the wallpaper waits until the window closes. From Sunbird 0.8.7 on (`phoenix.ui.windowSize`, a call this project added), the window is 880 by 600 at most and shrinks to 94% of Discord's width and 88% of its height when Discord's window is smaller; at 620px or narrower the tabs move above the page, as the old window's container query did. On older Sunbird it stays 880 by 600. With the wallpaper from the theme file, darken, blur and film grain act at once. With the wallpaper block in Quick CSS, blur and film grain are part of the block, so changing them means putting a new line in its place.

### Theme file or plugin

The plugin shows the look in one of two ways and picks by itself. From 0.8.7 on, Sunbird lets a plugin set a theme file's options (`phoenix.themes.params` and `setParam`, which came from this project). There the plugin applies `discord-rice.theme.css` and sets its options from the window, and `shader-background` draws the wallpaper the theme file holds. A theme file has at most 16 options, though, fewer than the window: it has none for Discord's own font, the wide server list, the grip, a home logo other than Arch's, Discord's own folders or the coloured window dots. With one of those chosen, on an older Sunbird, or without the theme file, the plugin hands Sunbird the finished look itself. With the plugin, leave the theme's cog in the Themes tab alone: the plugin puts its own choices back whenever it applies the look.

**The wallpaper block.** `shader-background` does not see a look the plugin hands over itself, so with one of those choices the wallpaper has to come from Sunbird's Quick CSS, which is read on top of any theme. Sunbird 0.8.7 has no box for Quick CSS in its settings; it is a line in a file. The wallpaper tab writes that line for you:

1. Press **copy the wallpaper line** in the discord-rice window's wallpaper tab, then quit Discord all the way, from its tray icon too.
2. Open `themes.json` in a text editor. It is one folder above the themes folder.
3. Paste the line right after the first `{`, or over the `quick_css` line if there is one. Put a comma after it unless only a `}` follows.
4. Save, and start Discord again.

If that is more than you want to do, stay with the choices the theme file has; **reset defaults** in the window brings them back. A block left in Quick CSS goes over the theme file's wallpaper. To take it out, delete the `quick_css` line the same way, with Discord closed, and blur and grain follow the sliders again.

### Dragging the window

With the top bar gone, the window is dragged by the whole header, wherever there is no button: the server's, the channel's, a direct message's and the Friends page's. A double click there maximises or restores it. That needs a Sunbird that knows the `app-region` rule, on Windows; the rule comes from this project and is waiting in [sunbird-tools/sunbird#848](https://github.com/sunbird-tools/sunbird/pull/848). On an older Sunbird the header lines are left out, with a note in Sunbird's log, and two places drag the window: a thin strip along its top edge, and the 10px gap left of the window dots at the header's full height. Discord has two boxes that drag the window, a press on either never reaches a button under it, and a rule can't cut holes in them, so neither can lie over the header's buttons. Windows keeps the topmost 8px for resizing, so the strip is the 8px below that. If that is too little for you, the **look** tab makes the gap 100px wider and marks it as a grip. The channel topic in the header is as wide as its words, so the empty room after it no longer opens the topic. The server's name is as wide as its words too. The old rice's channel list is 268px wide and Phoenix's is 248px; rules can't widen it, but you can drag its right edge.

### Folder looks on Phoenix

Right-click a folder in the server list and pick **Folder look**: the discord-rice window opens on its servers tab with the old rice's looks for that folder, twenty icons and twenty ASCII tags, and **none** to take the look away. The picture takes the place of the folder icon (or of the 2×2 grid, with **plain folders** off) while the folder is closed. A folder's name and colour are still set in Discord's own **Folder Settings**, in the same menu. Not there yet: a picture or an ASCII text of your own, and the frame in the folder's colour.

Folder looks need a Sunbird with three calls this project wrote for it (a row in a folder's menu, a folder's picture for JavaScript plugins, and Sunbird's own plain folders for them). The row in the menu is in Sunbird 0.8.7. **The other two are not in a Sunbird release yet** and wait in [sunbird-tools/sunbird#838](https://github.com/sunbird-tools/sunbird/pull/838); on a Sunbird without them the servers tab says so and nothing else changes. They have run on one PC, on a test build. Two things to know: a rule can't tell one folder from another, so from the first look on Sunbird draws the plain folders and not the theme; and the theme file can't show that, so the plugin then hands Sunbird the look itself, as it does for the options the file lacks, and the wallpaper comes from the Quick CSS block.

### Not there yet

What Sunbird cannot do yet, so it is not there: the home logo's turn under the mouse (rules can't turn or animate anything), the old solid bar with dark words on the selected channel (Discord draws channels with new messages in the same colour, without a bar), the keyboard in the discord-rice window, times in `[brackets]`, bold categories, glass menus (they are solid: rules can't blur what is behind), a light bar with dark words on the menu item under the mouse (a rule can light the item but not darken its words), a small dialog title (it keeps Discord's size), a grey default swatch in Folder Settings (it stays Discord's blue), the ASCII wallpaper, colours from a wallpaper tool, per-server looks, black-and-white server icons, and the rice bowl icon (the button uses Discord's own food icon). The other plugins have no Phoenix version: Sunbird plugins can't write files, which the updater needs.

### On a phone

Sunbird also runs in Discord on Android and iOS, and a theme there is colours and nothing else: it has no wallpaper, no rules for parts of the screen and no corner size. So the phone gets the rice's palette and not its layout: the same dark grey, light grey words, the softened red, green and yellow, and one accent in place of Discord's blue. The tiled panes, the hidden buttons, the terminal windows and the discord-rice window stay on the desktop.

In Discord on the phone, open **Settings > Sunbird > Themes**, paste this into **Import from a link**, and switch the theme on:

```
https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/discord-rice-phone.theme.css
```

Tap the theme's name for its page: its one option there is the accent colour, typed as six hex digits. For Iosevka on Android, install Sunbird's `font-changer` plugin, import an Iosevka `.ttf` with it and pick the imported font; iOS keeps Discord's font.

Use this file on a phone and not `discord-rice.theme.css`: the desktop file's surfaces are see-through for the wallpaper, and a phone would turn the dim layer behind dialogs solid black and could leave the selected channel with dark words on a dark row. The phone file was checked against Sunbird's own list of phone colours (it sets 254 of the 469, and nothing in the app's everyday screens is left blue) and has **not been looked at on a phone yet**. If something is hard to read, a screenshot in an issue is enough to fix it.

## Known limits

- The **notification bell**, **video call**, **sticker button** and **gift button** switches, and the hiding of the greyed-out DM profile button, find those buttons by their English labels, so they do nothing when Discord is set to another language. Everything else works in any language.
- The theme is made for Discord's dark mode on desktop.
- The BetterDiscord side (the theme's rules for its interface, and the four plugins) is written from BetterDiscord's and Discord's source and tested on a stand-in page, not inside a running BetterDiscord. If something is off there, please open an issue.
- The installers' menu and their Phoenix part are only tested with made-up folders and stand-ins for the downloads, on Windows and in Ubuntu. An automatic update has not been seen in a real Discord yet.
- The installers are tested on Windows. `install.sh` has run for real on one Linux PC with a Flatpak Discord; its `sudo` step and macOS are only tested with fake folders. If it goes wrong for you, [say what it printed](https://github.com/Plyxen/discord-rice/issues/new/choose).
- In BetterDiscord the inbox button is hidden from the outside instead of never being drawn, and the folder looks find a folder by an id Discord puts on it. Both can stop working after a Discord update until this repo catches up; the rest of the plugins keeps working.
- The ASCII wallpaper needs a picture the page is allowed to read: the default one and imgur links work; some sites don't allow it.

## When Discord updates break it

The theme stands on its own, so a fix has to land here: when Discord renames its classes, the rules that use exact class names stop working until the theme is updated. The colours come from Discord's named colour variables, and most switches match links and labels (`href`, `aria-label`), which usually survive renames.

The rules that use exact class names, and may need updating after a big update: the layout (no top bar, the user panel under the channel list, the window dots), the pane lines, the prompt, the selected channel bar, plain folders, the quest card, the timestamp brackets, menu styling, the game page window, the header search and the user panel spacing. If one stops working, the rest of the theme still works.

## Problems and changes

- Something looks or works wrong, or an installer stopped: [open an issue](https://github.com/Plyxen/discord-rice/issues/new/choose). A screenshot, or what the terminal printed, says most.
- A security problem: privately, as the [security policy](.github/SECURITY.md) says. It also lists what the theme, the plugins, the updaters and the installers reach out to.
- Sending a change: [CONTRIBUTING.md](.github/CONTRIBUTING.md) says how the theme, the plugins and the installers are put together.

## Credits and licence

discord-rice is licensed under the [GPL-3.0-or-later](LICENSE), like Vencord. Third-party licence texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Font: [Iosevka](https://github.com/be5invis/Iosevka) by Belleve Invis (OFL), via [Fontsource](https://fontsource.org) on jsDelivr.
- Home icon: the Arch Linux logo and the other distro logos from [Simple Icons](https://simpleicons.org) (CC0). Each logo is a trademark of its distribution, and the theme is not affiliated with or endorsed by any of them.
- Folder icons: [Lucide](https://lucide.dev) (ISC; a few from [Feather](https://feathericons.com), MIT).

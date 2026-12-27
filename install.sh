#!/usr/bin/env bash
# Installs discord-rice on Linux and macOS: the theme and the plugins, for Vencord, Vesktop,
# BetterDiscord and, on Discord Phoenix, Sunbird. Run it from a copy of the repo, or straight from GitHub:
#
#   curl -fsSL https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/Plyxen/discord-rice/main/install.sh | bash -s -- --plugins
#
# It first asks which Discord to set up (Sunbird, Vencord, BetterDiscord) and then shows what it can install for
# that one, the theme and each plugin, to tick with the arrow keys and Space. Nothing is downloaded or changed
# before that. What isn't picked is left as it is, never removed. A terminal that can't do arrow keys gets one
# list to pick from by number. With --theme-only, --plugins or --phoenix nothing is asked.
#
# What it does with what you picked:
#   1. Copies the theme into the themes folder of every mod it finds (Vencord, Vesktop, BetterDiscord).
#   2. BetterDiscord: also copies its plugins (the settings window, folder looks, the code block button and
#      the updater). They are single files, so there is nothing more to it.
#   3. The Vencord plugins: Vencord only takes extra plugins when it is built from
#      its source, so this finds your source build or downloads one (git clone), copies the plugin folders
#      into it, builds it, and points Discord at the build with Vencord's own installer. That needs git
#      and Node.js. If one is missing, the script offers to install it with your package manager (brew,
#      apt, dnf or pacman), shows the command first, and runs it only if you say yes.
#      Orion, in the same menu, is somebody else's plugin (see --help).
#   4. Discord Phoenix, if Sunbird is there (it comes before step 3): copies the Phoenix theme with its
#      wallpaper and fonts, and the rice plugin, into Sunbird's folder. The wallpaper is drawn by Sunbird's
#      own shader-background plugin; if that is missing, it can be downloaded from Sunbird's plugin
#      registry, checked against the checksum listed there. Sunbird itself asks you before that plugin may
#      run. This script does not install Sunbird.
#      Also in the menu: discord-quests (github.com/Plyxen/discord-quests), a quest board for Sunbird. Its
#      newest release is downloaded from GitHub and checked against the checksum GitHub lists. Its
#      automation stays off unless you tick it: Auto-accept, Auto-complete and Auto-claim are three lines, set the
#      way you tick them (see --help).
#      hide-channel, also in the menu, is a small plugin of this project that hides single channels.
#      Automatic updates: adds this project's list to Sunbird's plugin repositories, so Sunbird gets newer
#      versions of these plugins when Discord starts. The theme file it can't update.
#
# With plain Discord and no mod at all, it offers step 3 straight away: that brings Vencord too. Where
# Discord came from a package (pacman, apt, dnf) or is a Flatpak for the whole system, only an
# administrator may change it, so the last part of step 3 needs sudo; the script shows that command and
# asks before running it. If Discord is installed in more than one place (a Flatpak and an old /opt
# folder, say), each of them is pointed at the build: the script can't know which one you start.
#
# Run it again whenever you like: it replaces what it installed and leaves everything else alone. A theme
# file you edited yourself is kept next to the new one as .bak.

set -eo pipefail

REPO="Plyxen/discord-rice"
THEME_FILE="discord-rice.theme.css"
BD_UPDATER="DiscordRiceUpdater.plugin.js" # the one BetterDiscord plugin that also goes in with --theme-only
VENCORD_REPO="https://github.com/Vendicated/Vencord"
ORION_REPO="https://github.com/nyxxbit/discord-quest-completer"
ORION_FOLDER="discord-quest-completer" # the folder name Orion's own guide uses
PHOENIX_PLUGIN="discord-rice.js"
HIDE_PLUGIN="hide-channel.js"
PHOENIX_WALLPAPER="discord-rice-wallpaper.jpg"
SHADER_PLUGIN="shader-background" # Sunbird's own plugin that draws a theme's wallpaper
SUNBIRD_REGISTRY="https://plugins.sunbird.tools"
QUESTS_REPO="Plyxen/discord-quests" # the quest board for Sunbird
QUESTS_PLUGIN="discord-quests"
# the list of plugins Sunbird can update from
PLUGIN_INDEX="https://raw.githubusercontent.com/$REPO/main/phoenix/sunbird-plugins.json"

# The plugins as the list shows them, by their file (BetterDiscord) or folder (Vencord) in the repo. A new
# plugin has to be added here and in install.ps1.
BD_PLUGINS="DiscordRice FolderPictures CodeBlockButton DiscordRiceUpdater"
VENCORD_PLUGINS="discordRice folderPictures codeBlockButton riceUpdater.desktop"
plugin_text() {
    case "$1" in
        DiscordRice | discordRice) echo "DiscordRice: the settings window" ;;
        FolderPictures | folderPictures) echo "FolderPictures: folder looks" ;;
        CodeBlockButton | codeBlockButton) echo "CodeBlockButton: a code block button in the chat bar" ;;
        DiscordRiceUpdater) echo "DiscordRiceUpdater: keeps the theme and the plugins up to date" ;;
        riceUpdater.desktop) echo "RiceUpdater: keeps the theme and the plugins up to date" ;;
    esac
}

theme_only=0
want_plugins=0
want_orion=0
quest_automation=0
install_tools=0
no_inject=0
phoenix_only=0
uninstall=0
vencord_dir=""
tmp=""
src=""
built_dir="" # the Vencord folder, once the plugins are in and built
not_loaded=0 # 1 when that build is ready but Discord could not be pointed at it
flatpak_target=0 # 1 when the build is for a Flatpak Discord: that one can't update the plugins by itself
plain_target=0 # 1 when the build is for a Discord that is not a Flatpak
orion_state="" # "added" or "updated" when this run brought Orion in, "present" when it was there already
orion_dir=""
orion_before="" # the commit Orion was at before this run updated it
no_shader=0 # 1 when a Sunbird is left without shader-background
new_vencord=0 # 1 when there is no mod yet and this run can bring Vencord
chosen=0 # 1 when things were picked in the menu, so nothing needs asking again
picks=" " # the keys of what is to be installed, each between spaces
item_keys=() # the list: what can be installed here, each with its heading, its text and whether it is ticked
item_groups=()
item_texts=()
item_on=()

usage() {
    cat <<'EOF'
Usage: install.sh [options]

  --theme-only        the theme only, without asking about the plugins (BetterDiscord still gets
                      the updater plugin, so the theme keeps itself up to date)
  --plugins           everything, the Vencord plugins included, without the menu
  --install-tools     with the plugins, install git and Node.js with your package manager without
                      asking, if they are missing
  --orion             with the plugins, also add Orion without asking (or update it). Orion
                      (github.com/nyxxbit/discord-quest-completer) completes Discord Quests without
                      playing them. It is not part of discord-rice: its newest code is downloaded
                      from its own repo into the same Vencord build, and its README warns that
                      Discord has been restricting accounts for quest automation since April 2026
  --quest-automation  on Discord Phoenix, turn on discord-quests' Auto-accept, Auto-complete and Auto-claim
                      without asking. They take Orb quests and complete them without you playing or
                      watching, by telling Discord that you did. Discord has been restricting accounts
                      for quest automation since April 2026. Discord has to be closed for this
  --vencord-dir DIR   where the Vencord source is, or where to download it to
                      (default: the build that is already in use, otherwise ~/Vencord)
  --no-inject         build Vencord with the plugins, but don't point Discord at the build
  --phoenix           only Discord Phoenix (through Sunbird) and nothing else, without the menu, and
                      without quest automation. With --uninstall, removes only what is there
  --uninstall         remove what this script installed; Vencord, BetterDiscord, Sunbird and its
                      shader-background plugin stay
  -h, --help          this text
EOF
}

step() { printf '\n\033[36m> %s\033[0m\n' "$1"; }
info() { printf '  %s\n' "$1"; }
warn() { printf '  \033[33m! %s\033[0m\n' "$1"; }
die() { printf '\033[31m%s\033[0m\n' "$1" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
cleanup() {
    menu_off
    if [ -n "$tmp" ]; then rm -rf "$tmp"; fi
}

# The menu needs the keys as they are pressed, unseen. The terminal's own settings are kept in $menu_tty while it
# is on, and put back when it goes, also when the script is stopped in the middle.
menu_tty=""
menu_on() {
    menu_tty="$(stty -g </dev/tty)"
    stty -echo -icanon min 1 time 0 </dev/tty
    printf '\033[?25l' >/dev/tty
}
menu_off() {
    if [ -z "$menu_tty" ]; then return 0; fi
    stty "$menu_tty" </dev/tty 2>/dev/null || true
    printf '\033[?25h' >/dev/tty
    menu_tty=""
}
trap cleanup EXIT

while [ $# -gt 0 ]; do
    case "$1" in
        --theme-only) theme_only=1 ;;
        --plugins) want_plugins=1 ;;
        --orion) want_orion=1 ;;
        --quest-automation) quest_automation=1 ;;
        --install-tools) install_tools=1 ;;
        --no-inject) no_inject=1 ;;
        --phoenix) phoenix_only=1 ;;
        --uninstall) uninstall=1 ;;
        --vencord-dir)
            shift
            vencord_dir="${1:-}"
            [ -n "$vencord_dir" ] || die "--vencord-dir needs a folder."
            ;;
        --vencord-dir=*) vencord_dir="${1#*=}" ;;
        -h | --help) usage; exit 0 ;;
        *) usage >&2; die "Unknown option: $1" ;;
    esac
    shift
done

# Is there a terminal to ask on? (There is even when the script itself is piped in from curl.)
has_tty() { { : >/dev/tty; } 2>/dev/null; }

# Asks a yes/no question where just pressing Enter means yes. Without a terminal the answer is no.
ask_yes() {
    local answer=""
    has_tty || return 1
    printf '%s [Y/n] ' "$1" >/dev/tty
    read -r answer </dev/tty || return 1
    case "$answer" in
        n | N | no | No | NO) return 1 ;;
        *) return 0 ;;
    esac
}

# The command that installs git and Node.js with this system's package manager. Prints nothing if it
# knows none. npm is named too where it is a package of its own: it brings npx, which fetches pnpm.
tools_command() {
    local sudo=""
    if [ "$(id -u)" != 0 ]; then sudo="sudo "; fi
    if have brew; then
        printf 'brew install git node\n'
    elif have apt-get; then
        printf '%sapt-get install -y git nodejs npm\n' "$sudo"
    elif have dnf; then
        printf '%sdnf install -y git nodejs npm\n' "$sudo"
    elif have pacman; then
        printf '%spacman -S --needed --noconfirm git nodejs npm\n' "$sudo"
    fi
}

# Installs git and Node.js with the package manager, after showing the command and asking.
# Fails (returns 1) if it didn't go and try.
install_the_tools() {
    local command
    command="$(tools_command)"
    [ -n "$command" ] || return 1
    if [ "$install_tools" = 0 ]; then
        info "The plugins need git and Node.js, and this computer doesn't have both yet (or has too old)."
        info "They can be installed now with:  $command"
        ask_yes "  Run that now?" || return 1
    fi
    info "Running: $command"
    # the command is one of the fixed lines above, never anything typed in or downloaded
    if ! sh -c "$command"; then
        warn "That did not finish cleanly."
        case "$command" in
            *pacman*) info "If pacman couldn't download a package, update the system first (sudo pacman -Syu) and run this again." ;;
        esac
    fi
    hash -r 2>/dev/null || true
    return 0
}

# Asks a yes/no question. Without a terminal the answer is no.
ask() {
    local answer=""
    has_tty || return 1
    printf '%s [y/N] ' "$1" >/dev/tty
    read -r answer </dev/tty || answer=""
    case "$answer" in
        y | Y | yes | Yes | YES) return 0 ;;
        *) return 1 ;;
    esac
}

# The discord-rice files: the folder this script is in, or a fresh download of the repo. Sets $src.
get_source() {
    local here=""
    if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
        here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    fi
    if [ -n "$here" ] && [ -f "$here/$THEME_FILE" ]; then
        src="$here"
        return
    fi
    have curl || die "curl is needed to download discord-rice."
    have tar || die "tar is needed to unpack discord-rice."
    info "Downloading github.com/$REPO ..."
    tmp="$(mktemp -d)"
    curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" | tar -xz -C "$tmp"
    src="$tmp/discord-rice-main"
    [ -f "$src/$THEME_FILE" ] || die "The download is not what was expected."
}

# The folders a mod's data folder can be in: the normal one, and the Flatpak ones on Linux.
config_dirs() {
    case "$(uname -s)" in
        Darwin) printf '%s\n' "$HOME/Library/Application Support" ;;
        *)
            printf '%s\n' "${XDG_CONFIG_HOME:-$HOME/.config}" \
                "$HOME/.var/app/com.discordapp.Discord/config" \
                "$HOME/.var/app/dev.vencord.Vesktop/config"
            ;;
    esac
}

# The mods that are installed. Fills mod_names and mod_dirs.
mod_names=()
mod_dirs=()
find_mods() {
    local base pair name dir
    while IFS= read -r base; do
        for pair in "Vencord:Vencord" "Vesktop:vesktop" "BetterDiscord:BetterDiscord"; do
            name="${pair%%:*}"
            dir="$base/${pair#*:}"
            if [ -d "$dir" ]; then
                mod_names+=("$name")
                mod_dirs+=("$dir")
            fi
        done
    done < <(config_dirs)
}

# Adds a mod to the list, unless its folder is in it already (then it fails).
add_mod() { # name, folder
    local i
    for i in "${!mod_dirs[@]}"; do
        if [ "${mod_dirs[$i]}" = "$2" ]; then return 1; fi
    done
    mod_names+=("$1")
    mod_dirs+=("$2")
}

# Which Discord a folder name stands for, told the way Vencord's installer tells it.
branch_of() {
    case "$1" in
        *[Cc]anary) echo canary ;;
        *[Pp][Tt][Bb]) echo ptb ;;
        *[Dd]evelopment) echo development ;;
        *) echo stable ;;
    esac
}

# Discord's newer updater keeps the app next to its settings, one app-<version> folder per version. Prints
# the resources folder of the last one in plain byte order, which is the one Vencord's installer takes.
newest_app() {
    local d
    for d in "$1"/app-*/resources; do
        if [ -d "$d" ]; then printf '%s\n' "$d"; fi
    done | LC_ALL=C sort | tail -n 1
}

# Every place Discord's own app is installed, found the way Vencord's installer finds them (the snap is
# not among them: Vencord can't change that one). One line each, with | between:
#   stable, ptb or canary | the folder Vencord's installer is told | its resources folder |
#   the folder its settings folder is in | "flatpak" for a Flatpak
discord_places() {
    local root name p res app
    case "$(uname -s)" in
        Darwin)
            for root in /Applications "$HOME/Applications"; do
                for name in "Discord" "Discord PTB" "Discord Canary"; do
                    p="$root/$name.app"
                    res="$p/Contents/Resources"
                    if [ -f "$res/app.asar" ]; then
                        printf '%s|%s|%s|%s|\n' "$(branch_of "$name")" "$p" "$res" "$HOME/Library/Application Support"
                    fi
                done
            done
            ;;
        *)
            # put there by a package (/opt, /usr), or unpacked by hand
            for root in /usr/share /usr/lib /usr/lib64 /opt "$HOME/.local/share" "$HOME/.dvm"; do
                for name in Discord DiscordPTB DiscordCanary discord discordptb discordcanary discord-ptb discord-canary; do
                    p="$root/$name"
                    if [ -f "$p/resources/app.asar" ]; then
                        printf '%s|%s|%s|%s|\n' "$(branch_of "$name")" "$p" "$p/resources" "${XDG_CONFIG_HOME:-$HOME/.config}"
                    fi
                done
            done
            # a Flatpak, for the whole system or for this user
            for root in /var/lib/flatpak/app "$HOME/.local/share/flatpak/app"; do
                for name in Discord DiscordPTB DiscordCanary; do
                    p="$root/com.discordapp.$name"
                    case "$name" in
                        Discord) app="discord" ;;
                        DiscordPTB) app="discord-ptb" ;;
                        *) app="discord-canary" ;;
                    esac
                    res="$p/current/active/files/$app/resources"
                    if [ -f "$res/app.asar" ]; then
                        printf '%s|%s|%s|%s|flatpak\n' "$(branch_of "$name")" "$p" "$res" "$HOME/.var/app/com.discordapp.$name/config"
                    fi
                done
            done
            # the app kept next to its settings by Discord's newer updater, outside and inside a Flatpak
            for name in discord discordcanary discordptb; do
                p="$HOME/.config/$name"
                res="$(newest_app "$p")"
                if [ -n "$res" ]; then
                    printf '%s|%s|%s|%s|\n' "$(branch_of "$name")" "$p" "$res" "$HOME/.config"
                fi
            done
            for name in Discord DiscordCanary DiscordPTB; do
                p="$HOME/.var/app/com.discordapp.$name/config/discord"
                res="$(newest_app "$p")"
                if [ -n "$res" ]; then
                    printf '%s|%s|%s|%s|flatpak\n' "$(branch_of "$name")" "$p" "$res" "$HOME/.var/app/com.discordapp.$name/config"
                fi
            done
            ;;
    esac
}

# The same list with each install in it once: /usr/lib64 is often just another name for /usr/lib.
discord_installs() {
    local line res k dup
    local kept=()
    while IFS= read -r line; do
        res="$(printf '%s
' "$line" | cut -d '|' -f 3)"
        dup=0
        for k in "${kept[@]}"; do
            if [ "$res" -ef "$k" ]; then dup=1; fi
        done
        if [ "$dup" = 0 ]; then
            kept+=("$res")
            printf '%s
' "$line"
        fi
    done < <(discord_places)
}

# The installs the build is for. Fills targets with lines from discord_installs: every place the regular
# Discord is in, or Canary's when there is no regular one, or PTB's (the order Vencord's installer has).
targets=()
find_targets() {
    local all branch line
    all="$(discord_installs)"
    targets=()
    for branch in stable canary ptb; do
        while IFS= read -r line; do
            if [ -n "$line" ] && [ "${line%%|*}" = "$branch" ]; then targets+=("$line"); fi
        done <<<"$all"
        if [ "${#targets[@]}" -gt 0 ]; then return 0; fi
    done
    return 0
}

# May this user change what is in a folder? Not where a package or a system-wide Flatpak put Discord.
can_change() { [ -w "$1" ]; }

# How an install is called in the messages.
install_name() { # the folder, "flatpak" or nothing
    if [ "$2" = flatpak ]; then printf '%s (Flatpak)\n' "$1"; else printf '%s\n' "$1"; fi
}

is_vencord_source() { [ -n "$1" ] && [ -f "$1/scripts/build/build.mjs" ] && [ -f "$1/package.json" ]; }

# Discord is pointed at Vencord by a tiny file that says require(".../dist/patcher.js"). Prints that path.
patcher_target() {
    local file="$1"
    [ -f "$file" ] || return 0
    [ "$(wc -c <"$file")" -le 4096 ] || return 0
    { LC_ALL=C grep -a -o 'require("[^"]*patcher\.js")' "$file" || true; } | head -n 1 | sed -e 's/^require("//' -e 's/")$//'
}

# Prints the Vencord source build that the Discord with this resources folder loads, if it loads one.
vencord_loaded_by() {
    local target dir i
    target="$(patcher_target "$1/app.asar")"
    # the file it names may itself only pass on to another build, so follow it once
    for i in 1 2; do
        if [ -z "$target" ]; then break; fi
        dir="$(dirname "$(dirname "$target")")"
        if is_vencord_source "$dir"; then
            printf '%s\n' "$dir"
            return 0
        fi
        target="$(patcher_target "$target")"
    done
    return 0
}

# A Vencord source build that is already in use: the one a Discord loads, or the one Vesktop is set to.
find_vencord_in_use() {
    local res dir base dist
    while IFS='|' read -r _ _ res _ _; do
        if [ -z "$res" ]; then continue; fi
        dir="$(vencord_loaded_by "$res")"
        if [ -n "$dir" ]; then
            printf '%s\n' "$dir"
            return 0
        fi
    done < <(discord_installs)
    while IFS= read -r base; do
        [ -f "$base/vesktop/settings.json" ] || continue
        dist="$(sed -n 's/.*"vencordDir"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$base/vesktop/settings.json" | head -n 1)"
        [ -n "$dist" ] || continue
        dir="$(dirname "$dist")"
        if is_vencord_source "$dir"; then
            printf '%s\n' "$dir"
            return 0
        fi
    done < <(config_dirs)
    return 0
}

# pnpm, however it can be had: installed, or fetched for this one run by npx (which comes with Node.js), in
# the version Vencord asks for. Node's corepack is the last resort: older ones can't run newer pnpm.
run_pnpm() {
    local dir="$1" wanted
    shift
    if have pnpm; then
        (cd "$dir" && pnpm "$@")
    elif have npx; then
        wanted="$(sed -n 's/.*"packageManager"[[:space:]]*:[[:space:]]*"\(pnpm@[0-9.]*\)".*/\1/p' "$dir/package.json" | head -n 1)"
        (cd "$dir" && npx --yes "${wanted:-pnpm}" "$@")
    else
        (cd "$dir" && corepack pnpm "$@")
    fi
}

build_vencord() { (cd "$1" && node --require=./scripts/suppressExperimentalWarnings.js scripts/build/build.mjs); }

# Prints the id git gives a file's contents. Windows line ends count as plain ones, as they do in the
# repo. Prints nothing if this computer has no program to work it out with.
git_id() {
    local size sum=""
    if have sha1sum; then sum="sha1sum"; elif have shasum; then sum="shasum"; else return 0; fi
    size="$(tr -d '\r' <"$1" | wc -c | tr -d '[:space:]')"
    { printf 'blob %s\0' "$size"; tr -d '\r' <"$1"; } | "$sum" | cut -d ' ' -f 1
}

# Prints whether a file with this id is one of the versions the repo has had: yes, no, or unknown when
# GitHub can't be asked. Only the id goes to GitHub, nothing of the file itself.
repo_version() {
    local code=""
    if [ -n "$1" ] && have curl; then
        code="$(curl -s -o /dev/null -I -m 15 -A discord-rice-installer -w '%{http_code}' "https://api.github.com/repos/$REPO/git/blobs/$1" 2>/dev/null || true)"
    fi
    case "$code" in
        200) echo yes ;;
        404) echo no ;;
        *) echo unknown ;;
    esac
}

# A file that is about to be replaced and is not one of the repo's own versions was changed by hand, so it
# is kept next to the new one as .bak. When GitHub can't say, it is kept to be safe.
asked_id=""
asked_answer=""
backup_edited() { # the file that is there, the new file, the mod's name, what the file is
    local id
    [ -f "$1" ] || return 0
    if cmp -s "$1" "$2"; then return 0; fi
    id="$(git_id "$1")"
    if [ -n "$id" ] && [ "$id" = "$(git_id "$2")" ]; then return 0; fi
    if [ -z "$id" ] || [ "$id" != "$asked_id" ]; then
        asked_id="$id"
        asked_answer="$(repo_version "$id")"
    fi
    if [ "$asked_answer" = yes ]; then return 0; fi
    cp "$1" "$1.bak"
    if [ "$asked_answer" = no ]; then
        warn "$3: the $4 here was edited. Your version is kept next to the new one as $(basename "$1").bak."
        info "  Changes made in the discord-rice window, QuickCSS or Custom CSS are not in that file and stay as they are."
    else
        info "$3: GitHub couldn't say whether the $4 here was edited, so it is kept as $(basename "$1").bak."
    fi
}

# Puts the theme into one mod's themes folder, and BetterDiscord's plugins into its plugins folder.
put_theme() { # the mod's folder, the mod's name
    local themes="$1/themes" plugins plugin
    if picked "theme:$2"; then
        mkdir -p "$themes"
        backup_edited "$themes/$THEME_FILE" "$src/$THEME_FILE" "$2" "theme file"
        cp "$src/$THEME_FILE" "$themes/"
        info "$2: $themes"
    fi
    if [ "$2" = "BetterDiscord" ]; then
        plugins="$1/plugins"
        mkdir -p "$plugins"
        for plugin in "$src"/betterdiscord/*.plugin.js; do
            if ! picked "bd:$(basename "$plugin" .plugin.js)"; then continue; fi
            cp "$plugin" "$plugins/"
            info "$2: plugin $(basename "$plugin" .plugin.js)"
        done
    fi
}

install_theme() {
    local i
    if ! picked_any theme && ! picked_any bd; then return 0; fi
    step "Theme"
    for i in "${!mod_names[@]}"; do
        put_theme "${mod_dirs[$i]}" "${mod_names[$i]}"
    done
}

# Prints the folder of Orion in a Vencord build's userplugins, whatever it is called there.
find_orion() {
    local folder
    for folder in "$1"/*/; do
        if [ -f "${folder}orion.ts" ] && [ -f "${folder}index.tsx" ]; then
            printf '%s\n' "${folder%/}"
            return 0
        fi
    done
    return 0
}

ask_orion() {
    printf '\n'
    info "Orion (github.com/nyxxbit/discord-quest-completer) is somebody else's Vencord plugin. It completes"
    info "Discord Quests without playing them. It is not part of discord-rice and not checked by it: saying"
    info "yes downloads its newest code from its own repo into this Vencord build."
    warn "Its own README says Discord has been restricting accounts for quest automation since April 2026."
    ask "  Add Orion too?"
}

# Fetches Orion into the build, or updates the copy that is there. Sets $orion_state.
install_orion() {
    local userplugins="$1" existing
    existing="$(find_orion "$userplugins")"
    if [ -n "$existing" ] && [ -e "$existing/.git" ]; then
        info "Orion: updating $existing ..."
        orion_before="$(git -C "$existing" rev-parse HEAD)"
        if git -C "$existing" pull --ff-only; then
            orion_state="updated"
            orion_dir="$existing"
        else
            warn "Orion couldn't be updated (git pull failed). The copy that is there is kept."
            orion_state="present"
        fi
    elif [ -n "$existing" ]; then
        info "Orion is already in this build ($existing), not as a git download, so it is left as it is."
        orion_state="present"
    else
        info "Orion: downloading $ORION_REPO ..."
        if git clone --depth 1 "$ORION_REPO" "$userplugins/$ORION_FOLDER"; then
            orion_state="added"
            orion_dir="$userplugins/$ORION_FOLDER"
        else
            warn "Orion could not be downloaded. Carrying on without it."
        fi
    fi
}

# Vencord no longer builds, and this run brought Orion in or updated it: take that back.
undo_orion() {
    if [ "$orion_state" = "added" ]; then
        warn "Vencord doesn't build with Orion in it, so Orion is taken out again."
        rm -rf "$orion_dir"
    elif [ "$orion_state" = "updated" ] && [ -n "$orion_before" ]; then
        warn "Vencord doesn't build with the updated Orion, so Orion is put back to how it was."
        git -C "$orion_dir" reset --hard "$orion_before"
    else
        return 1
    fi
    orion_state=""
}

# Notes next to the build which plugin files it was made from, and which plugins were left out. A Flatpak
# Discord can't see Vencord's source, only the build folder; with this note RiceUpdater can still tell there
# that the plugins on GitHub are newer.
write_stamp() {
    local out="$1/dist/discord-rice-plugins.txt" there="$1/src/userplugins" plugin name file id
    if [ ! -d "$1/dist" ]; then return 0; fi
    : >"$out"
    for plugin in "$src"/vencord-plugins/*/; do
        name="$(basename "$plugin")"
        if [ ! -d "$there/$name" ]; then
            printf 'left-out %s\n' "$name" >>"$out"
            continue
        fi
        while IFS= read -r file; do
            id="$(git_id "$there/$file")"
            if [ -z "$id" ]; then
                # no program here to work the ids out with: better no note than half of one
                rm -f "$out"
                return 0
            fi
            printf '%s %s\n' "$id" "$file" >>"$out"
        done < <(cd "$there" && find "$name" -type f | LC_ALL=C sort)
    done
}

# The command that points one install at the build as administrator. Vencord's installer is told where the
# build is the same way its own script (scripts/runInstaller.mjs) tells it.
root_command() { # the Vencord folder, Vencord's installer, the install's folder
    printf 'sudo env VENCORD_USER_DATA_DIR=%q VENCORD_DEV_INSTALL=1 %q --install --location %q\n' "$1" "$2" "$3"
}

# Points every install in $targets at the build in $1, with Vencord's own installer. Sets not_loaded when
# none of them loads the build afterwards.
point_discord() {
    local dir="$1" line loc res base kind cli="" loaded=0 names=""
    local todo=() as_root=() missed=()

    for line in "${targets[@]}"; do
        IFS='|' read -r _ loc res base kind <<<"$line"
        if [ "$(vencord_loaded_by "$res")" = "$dir" ]; then
            info "Already loads this build: $(install_name "$loc" "$kind")"
        else
            todo+=("$line")
        fi
    done

    if [ "${#todo[@]}" -gt 0 ]; then
        if pgrep -x Discord >/dev/null 2>&1 || pgrep -x discord >/dev/null 2>&1; then
            warn "Discord is running. Quit it completely first."
            if has_tty; then
                printf '  Press Enter when it is closed ' >/dev/tty
                read -r _ </dev/tty || true
            fi
        fi
        case "$(uname -s)" in
            Darwin) cli="$dir/dist/Installer/VencordInstallerCli-darwin" ;;
            *) cli="$dir/dist/Installer/VencordInstallerCli-linux" ;;
        esac
        # Vencord's own script downloads its installer into the build folder. Asked for its version, it does
        # only that; the installer is then told which Discord to change, one at a time
        info "Fetching Vencord's installer ..."
        (cd "$dir" && node scripts/runInstaller.mjs -- --version) || true
        if [ ! -x "$cli" ]; then
            not_loaded=1
            warn "Vencord's installer could not be downloaded, so Discord does not load the build yet."
            info "Run this again later. Or, in $dir:  node scripts/runInstaller.mjs -- --install"
            return 0
        fi

        for line in "${todo[@]}"; do
            IFS='|' read -r _ loc res base kind <<<"$line"
            if can_change "$res"; then
                info "Pointing Discord at the build: $(install_name "$loc" "$kind")"
                VENCORD_USER_DATA_DIR="$dir" VENCORD_DEV_INSTALL=1 "$cli" --install --location "$loc" || true
            else
                as_root+=("$line")
            fi
        done

        if [ "${#as_root[@]}" -gt 0 ]; then
            info "Installed for the whole system, so only an administrator may change it:"
            for line in "${as_root[@]}"; do
                IFS='|' read -r _ loc res base kind <<<"$line"
                info "  $(install_name "$loc" "$kind")"
            done
            info "The same step as administrator:"
            for line in "${as_root[@]}"; do
                IFS='|' read -r _ loc res base kind <<<"$line"
                info "  $(root_command "$dir" "$cli" "$loc")"
            done
            if have sudo && ask_yes "  Run that now? (sudo asks for your password)"; then
                for line in "${as_root[@]}"; do
                    IFS='|' read -r _ loc res base kind <<<"$line"
                    sudo env VENCORD_USER_DATA_DIR="$dir" VENCORD_DEV_INSTALL=1 "$cli" --install --location "$loc" || true
                done
            fi
        fi
    fi

    # Vencord's installer doesn't say whether it worked, so look
    for line in "${targets[@]}"; do
        IFS='|' read -r _ loc res base kind <<<"$line"
        if [ "$(vencord_loaded_by "$res")" = "$dir" ]; then
            loaded=$((loaded + 1))
        else
            missed+=("$line")
            names="$names${names:+, }$(install_name "$loc" "$kind")"
        fi
    done

    if [ "${#missed[@]}" -eq 0 ]; then return 0; fi
    if [ "$loaded" = 0 ]; then
        not_loaded=1
        warn "Couldn't confirm that Discord loads this build."
        info "Run this in a terminal yourself, then fully restart Discord:"
    else
        warn "Left as it was: $names"
        info "If that is the Discord you start, run this in a terminal, then fully restart Discord:"
    fi
    for line in "${missed[@]}"; do
        IFS='|' read -r _ loc res base kind <<<"$line"
        if can_change "$res" || [ ! -x "$cli" ]; then
            info "  (cd $(printf '%q' "$dir") && node scripts/runInstaller.mjs -- --install --location $(printf '%q' "$loc"))"
        else
            info "  $(root_command "$dir" "$cli" "$loc")"
        fi
    done
}

# Sets $built_dir when the plugins are in and built.
# The folder of the Vencord source: the one asked for, the one in use, or where a new one goes.
vencord_source_dir() {
    local dir
    dir="${vencord_dir:-$(find_vencord_in_use)}"
    dir="${dir:-$HOME/Vencord}"
    case "$dir" in
        /*) printf '%s\n' "$dir" ;;
        *) printf '%s\n' "$PWD/$dir" ;;
    esac
}

install_plugins() {
    local dir node_major needed plugin name existing i line base kind tried=0 uses_vesktop=0
    step "Vencord plugins"

    if ! have git || ! have node; then
        if install_the_tools; then tried=1; fi
    fi
    if ! have git || ! have node; then
        if [ "$tried" = 1 ]; then
            warn "git and Node.js are still not both there. Open a new terminal and run this again."
        else
            warn "The plugins need git and Node.js (https://nodejs.org), and at least one is missing."
            info "Install them with your package manager and run this again. Nothing was changed for the plugins."
        fi
        return 0
    fi

    dir="$(vencord_source_dir)"

    # asked now, before the slow part, so the rest can run unattended
    if picked orion; then want_orion=1; fi
    if [ "$want_orion" = 0 ] && [ "$chosen" = 0 ] && [ -z "$(find_orion "$dir/src/userplugins")" ]; then
        if ask_orion; then want_orion=1; fi
    fi

    if is_vencord_source "$dir"; then
        info "Vencord source: $dir"
    elif [ -e "$dir" ] && [ -n "$(ls -A "$dir" 2>/dev/null)" ]; then
        die "$dir exists but isn't a Vencord source folder. Pass another one with --vencord-dir."
    else
        info "Downloading Vencord's source to $dir ..."
        git clone "$VENCORD_REPO" "$dir"
    fi

    node_major="$(node -p "process.versions.node.split('.')[0]")"
    needed="$(sed -n 's/.*"node"[[:space:]]*:[[:space:]]*"[^0-9]*\([0-9][0-9]*\).*/\1/p' "$dir/package.json" | head -n 1)"
    needed="${needed:-18}"
    if [ "$node_major" -lt "$needed" ]; then
        warn "Vencord needs Node.js $needed or newer; this computer has $node_major, and package managers often"
        info "carry an older one. Get a current Node.js from https://nodejs.org (or with nvm) and run this again."
        return 0
    fi

    mkdir -p "$dir/src/userplugins"
    for plugin in "$src"/vencord-plugins/*/; do
        name="$(basename "$plugin")"
        if ! picked "vencord:$name"; then continue; fi
        rm -rf "$dir/src/userplugins/$name"
        cp -R "${plugin%/}" "$dir/src/userplugins/$name"
        info "plugin: $name"
    done
    existing="$(find_orion "$dir/src/userplugins")"
    if [ "$want_orion" = 1 ]; then
        install_orion "$dir/src/userplugins"
    elif [ -n "$existing" ]; then
        info "Orion is already in this build ($existing) and stays as it is."
        orion_state="present"
    fi

    if [ ! -d "$dir/node_modules" ]; then
        info "Fetching what Vencord's build needs (pnpm install) ..."
        run_pnpm "$dir" install --frozen-lockfile
    fi
    info "Building Vencord ..."
    if ! build_vencord "$dir"; then
        # a Vencord checkout that was updated since its packages were last fetched
        warn "The build failed. Fetching packages again and retrying once ..."
        if ! { run_pnpm "$dir" install --frozen-lockfile && build_vencord "$dir"; }; then
            # still no build: if this run brought Orion in, see whether Vencord builds without it
            undo_orion || die "Vencord doesn't build; the messages above say why."
            build_vencord "$dir"
        fi
    fi

    write_stamp "$dir"

    find_targets
    # Vencord keeps its themes next to the settings folder of the Discord it runs in, which for a Flatpak is
    # not where the others are. So each Discord the build is for gets the theme there, also when pointing
    # it at the build is left to you (--no-inject) or to the sudo step
    for line in "${targets[@]}"; do
        IFS='|' read -r _ _ _ base kind <<<"$line"
        if [ "$kind" = flatpak ]; then flatpak_target=1; else plain_target=1; fi
        if add_mod "Vencord" "$base/Vencord"; then put_theme "$base/Vencord" "Vencord"; fi
    done
    if [ "$no_inject" = 1 ]; then
        info "Not pointing Discord at the build (--no-inject)."
    elif [ "${#targets[@]}" -gt 0 ]; then
        point_discord "${dir%/}"
    else
        for i in "${!mod_names[@]}"; do
            if [ "${mod_names[$i]}" = "Vesktop" ]; then uses_vesktop=1; fi
        done
        if [ "$uses_vesktop" = 0 ]; then
            not_loaded=1
            warn "Found no Discord app on this computer, so nothing points at the build yet."
            info "Install Discord (not the snap: Vencord can't change that one) and run this again."
        fi
    fi
    for i in "${!mod_names[@]}"; do
        if [ "${mod_names[$i]}" = "Vesktop" ]; then
            info "Vesktop: set Settings > Vesktop Settings > Vencord Location to $dir/dist"
            break
        fi
    done
    built_dir="$dir"
}

# Sunbird's folder, next to the data of the Phoenix it runs in. Prints nothing if there is none.
sunbird_home() {
    local dir
    if [ -n "${PHOENIX_HOME:-}" ]; then
        dir="$PHOENIX_HOME"
    elif [ -n "${LIBDISCORD_DATA_DIR:-}" ]; then
        dir="$LIBDISCORD_DATA_DIR/sunbird"
    elif [ "$(uname -s)" = Darwin ]; then
        dir="$HOME/Library/Application Support/libdiscord/sunbird"
    else
        dir="${XDG_DATA_HOME:-$HOME/.local/share}/discord-phoenix/sunbird"
    fi
    if [ -d "$dir" ]; then printf '%s\n' "$dir"; fi
}

sha256_of() {
    if have sha256sum; then sha256sum <"$1" | cut -d ' ' -f 1; elif have shasum; then shasum -a 256 <"$1" | cut -d ' ' -f 1; fi
}

# This computer the way Sunbird's registry names it.
sunbird_platform() {
    local system cpu
    case "$(uname -s)" in Darwin) system="macos" ;; *) system="linux" ;; esac
    case "$(uname -m)" in
        arm64 | aarch64) if [ "$system" = macos ]; then cpu="arm64"; else cpu="aarch64"; fi ;;
        *) cpu="x86_64" ;;
    esac
    printf '%s-%s\n' "$system" "$cpu"
}

# Downloads the newest shader-background from Sunbird's plugin registry, the way Sunbird's catalog does: the
# registry lists a checksum for each version, and a file that doesn't match it is not kept. The registry's
# list is one JSON object per version; split at each { it is one line per version, so it needs no jq.
get_shader_plugin() { # the file to write
    local platform newest version sum
    platform="$(sunbird_platform)"
    have curl || { warn "curl is needed to download $SHADER_PLUGIN."; return 1; }
    newest="$({ curl -fsSL -m 30 "$SUNBIRD_REGISTRY/index.json" || true; } | tr -d '\r\n' | tr '{' '\n' |
        { grep "\"name\": *\"$SHADER_PLUGIN\"" || true; } | { grep "\"$platform\"" || true; } |
        sed -n 's/.*"version": *"\([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\)".*"sha256": *"\([0-9a-fA-F]*\)".*/\1 \2/p' |
        sort -t . -k 1,1n -k 2,2n -k 3,3n | tail -n 1)"
    version="${newest%% *}"
    sum="$(printf '%s' "${newest#* }" | tr 'A-F' 'a-f')"
    if [ -z "$version" ] || [ "${#sum}" -ne 64 ]; then
        warn "$SHADER_PLUGIN for $platform was not found at $SUNBIRD_REGISTRY."
        return 1
    fi
    if ! curl -fsSL -m 60 -o "$1.download" "$SUNBIRD_REGISTRY/$SHADER_PLUGIN/$version/plugin.wasm"; then
        rm -f "$1.download"
        warn "$SHADER_PLUGIN could not be downloaded from $SUNBIRD_REGISTRY."
        return 1
    fi
    if [ "$(sha256_of "$1.download")" != "$sum" ]; then
        rm -f "$1.download"
        warn "$SHADER_PLUGIN: the download does not match the checksum listed at $SUNBIRD_REGISTRY, so it was not kept."
        return 1
    fi
    mv -f "$1.download" "$1"
    info "plugin: $SHADER_PLUGIN $version, from $SUNBIRD_REGISTRY"
}

# Downloads the newest release of discord-quests, unless that is the one that is there. GitHub lists a checksum
# for each file of a release, and a file that doesn't match it is not kept.
get_quests_plugin() { # the file to write
    local found sum url version
    have curl || { warn "curl is needed to download $QUESTS_PLUGIN."; return 0; }
    # [^{}]* keeps both to the same file of the release
    found="$({ curl -fsSL -m 30 "https://api.github.com/repos/$QUESTS_REPO/releases/latest" || true; } | tr -d '\r\n' |
        { grep -oE "\"digest\": *\"sha256:[0-9a-f]{64}\"[^{}]*/releases/download/[A-Za-z0-9._-]+/$QUESTS_PLUGIN\\.wasm\"" || true; } | head -n 1)"
    if [ -z "$found" ]; then
        warn "$QUESTS_PLUGIN could not be found at github.com/$QUESTS_REPO."
        return 0
    fi
    sum="$(printf '%s' "$found" | sed 's/^[^:]*: *"sha256:\([0-9a-f]*\)".*/\1/')"
    version="$(printf '%s' "$found" | sed 's|.*/releases/download/\([^/]*\)/.*|\1|')"
    url="https://github.com/$QUESTS_REPO/releases/download/$version/$QUESTS_PLUGIN.wasm"
    if [ -f "$1" ] && [ "$(sha256_of "$1")" = "$sum" ]; then
        info "Sunbird: plugin $QUESTS_PLUGIN is the newest already ($version)"
        return 0
    fi
    if ! curl -fsSL -m 60 -o "$1.download" "$url"; then
        rm -f "$1.download"
        warn "$QUESTS_PLUGIN could not be downloaded from github.com/$QUESTS_REPO."
        return 0
    fi
    if [ "$(sha256_of "$1.download")" != "$sum" ]; then
        rm -f "$1.download"
        warn "$QUESTS_PLUGIN: the download does not match the checksum GitHub lists, so it was not kept."
        return 0
    fi
    mv -f "$1.download" "$1"
    info "Sunbird: plugin $QUESTS_PLUGIN $version, from github.com/$QUESTS_REPO"
}

ask_quest_automation() { # its key in the menu
    printf '\n'
    case "$1" in
        phoenix:autoaccept) info "Auto-accept in $QUESTS_PLUGIN: it accepts new Orb quests for you." ;;
        phoenix:autocomplete)
            info "Auto-complete in $QUESTS_PLUGIN: it completes the Orb quests you have accepted without you playing or"
            info "watching, by telling Discord that you did."
            ;;
        phoenix:autoclaim) info "Auto-claim in $QUESTS_PLUGIN: it claims the reward when an Orb quest is done." ;;
    esac
    warn "Discord has been restricting accounts for quest automation since April 2026. The risk is yours."
    ask "  Turn it on?"
}

discord_running() { have pgrep && pgrep -i discord >/dev/null 2>&1; }

# What a switch of discord-quests is to be: the way it was ticked, so off when it was left out.
quest_switch() { # accept, complete or claim
    if picked "phoenix:auto$1"; then printf true; else printf false; fi
}
quest_automation_picked() { picked phoenix:autoaccept || picked phoenix:autocomplete || picked phoenix:autoclaim; }

# Sets the quest switches in Sunbird's plugins.json. Only that spot is changed, so everything else in the
# file stays as Sunbird wrote it. The name with a colon is only ever its entry under "settings".
set_quest_switches() { # the file
    local json re key value before body after new=""
    json="$(tr -d '\r\n' <"$1")" # line ends are only ever between things in JSON, never in them
    re="^(.*\"$QUESTS_PLUGIN\"[[:space:]]*:[[:space:]]*\{)([^{}]*)(\}.*)\$"
    if [[ $json =~ $re ]]; then
        before="${BASH_REMATCH[1]}"
        body="${BASH_REMATCH[2]}"
        after="${BASH_REMATCH[3]}"
        for key in accept complete claim; do
            value="$(quest_switch "$key")"
            key="auto_$key"
            re="^(.*\"$key\"[[:space:]]*:[[:space:]]*)(true|false)(.*)\$"
            if [[ $body =~ $re ]]; then
                body="${BASH_REMATCH[1]}$value${BASH_REMATCH[3]}"
            else
                if [ -n "${body//[[:space:]]/}" ]; then body="$body,"; fi
                body="$body\"$key\":$value"
            fi
        done
        new="$before$body$after"
    else
        body="\"$QUESTS_PLUGIN\":{\"auto_accept\":$(quest_switch accept),\"auto_complete\":$(quest_switch complete),\"auto_claim\":$(quest_switch claim)}"
        re='^(.*"settings"[[:space:]]*:[[:space:]]*\{)(.*\}[[:space:]]*)$'
        if ! [[ $json =~ $re ]]; then
            body="\"settings\":{$body}"
            re='^([[:space:]]*\{)(.*\}[[:space:]]*)$'
            [[ $json =~ $re ]] || return 1
        fi
        before="${BASH_REMATCH[1]}"
        after="${BASH_REMATCH[2]}"
        re='^[[:space:]]*\}'
        if ! [[ $after =~ $re ]]; then body="$body,"; fi
        new="$before$body$after"
    fi
    # a copy first, so the new file keeps the old one's permissions
    cp -p "$1" "$1.rice-new" && printf '%s' "$new" >"$1.rice-new" && mv -f "$1.rice-new" "$1"
}

# Sets the three switches the way they were ticked, the ones left out to off.
set_quest_automation() { # Sunbird's folder
    local problem="" state="" key _
    if discord_running; then
        warn "Discord is running, and would undo this. Quit it completely first."
        if has_tty; then
            printf '  Press Enter when it is closed ' >/dev/tty
            read -r _ </dev/tty || true
        fi
    fi
    if discord_running; then
        problem="Discord is still running"
    elif [ ! -f "$1/plugins/$QUESTS_PLUGIN.wasm" ]; then
        problem="the plugin is not there"
    elif [ ! -f "$1/plugins.json" ]; then
        problem="Sunbird has not run yet, so it has no settings"
    elif ! set_quest_switches "$1/plugins.json"; then
        problem="plugins.json could not be changed"
    fi
    if [ -z "$problem" ]; then
        for key in accept complete claim; do
            if [ "$(quest_switch "$key")" = true ]; then state="$state, auto-$key on"; else state="$state, auto-$key off"; fi
        done
        info "Sunbird: $QUESTS_PLUGIN: ${state#, }"
    else
        warn "The quest automation was not set ($problem)."
        info "Set it yourself under Settings > Sunbird > Plugins > Discord Quests."
    fi
}

# Whether Sunbird has this project's list among its plugin repositories.
has_updates() { grep -qF "\"$PLUGIN_INDEX\"" "$1/repos.json" 2>/dev/null; } # Sunbird's folder

# Puts an entry first in a JSON list ([) or object ({). Fails when the file holds something else.
add_json_entry() { # the file, [ or {, the entry
    local json="" re rest entry="$3" close="]"
    if [ "$2" = "{" ]; then close="}"; fi
    if [ -f "$1" ]; then json="$(tr -d '\r\n' <"$1")"; else json="$2$close"; fi
    re="^[[:space:]]*\\$2(.*)\\$close[[:space:]]*\$"
    [[ $json =~ $re ]] || return 1
    rest="${BASH_REMATCH[1]}"
    if [ -n "${rest//[[:space:]]/}" ]; then entry="$entry,"; fi
    # a copy first, so the new file keeps the old one's permissions
    if [ -f "$1" ]; then cp -p "$1" "$1.rice-new" || return 1; fi
    printf '%s\n  %s%s\n%s\n' "$2" "$entry" "$rest" "$close" >"$1.rice-new" && mv -f "$1.rice-new" "$1"
}

# Notes where a plugin came from in Sunbird's plugin-sources.json.
set_plugin_source() { # Sunbird's folder, the plugin
    local file="$1/plugin-sources.json" json re
    if [ -f "$file" ]; then
        json="$(tr -d '\r\n' <"$file")"
        re="^(.*\"$2\"[[:space:]]*:[[:space:]]*\")[^\"]*(\".*)\$"
        if [[ $json =~ $re ]]; then
            cp -p "$file" "$file.rice-new" && printf '%s' "${BASH_REMATCH[1]}$PLUGIN_INDEX${BASH_REMATCH[2]}" >"$file.rice-new" &&
                mv -f "$file.rice-new" "$file"
            return
        fi
    fi
    add_json_entry "$file" "{" "\"$2\": \"$PLUGIN_INDEX\""
}

# Adds this project's list to Sunbird's plugin repositories, and notes that the plugins that are here came from
# it. Sunbird does the updating itself, when Discord starts. The same as Add Repository in its Plugin Catalog.
add_updates() { # Sunbird's folder
    local names=() name ok=1
    if [ -f "$1/plugins/$PHOENIX_PLUGIN" ]; then names+=("discord-rice"); fi
    if [ -f "$1/plugins/$HIDE_PLUGIN" ]; then names+=("hide-channel"); fi
    if [ -f "$1/plugins/$QUESTS_PLUGIN.wasm" ]; then names+=("$QUESTS_PLUGIN"); fi
    if [ "${#names[@]}" -eq 0 ]; then return 0; fi
    if ! has_updates "$1"; then add_json_entry "$1/repos.json" "[" "\"$PLUGIN_INDEX\"" || ok=0; fi
    for name in "${names[@]}"; do
        if [ "$ok" = 1 ]; then set_plugin_source "$1" "$name" || ok=0; fi
    done
    if [ "$ok" = 1 ]; then
        name="${names[*]}"
        info "Sunbird: keeps ${name// / and } up to date from github.com/$REPO"
    else
        warn "Automatic updates could not be set up."
        info "Add the list yourself under Settings > Sunbird > Plugin Catalog > Add Repository:"
        info "  $PLUGIN_INDEX"
    fi
}

remove_updates() { # Sunbird's folder
    local file json re url="\"${PLUGIN_INDEX//./\\.}\"" was
    for file in "$1/repos.json" "$1/plugin-sources.json"; do
        if ! grep -qF "\"$PLUGIN_INDEX\"" "$file" 2>/dev/null; then continue; fi
        json="$(tr -d '\r\n' <"$file")"
        was=""
        re="$url"
        if [ "$file" = "$1/plugin-sources.json" ]; then re="\"[^\"]*\"[[:space:]]*:[[:space:]]*$url"; fi
        while [ "$json" != "$was" ]; do
            was="$json"
            if [[ $json =~ ^(.*),[[:space:]]*$re(.*)$ ]] || [[ $json =~ ^(.*)$re[[:space:]]*,?(.*)$ ]]; then
                json="${BASH_REMATCH[1]}${BASH_REMATCH[2]}"
            fi
        done
        # nothing else in it: Sunbird makes a new one when it needs it
        if [[ ${json//[[:space:]]/} == "[]" || ${json//[[:space:]]/} == "{}" ]]; then
            rm -f "$file"
            continue
        fi
        cp -p "$file" "$file.rice-new" && printf '%s' "$json" >"$file.rice-new" && mv -f "$file.rice-new" "$file"
    done
}

install_phoenix() { # Sunbird's folder
    local themes="$1/themes" plugins="$1/plugins" from="$src/phoenix" font wanted
    if ! picked_any phoenix; then return 0; fi
    step "Discord Phoenix (Sunbird)"
    mkdir -p "$themes/fonts" "$plugins"

    if picked phoenix:theme; then
        # the fonts and the picture first: Sunbird rereads the theme file as soon as it changes
        for font in "$from"/fonts/*.ttf; do
            if ! cmp -s "$font" "$themes/fonts/$(basename "$font")"; then cp "$font" "$themes/fonts/"; fi
        done
        if [ ! -f "$themes/$PHOENIX_WALLPAPER" ]; then
            cp "$from/$PHOENIX_WALLPAPER" "$themes/"
        elif ! cmp -s "$from/$PHOENIX_WALLPAPER" "$themes/$PHOENIX_WALLPAPER"; then
            info "Sunbird: $PHOENIX_WALLPAPER is a picture of your own and stays."
        fi
        backup_edited "$themes/$THEME_FILE" "$from/$THEME_FILE" "Sunbird" "theme file"
        cp "$from/$THEME_FILE" "$themes/"
        info "Sunbird: $themes"
    fi
    if picked phoenix:plugin; then
        backup_edited "$plugins/$PHOENIX_PLUGIN" "$from/$PHOENIX_PLUGIN" "Sunbird" "plugin"
        cp "$from/$PHOENIX_PLUGIN" "$plugins/"
        info "Sunbird: plugin discord-rice"
    fi
    if picked phoenix:hide; then
        backup_edited "$plugins/$HIDE_PLUGIN" "$from/$HIDE_PLUGIN" "Sunbird" "plugin"
        cp "$from/$HIDE_PLUGIN" "$plugins/"
        info "Sunbird: plugin hide-channel"
    fi
    if picked phoenix:quests; then get_quests_plugin "$plugins/$QUESTS_PLUGIN.wasm"; fi
    if picked phoenix:updates; then add_updates "$1"; fi
    if quest_automation_picked; then set_quest_automation "$1"; fi

    # Sunbird keeps the one that is there up to date itself
    if [ -f "$plugins/$SHADER_PLUGIN.wasm" ]; then return 0; fi
    no_shader=1
    if [ "$theme_only" = 1 ]; then return 0; fi
    wanted=0
    if picked phoenix:shader; then wanted=1; fi
    if [ "$wanted" = 0 ] && [ "$chosen" = 0 ]; then
        info "The wallpaper is drawn by $SHADER_PLUGIN, a plugin of Sunbird's own, which isn't there yet."
        info "It runs native code in Discord; Sunbird asks you about that itself when Discord starts."
        if ask_yes "  Download it from Sunbird's plugin registry?"; then wanted=1; fi
    fi
    if [ "$wanted" = 1 ] && get_shader_plugin "$plugins/$SHADER_PLUGIN.wasm"; then no_shader=0; fi
    return 0
}

phoenix_help() {
    if ! picked_any phoenix; then return 0; fi
    info "Discord Phoenix: quit Discord completely and start it through Sunbird."
    if [ ! -f "$sunbird/plugins/$PHOENIX_PLUGIN" ]; then
        info "Then turn on discord-rice under Settings > Sunbird > Themes."
    else
        info "The look is on by itself; the discord-rice button in the channel header opens the settings."
    fi
    if [ "$no_shader" = 1 ]; then
        info "For the wallpaper, install $SHADER_PLUGIN under Settings > Sunbird > Plugin Catalog. Without it (or"
        info "desktop-themes) Sunbird shows no Themes tab, and the window is plain dark."
    else
        info "If Sunbird asks whether $SHADER_PLUGIN may run native code, that is what draws the wallpaper."
    fi
    if has_updates "$sunbird"; then
        info "When Discord starts, Sunbird looks for newer versions of the plugins. Sunbird 0.8.7 and older ask first."
        info "It cannot update the theme file: the plugin tells you when to run this installer again for that."
    else
        info "Nothing updates the Phoenix version by itself: run this installer again for a newer one."
    fi
}

uninstall_phoenix() { # Sunbird's folder
    local file font
    local files=("themes/$THEME_FILE" "themes/$THEME_FILE.bak" "plugins/$PHOENIX_PLUGIN" "plugins/$PHOENIX_PLUGIN.bak" "plugins/$HIDE_PLUGIN" "plugins/$HIDE_PLUGIN.bak" "plugins/$QUESTS_PLUGIN.wasm" "storage/discord-rice.json" "storage/hide-channel.json")
    for font in "$src"/phoenix/fonts/*.ttf; do files+=("themes/fonts/$(basename "$font")"); done
    if cmp -s "$src/phoenix/$PHOENIX_WALLPAPER" "$1/themes/$PHOENIX_WALLPAPER"; then
        files+=("themes/$PHOENIX_WALLPAPER")
    elif [ -f "$1/themes/$PHOENIX_WALLPAPER" ]; then
        info "$1/themes/$PHOENIX_WALLPAPER is a picture of your own and stays."
    fi
    for file in "${files[@]}"; do
        if [ -f "$1/$file" ]; then
            rm -f "$1/$file"
            info "removed $1/$file"
        fi
    done
    remove_updates "$1"
    rmdir "$1/themes/fonts" 2>/dev/null || true
    if [ -f "$1/plugins/$SHADER_PLUGIN.wasm" ]; then
        info "$SHADER_PLUGIN is Sunbird's own plugin and stays. Uninstall it in Sunbird's Plugins tab if you don't need it."
    fi
    if grep -q '@name discord-rice wallpaper' "$1/themes.json" 2>/dev/null; then
        info "The wallpaper block is still in $1/themes.json. With Discord closed, delete its quick_css line."
    fi
    info "Restart Discord to finish."
}

picked() { case "$picks" in *" $1 "*) return 0 ;; *) return 1 ;; esac; }
picked_any() { case "$picks" in *" $1:"*) return 0 ;; *) return 1 ;; esac; } # any key that starts with this

add_item() { # key, heading, text, 1 if ticked
    item_keys+=("$1")
    item_groups+=("$2")
    item_texts+=("$3")
    item_on+=("$4")
}

# Lists everything that can be installed on this computer, with what is ticked to begin with. Where some of
# the rice is there already, that is what is there, so just pressing Enter updates it and brings nothing
# back that was left out. --theme-only, --plugins and --phoenix say what is ticked themselves.
list_items() {
    local no_list=0 group theme plugin first on i name dir seen=" " other=0 bd_theme=0 bd_there=" " text userplugins built=0
    if [ "$theme_only" = 1 ] || [ "$want_plugins" = 1 ] || [ "$phoenix_only" = 1 ]; then no_list=1; fi

    if [ -n "$sunbird" ]; then
        group="Discord Phoenix (Sunbird)"
        theme=0
        plugin=0
        first=0
        if [ -f "$sunbird/themes/$THEME_FILE" ]; then theme=1; fi
        if [ -f "$sunbird/plugins/$PHOENIX_PLUGIN" ]; then plugin=1; fi
        if [ "$no_list" = 1 ] || [ "$theme$plugin" = 00 ]; then first=1; fi
        add_item phoenix:theme "$group" "Theme, with its wallpaper and fonts" "$((first | theme))"
        add_item phoenix:plugin "$group" "discord-rice plugin: applies the look, and the settings window" "$(((first | plugin) & !theme_only))"
        if [ ! -f "$sunbird/plugins/$SHADER_PLUGIN.wasm" ]; then
            on="$first"
            if [ "$no_list" = 1 ]; then on="$((phoenix_only & !theme_only))"; fi
            add_item phoenix:shader "$group" "$SHADER_PLUGIN: draws the wallpaper. Sunbird's own plugin, from its registry; it runs
          native code in Discord, and Sunbird asks you about that itself" "$on"
        fi
        on="$first"
        if [ -f "$sunbird/plugins/$QUESTS_PLUGIN.wasm" ]; then on=1; fi
        add_item phoenix:quests "$group" "$QUESTS_PLUGIN: a quest board, opens with /quests" "$((on & !theme_only))"
        on="$first"
        if [ -f "$sunbird/plugins/$HIDE_PLUGIN" ]; then on=1; fi
        add_item phoenix:hide "$group" "hide-channel: right-click a channel to hide it from the list" "$((on & !theme_only))"
        on="$first"
        if has_updates "$sunbird"; then on=1; fi
        # a plugin from before 0.10 was installed when this could not be picked yet, so it was not left out
        if head -n 5 "$sunbird/plugins/$PHOENIX_PLUGIN" 2>/dev/null | grep -q '^// @version 0\.[0-9]\.'; then on=1; fi
        add_item phoenix:updates "$group" "Automatic updates: Sunbird gets newer versions of these plugins from
          this project's list on GitHub when Discord starts" "$((on & !theme_only))"
        on="$((quest_automation & !theme_only))"
        add_item phoenix:autoaccept "$group" "Auto-accept: $QUESTS_PLUGIN accepts Orb quests for you. Risky for your account" "$on"
        add_item phoenix:autocomplete "$group" "Auto-complete: it completes them without you playing. Risky for your account" "$on"
        add_item phoenix:autoclaim "$group" "Auto-claim: it claims the reward when one is done. Risky for your account" "$on"
    fi

    # the rice's plugins without the theme file: the theme was left out, or comes by the online link
    userplugins="$(vencord_source_dir)/src/userplugins"
    if [ "$no_list" = 0 ]; then
        for plugin in $VENCORD_PLUGINS; do
            if [ -d "$userplugins/$plugin" ]; then built=1; fi
        done
    fi
    for i in "${!mod_names[@]}"; do
        name="${mod_names[$i]}"
        dir="${mod_dirs[$i]}"
        if [ "$name" != BetterDiscord ]; then
            other=1
            on="$((!built))"
            for theme in "${!mod_names[@]}"; do
                if [ "${mod_names[$theme]}" = "$name" ] && [ -f "${mod_dirs[$theme]}/themes/$THEME_FILE" ]; then on=1; fi
            done
            # there can be two Vencord folders, one of them a Flatpak's
            case "$seen" in *" $name "*) continue ;; esac
            add_item "theme:$name" "$name" "Theme" "$on"
        else
            if [ -f "$dir/themes/$THEME_FILE" ]; then bd_theme=1; fi
            for plugin in $BD_PLUGINS; do
                if [ -f "$dir/plugins/$plugin.plugin.js" ]; then bd_there="$bd_there$plugin "; fi
            done
        fi
        seen="$seen$name "
    done
    case "$seen" in
        *" BetterDiscord "*)
            first=0
            if [ "$no_list" = 1 ] || [ "$bd_theme$bd_there" = "0 " ]; then first=1; fi
            add_item theme:BetterDiscord BetterDiscord "Theme" "$((first | bd_theme))"
            for plugin in $BD_PLUGINS; do
                on="$first"
                case "$bd_there" in *" $plugin "*) on=1 ;; esac
                if [ "$theme_only" = 1 ] && [ "$plugin.plugin.js" != "$BD_UPDATER" ]; then on=0; fi
                add_item "bd:$plugin" BetterDiscord "$(plugin_text "$plugin")" "$on"
            done
            ;;
    esac

    if [ "$phoenix_only" = 1 ] || [ "$theme_only" = 1 ]; then return 0; fi
    if [ "$new_vencord" = 1 ]; then
        group="Vencord (not here yet: it is downloaded and built from its source, which needs git and Node.js)"
        add_item theme:Vencord "$group" "Vencord itself, with the theme" 1
    elif [ "$want_plugins" = 1 ] || [ "$other" = 1 ]; then
        group="Vencord plugins (Vencord is built from its source for these, which needs git and Node.js)"
    else
        return 0
    fi
    for plugin in $VENCORD_PLUGINS; do
        on="$((want_plugins | new_vencord))"
        if [ -d "$userplugins/$plugin" ]; then on=1; fi
        add_item "vencord:$plugin" "$group" "$(plugin_text "$plugin")" "$on"
    done
    text="Orion: somebody else's plugin, completes Discord Quests by itself. Risky for your account"
    if [ -n "$(find_orion "$userplugins")" ]; then
        orion_there=1
        text="Orion, somebody else's plugin, is there already: update it"
    fi
    add_item orion "$group" "$text" "$want_orion"
}
orion_there=0

# These are never ticked without being asked for one by one.
risky() { case "$1" in orion | phoenix:auto*) return 0 ;; *) return 1 ;; esac; }

# Whether ticking this one needs a warning and a yes first.
needs_yes() { # its place in the list
    if [ "${item_on[$1]}" = 1 ] || ! risky "${item_keys[$1]}"; then return 1; fi
    [ "${item_keys[$1]}" != orion ] || [ "$orion_there" = 0 ]
}

switch_item() { # its place in the list
    if ! needs_yes "$1"; then
        item_on[$1]="$((!item_on[$1]))"
    elif [ "${item_keys[$1]}" = orion ]; then
        if ask_orion; then item_on[$1]=1; fi
    else
        if ask_quest_automation "${item_keys[$1]}"; then item_on[$1]=1; fi
    fi
}

# Waits for a key and puts its name in $menu_key. Fails when the terminal is gone.
menu_key=""
read_key() {
    local key="" wait=1
    if [ "${BASH_VERSINFO[0]}" -ge 4 ]; then wait=0.1; fi # macOS has bash 3.2, which only waits whole seconds
    menu_key=""
    IFS= read -rsn1 key </dev/tty || return 1
    case "$key" in
        "" | $'\r') menu_key=enter ;;
        " ") menu_key=space ;;
        $'\177' | $'\b') menu_key=back ;;
        a | A) menu_key=all ;;
        n | N) menu_key=none ;;
        q | Q) menu_key=quit ;;
        $'\033')
            # Esc by itself, or the start of an arrow key: ESC [ A or ESC O A
            menu_key=back
            IFS= read -rsn1 -t "$wait" key </dev/tty || return 0
            menu_key=""
            if [ "$key" != "[" ] && [ "$key" != O ]; then return 0; fi
            while IFS= read -rsn1 -t "$wait" key </dev/tty; do
                case "$key" in
                    A) menu_key=up ;;
                    B) menu_key=down ;;
                    D) menu_key=back ;;
                    H) menu_key=home ;;
                    F) menu_key=end ;;
                    [0-9\;]) continue ;;
                esac
                break
            done
            ;;
    esac
    return 0
}

# Adds text to the lines of the screen, broken where the window ends: the first line starts with $2, the others
# are indented as far. $1 is the colour.
menu_add() { # colour, start, text
    local line="$2" word empty=1 indent
    printf -v indent '%*s' "${#2}" ''
    set -f
    for word in $3; do
        if [ "$empty" = 0 ] && [ "$((${#line} + 1 + ${#word}))" -gt "$menu_cols" ]; then
            menu_lines+=($'\033['"$1m$line"$'\033[0m')
            line="$indent"
            empty=1
        fi
        if [ "$empty" = 0 ]; then line="$line "; fi
        line="$line$word"
        empty=0
    done
    set +f
    menu_lines+=($'\033['"$1m$line"$'\033[0m')
}

# Puts the lines on screen, over the ones that are there. Without lines it wipes them.
menu_height=0
menu_draw() {
    local out="" line
    if [ "$menu_height" -gt 0 ]; then out=$'\033['"${menu_height}A"; fi
    out="$out"$'\r\033[J'
    for line in "${menu_lines[@]}"; do out="$out$line"$'\n'; done
    printf '%s' "$out" >/dev/tty
    menu_height="${#menu_lines[@]}"
}
menu_wipe() {
    menu_lines=()
    menu_draw
}

# One screen of the menu, from the rows in row_texts, row_groups (headings), row_on, row_dead (can't be picked) and
# row_items (their place in the list, or nothing). Up and Down move, Space ticks. Puts "next" (Enter), "back",
# "quit", "gone" (no terminal any more) or "small" (too few lines for it) in $menu_answer and the row the marker is
# on in $menu_at.
menu_answer=""
menu_at=0
show_menu() { # title, the row to start on, help lines
    local title="$1" i start colour group headings=0 last size
    menu_at="$2"
    shift 2
    menu_height=0
    menu_answer=""
    last="$((${#row_texts[@]} - 1))"
    for i in "${!row_texts[@]}"; do
        if [ "${row_groups[$i]}" != "${row_groups[0]}" ]; then headings=1; fi
    done
    while [ "${row_dead[$menu_at]}" = 1 ]; do menu_at="$(((menu_at + 1) % (last + 1)))"; done
    while [ -z "$menu_answer" ]; do
        size="$(stty size </dev/tty 2>/dev/null)" || size=""
        menu_rows="${size% *}"
        menu_cols="${size#* }"
        # some terminals don't say, or say 0
        if [ "${menu_rows:-0}" -lt 1 ]; then menu_rows=24; fi
        if [ "${menu_cols:-0}" -lt 1 ]; then menu_cols=80; fi
        menu_cols="$((menu_cols - 1))"
        menu_lines=("")
        menu_add 36 "> " "$title"
        group=""
        if [ "$headings" = 0 ]; then menu_lines+=(""); fi
        for i in "${!row_texts[@]}"; do
            if [ "$headings" = 1 ] && [ "${row_groups[$i]}" != "$group" ]; then
                group="${row_groups[$i]}"
                menu_lines+=("")
                menu_add 1 "  " "$group"
            fi
            start="    "
            colour=0
            if [ "$i" = "$menu_at" ]; then
                start="  > "
                colour=36
            fi
            if [ "${row_dead[$i]}" = 1 ]; then
                start="$start    "
                colour=2
            elif [ "${row_on[$i]}" = 1 ]; then
                start="${start}[x] "
            else
                start="${start}[ ] "
            fi
            menu_add "$colour" "$start" "${row_texts[$i]}"
        done
        menu_lines+=("")
        for i in "$@"; do menu_add 2 "  " "$i"; done
        if [ "${#menu_lines[@]}" -ge "$menu_rows" ] || [ "$menu_cols" -lt 40 ]; then
            menu_answer="small"
            break
        fi
        menu_draw
        if ! read_key; then
            menu_answer="gone"
            break
        fi
        case "$menu_key" in
            up | down)
                while :; do
                    if [ "$menu_key" = up ]; then i=-1; else i=1; fi
                    menu_at="$(((menu_at + i + last + 1) % (last + 1)))"
                    if [ "${row_dead[$menu_at]}" = 0 ]; then break; fi
                done
                ;;
            home) for ((i = last; i >= 0; i--)); do if [ "${row_dead[$i]}" = 0 ]; then menu_at="$i"; fi; done ;;
            end) for i in "${!row_texts[@]}"; do if [ "${row_dead[$i]}" = 0 ]; then menu_at="$i"; fi; done ;;
            enter) menu_answer="next" ;;
            back) menu_answer="back" ;;
            quit) menu_answer="quit" ;;
            all | none)
                for i in "${!row_texts[@]}"; do
                    if [ "${row_dead[$i]}" = 1 ]; then continue; fi
                    if [ "$menu_key" = none ]; then
                        row_on[$i]=0
                    elif [ -z "${row_items[$i]}" ] || ! risky "${item_keys[${row_items[$i]}]}"; then
                        row_on[$i]=1
                    fi
                    if [ -n "${row_items[$i]}" ]; then item_on[${row_items[$i]}]="${row_on[$i]}"; fi
                done
                ;;
            space)
                i="${row_items[$menu_at]}"
                if [ -z "$i" ]; then
                    row_on[$menu_at]="$((!row_on[$menu_at]))"
                elif needs_yes "$i"; then
                    # the question takes the menu's place
                    menu_wipe
                    menu_off
                    switch_item "$i"
                    menu_on
                    menu_height=0
                else
                    switch_item "$i"
                fi
                if [ -n "$i" ]; then row_on[$menu_at]="${item_on[$i]}"; fi
                ;;
        esac
    done
    menu_wipe
}

# Which Discord something in the list is for.
section_of() { # key
    case "$1" in
        phoenix:*) printf phoenix ;;
        bd:* | theme:BetterDiscord) printf bd ;;
        *) printf vencord ;; # Vesktop too: it takes the same plugins
    esac
}

# The menu: first which Discord, then a screen with what there is for each one picked. Sets $picked_how as
# pick_items does, or to "small" when the terminal can't show it.
pick_by_menu() {
    local i s page=-1 at=0 names title enter all="A = all" section text pages=() of=()
    local keys=(phoenix vencord bd) on=(0 0 0) dead=(1 1 1)
    local texts=("Sunbird, for Discord Phoenix" "Vencord" "BetterDiscord")
    local from=("github.com/sunbird-tools/sunbird" "vencord.dev" "betterdiscord.app")
    picked_how="small"
    if ! have stty || [ "${TERM:-dumb}" = dumb ]; then return 0; fi
    for i in "${!item_keys[@]}"; do
        section="$(section_of "${item_keys[$i]}")"
        of+=("$section")
        if risky "${item_keys[$i]}"; then all="A = all but the risky ones"; fi
        if [ "${item_keys[$i]}" = theme:Vesktop ]; then texts[1]="Vencord and Vesktop"; fi
        for s in 0 1 2; do
            if [ "${keys[$s]}" != "$section" ]; then continue; fi
            dead[$s]=0
            # something risky is only on this early when an option asked for it
            if risky "${item_keys[$i]}" && [ "${item_on[$i]}" = 1 ]; then on[$s]=1; fi
        done
    done
    if [ "$new_vencord" = 1 ]; then
        texts[1]="Vencord - not here yet, so it is downloaded and built from its source. That needs git and Node.js"
    fi
    for s in 0 1 2; do
        if [ "${dead[$s]}" = 1 ]; then texts[$s]="${texts[$s]} - not on this computer. Get it from ${from[$s]} first"; fi
    done

    menu_on
    # an Enter from pasting the command must not answer the menu
    if [ "${BASH_VERSINFO[0]}" -ge 4 ]; then while IFS= read -rsn1 -t 0.05 text </dev/tty; do :; done; fi
    while :; do
        row_texts=()
        row_groups=()
        row_on=()
        row_dead=()
        row_items=()
        if [ "$page" -lt 0 ]; then
            row_texts=("${texts[@]}")
            row_groups=("" "" "")
            row_on=("${on[@]}")
            row_dead=("${dead[@]}")
            row_items=("" "" "")
            show_menu "Which Discord do you want to set up?" "$at" "Up/Down = move, Enter = next, Q = quit" \
                "More than one: tick them with Space first."
            on=("${row_on[@]}")
            at="$menu_at"
            if [ "$menu_answer" = back ]; then menu_answer="quit"; fi
            pages=()
            for s in 0 1 2; do if [ "${on[$s]}" = 1 ]; then pages+=("$s"); fi; done
            if [ "${#pages[@]}" -eq 0 ]; then pages=("$at"); fi
        else
            s="${pages[$page]}"
            for i in "${!item_keys[@]}"; do
                if [ "${of[$i]}" != "${keys[$s]}" ]; then continue; fi
                row_texts+=("${item_texts[$i]}")
                row_groups+=("${item_groups[$i]}")
                row_on+=("${item_on[$i]}")
                row_dead+=(0)
                row_items+=("$i")
            done
            title="${texts[$s]}"
            if [ "${#pages[@]}" -gt 1 ]; then title="$title ($((page + 1)) of ${#pages[@]})"; fi
            enter="Enter = next"
            if [ "$((page + 1))" -eq "${#pages[@]}" ]; then enter="Enter = install"; fi
            show_menu "$title" 0 "Up/Down = move, Space = tick, $all, N = none" "$enter, Left = back, Q = quit" \
                "What is not ticked is left as it is; nothing is removed."
        fi
        case "$menu_answer" in
            next) page="$((page + 1))" ;;
            back) page="$((page - 1))" ;;
            *) break ;;
        esac
        if [ "$page" -ge "${#pages[@]}" ]; then break; fi
    done
    menu_off
    case "$menu_answer" in
        next) picked_how="install" ;;
        gone) picked_how="nobody" ;;
        *) picked_how="$menu_answer" ;;
    esac
    if [ "$picked_how" != install ]; then return 0; fi
    for i in "${!item_keys[@]}"; do
        section=0
        for s in "${pages[@]}"; do if [ "${keys[$s]}" = "${of[$i]}" ]; then section=1; fi; done
        if [ "$section" = 0 ]; then item_on[$i]=0; fi
    done
    for s in "${pages[@]}"; do
        names=""
        for i in "${!item_keys[@]}"; do
            if [ "${of[$i]}" = "${keys[$s]}" ] && [ "${item_on[$i]}" = 1 ]; then names="$names, ${item_texts[$i]%%[:,]*}"; fi
        done
        if [ -n "$names" ]; then info "${texts[$s]}: ${names#, }"; fi
    done
}

# Shows everything as one list and lets the ticks be changed by number, for a terminal that can't show the menu.
# Sets $picked_how to "install", "quit", or "nobody" when there is no terminal to ask on.
picked_how="install"
pick_items() {
    local i group tick word answer all="a = everything"
    picked_how="install"
    for i in "${!item_keys[@]}"; do
        if risky "${item_keys[$i]}"; then all="a = everything but the risky ones"; fi
    done
    while :; do
        step "What do you want to install?"
        group=""
        for i in "${!item_keys[@]}"; do
            if [ "${item_groups[$i]}" != "$group" ]; then
                group="${item_groups[$i]}"
                printf '\n  \033[1m%s\033[0m\n' "$group"
            fi
            tick=" "
            if [ "${item_on[$i]}" = 1 ]; then tick="x"; fi
            printf '  %3d  [%s] %s\n' "$((i + 1))" "$tick" "${item_texts[$i]}"
        done
        printf '\n'
        info "What is not ticked is left as it is; nothing is removed."
        info "Type numbers to tick or untick (like 2 4), $all, n = nothing, q = quit."
        printf '  Press Enter to install what is ticked: ' >/dev/tty
        if ! IFS= read -r answer </dev/tty; then
            picked_how="nobody"
            return 0
        fi
        answer="$(printf '%s' "$answer" | tr ',;\t\r' '    ' | tr 'A-Z' 'a-z')"
        if [ -z "${answer// /}" ]; then return 0; fi
        set -f # what was typed is never a file name pattern
        for word in $answer; do
            case "$word" in
                q)
                    picked_how="quit"
                    set +f
                    return 0
                    ;;
                a | n)
                    for i in "${!item_keys[@]}"; do
                        if [ "$word" = n ]; then item_on[$i]=0; elif ! risky "${item_keys[$i]}"; then item_on[$i]=1; fi
                    done
                    ;;
                *[!0-9]* | ????*) warn "'$word' is not in the list." ;;
                *)
                    i="$((10#$word - 1))"
                    if [ "$i" -lt 0 ] || [ "$i" -ge "${#item_keys[@]}" ]; then
                        warn "'$word' is not in the list."
                    else
                        switch_item "$i"
                    fi
                    ;;
            esac
        done
        set +f
    done
}

uninstall_all() {
    local i dir file plugin name removed=0
    step "Removing discord-rice"
    if [ -n "$sunbird" ]; then uninstall_phoenix "$sunbird"; fi
    if [ "$phoenix_only" = 1 ]; then return 0; fi
    for i in "${!mod_names[@]}"; do
        dir="${mod_dirs[$i]}"
        for file in "$dir/themes/$THEME_FILE" "$dir/themes/$THEME_FILE.bak" "$dir/discord-rice-updater.json"; do
            if [ -f "$file" ]; then
                rm -f "$file"
                info "removed $file"
            fi
        done
        for plugin in "$src"/betterdiscord/*.plugin.js; do
            name="$(basename "$plugin" .plugin.js)"
            for file in "$dir/plugins/$name.plugin.js" "$dir/plugins/$name.plugin.js.bak" "$dir/plugins/$name.config.json"; do
                if [ -f "$file" ]; then
                    rm -f "$file"
                    info "removed $file"
                fi
            done
        done
    done

    dir="${vencord_dir:-$(find_vencord_in_use)}"
    dir="${dir:-$HOME/Vencord}"
    is_vencord_source "$dir" || return 0
    for plugin in "$src"/vencord-plugins/*/; do
        name="$(basename "$plugin")"
        if [ -d "$dir/src/userplugins/$name" ]; then
            rm -rf "$dir/src/userplugins/$name"
            info "removed $dir/src/userplugins/$name"
            removed=1
        fi
    done
    rm -f "$dir/dist/discord-rice-plugins.txt"
    if [ "$removed" = 1 ] && have node && [ -d "$dir/node_modules" ]; then
        info "Building Vencord without the plugins ..."
        build_vencord "$dir"
        info "Restart Discord to finish."
    fi
    plugin="$(find_orion "$dir/src/userplugins")"
    if [ -n "$plugin" ]; then
        info "Orion ($plugin) is somebody else's plugin and stays. Delete that folder to remove it."
    fi
}

printf '\033[1mdiscord-rice installer\033[0m\n'
find_mods
sunbird="$(sunbird_home)"

if [ "$uninstall" = 1 ]; then
    get_source
    uninstall_all
    exit 0
fi

if [ "$phoenix_only" = 1 ]; then
    if [ -z "$sunbird" ]; then
        warn "Found no Sunbird on this computer, so nothing was installed."
        info "Install it first (https://github.com/sunbird-tools/sunbird#install), start Discord through it once,"
        info "and run this again."
        exit 0
    fi
    mod_names=()
    mod_dirs=()
elif [ "${#mod_names[@]}" -eq 0 ] && [ "$theme_only" = 0 ] && { [ "$want_plugins" = 1 ] || [ -z "$sunbird" ]; }; then
    # Plain Discord with no mod yet: this script can bring Vencord itself, as the build the plugins need. Not
    # where there is Sunbird, unless asked for: Vencord doesn't load in Phoenix
    new_vencord=1
fi

list_items
if [ "$theme_only" = 0 ] && [ "$want_plugins" = 0 ] && [ "$phoenix_only" = 0 ]; then
    if [ "$new_vencord" = 1 ]; then
        printf '\n'
        info "Found no Vencord, Vesktop, BetterDiscord or Sunbird here. This script can set Vencord up for you."
    fi
    picked_how="nobody"
    if has_tty; then pick_by_menu; fi
    if [ "$picked_how" = small ]; then pick_items; fi
    if [ "$picked_how" = install ]; then chosen=1; fi
fi
if [ "$picked_how" != quit ]; then
    for i in "${!item_keys[@]}"; do
        if [ "${item_on[$i]}" = 0 ]; then continue; fi
        if [ "$picked_how" = nobody ]; then
            # nobody to say yes: only copy files into the mods that are there
            if [ "$new_vencord" = 1 ]; then continue; fi
            case "${item_keys[$i]}" in vencord:* | orion | phoenix:shader | phoenix:quests | phoenix:hide | phoenix:updates) continue ;; esac
        fi
        picks="$picks${item_keys[$i]} "
    done
fi
if [ "$picks" = " " ]; then
    printf '\n'
    warn "Nothing was installed."
    if [ "${#mod_names[@]}" -eq 0 ] && [ -z "$sunbird" ]; then
        info "There is no Vencord, Vesktop or BetterDiscord here to put the theme in."
        info "To set up Vencord with the theme and the plugins without being asked anything, run:"
        info "  curl -fsSL https://raw.githubusercontent.com/$REPO/main/install.sh | bash -s -- --plugins --install-tools"
        info "Or install a mod yourself first (https://vencord.dev or https://betterdiscord.app) and run this again."
        info "For Discord Phoenix that mod is Sunbird: https://github.com/sunbird-tools/sunbird#install"
    fi
    exit 0
fi
if picked phoenix:plugin && ! picked phoenix:theme && [ ! -f "$sunbird/themes/$THEME_FILE" ]; then
    info "The Phoenix plugin shows its look through the theme file, so that comes with it."
    picks="${picks}phoenix:theme "
fi

if quest_automation_picked && ! picked phoenix:quests; then picks="${picks}phoenix:quests "; fi

get_source
if [ -n "$sunbird" ]; then install_phoenix "$sunbird"; fi
if [ "$new_vencord" = 1 ]; then
    # Vencord is about to be set up from source; its data folder is where the theme goes. That folder is
    # next to the settings folder of each Discord it is set up for (somewhere else for a Flatpak Discord)
    find_targets
    for line in "${targets[@]}"; do
        IFS='|' read -r _ _ _ base _ <<<"$line"
        add_mod "Vencord" "$base/Vencord" || true
    done
    if [ "${#mod_names[@]}" -eq 0 ]; then add_mod "Vencord" "$(config_dirs | head -n 1)/Vencord"; fi
fi
install_theme
if [ "$new_vencord" = 1 ] || picked orion || picked_any vencord; then install_plugins; fi

step "Done"
if [ -n "$built_dir" ] && [ "$not_loaded" = 1 ]; then
    warn "Vencord with the plugins is built in $built_dir, but Discord does not load it yet: see above."
    info "Once it does:"
elif [ -n "$built_dir" ]; then
    info "Fully restart Discord (quit it completely, then start it again)."
fi
if [ -n "$built_dir" ]; then
    if picked vencord:discordRice; then
        info "The plugins are on by default; the rice bowl button in the channel header opens the settings."
    fi
    if ! picked vencord:riceUpdater.desktop; then
        : # nothing looks for updates
    elif [ "$flatpak_target" = 1 ] && [ "$plain_target" = 0 ]; then
        info "RiceUpdater keeps the theme file up to date from GitHub from now on. A Flatpak Discord can't build"
        info "Vencord, so for the plugins it tells you when GitHub has new ones: run this installer again then."
    else
        info "RiceUpdater keeps the theme file and the plugins up to date from GitHub from now on. A plugin you"
        info "left out stays out."
        if [ "$flatpak_target" = 1 ]; then
            info "The Flatpak Discord can't build Vencord, so in that one it only updates the theme, and tells you"
            info "when GitHub has new plugins: run this installer again then."
        fi
    fi
    if [ "$orion_state" = "added" ] || [ "$orion_state" = "updated" ]; then
        info "Orion: turn on OrionQuests under Settings > Vencord > Plugins. RiceUpdater leaves it alone;"
        info "run this installer again with --orion to update it."
    fi
fi
if [ "$new_vencord" = 1 ] && [ -z "$built_dir" ]; then
    warn "Vencord was not set up, so Discord looks the same as before. See the messages above, then run this again."
elif picked theme:Vencord || picked theme:Vesktop; then
    info "Vencord: turn the theme on under Settings > Vencord > Themes > discord-rice."
    if [ -z "$built_dir" ]; then
        info "Without the plugins the theme file does not update itself. For that, use the online link"
        info "from the README instead of the file, or run this again with --plugins."
    fi
fi
if picked theme:BetterDiscord; then info "BetterDiscord: turn on discord-rice under Settings > Themes."; fi
if picked_any bd; then info "BetterDiscord: turn on the plugins you picked under Settings > Plugins."; fi
if picked bd:DiscordRiceUpdater; then info "DiscordRiceUpdater is the one that keeps the theme and the others up to date."; fi
if [ -n "$sunbird" ]; then phoenix_help; fi

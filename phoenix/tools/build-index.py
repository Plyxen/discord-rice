"""Writes phoenix/sunbird-plugins.json, the list Sunbird reads to keep the plugins up to date.

    python phoenix/tools/build-index.py            after every change to a plugin
    python phoenix/tools/build-index.py --check    only says whether the list is right

Sunbird installs a newer version only when its number is higher and the file has the checksum listed here, so
a list that wasn't rebuilt means nobody gets the update. discord-quests is listed as its newest release has it
on GitHub; without a connection the entry that is there stays.
"""

import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

PHOENIX = Path(__file__).resolve().parent.parent
INDEX = PHOENIX / "sunbird-plugins.json"
RAW = "https://raw.githubusercontent.com/Plyxen/discord-rice/main/phoenix/"
QUESTS = "Plyxen/discord-quests"


def plugin(name):
    # the repo has LF line ends, a checkout on Windows may have CRLF
    source = (PHOENIX / f"{name}.js").read_bytes().replace(b"\r\n", b"\n")
    header = dict(re.findall(r"^// @(\w+) (.+)$", source.decode("utf-8"), re.M))
    version = re.search(r'^const PLUGIN_VERSION = "([^"]+)";', source.decode("utf-8"), re.M)
    if name == "discord-rice" and (not version or version[1] != header["version"]):
        sys.exit("discord-rice.js: @version and PLUGIN_VERSION are not the same")
    return {
        "name": name,
        "version": header["version"],
        "description": header["description"],
        "platform": ["desktop"],
        "format": "js",
        "url": f"{RAW}{name}.js",
        "sha256": hashlib.sha256(source).hexdigest(),
    }


def quests():
    request = urllib.request.Request(f"https://api.github.com/repos/{QUESTS}/releases/latest", headers={"User-Agent": "discord-rice"})
    with urllib.request.urlopen(request, timeout=20) as answer:
        release = json.load(answer)
    asset = next(each for each in release["assets"] if each["name"] == "discord-quests.wasm")
    kind, _, digest = (asset["digest"] or "").partition(":")
    if kind != "sha256" or not re.fullmatch("[0-9a-f]{64}", digest):
        sys.exit("discord-quests: GitHub lists no checksum for it")
    return {
        "name": "discord-quests",
        "version": release["tag_name"].removeprefix("v"),
        "description": "A quest board for Discord Phoenix, opens with /quests",
        "platform": ["desktop"],
        "format": "wasm",
        "url": f"https://github.com/{QUESTS}/releases/download/{release['tag_name']}/discord-quests.wasm",
        "sha256": digest,
    }


def main():
    there = json.loads(INDEX.read_text("utf-8")) if INDEX.exists() else []
    try:
        board = quests()
    except OSError as error:
        board = next((each for each in there if each["name"] == "discord-quests"), None)
        print(f"discord-quests: GitHub could not be asked ({error}), its entry stays")
    new = [plugin("discord-rice"), plugin("hide-channel")] + ([board] if board else [])
    if "--check" in sys.argv:
        if new != there:
            sys.exit("sunbird-plugins.json is not up to date: run phoenix/tools/build-index.py")
        print("sunbird-plugins.json is up to date")
        return
    INDEX.write_text(json.dumps(new, indent=2) + "\n", "utf-8", newline="\n")
    for each in new:
        print(f"{each['name']} {each['version']}")


main()

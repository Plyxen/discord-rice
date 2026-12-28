// @description Right-click a channel to hide it from a server's channel list
// @version 0.1.2
// @author Plyxen
// @platform desktop
// @permissions gateway discord-read

// A plugin for Sunbird (github.com/sunbird-tools/sunbird), a third-party mod for Discord Phoenix. It has nothing
// to do with the discord-rice look and works without it.
//
// Hide: right-click a channel in a server > Hide Channel.
// Show: right-click the server's icon > Hidden Channels, and press Show.
//
// How it works: the plugin tells this Discord, and only this one, that the channel was deleted, so it leaves the
// list. Nothing changes on the server, nobody else sees a difference, and Discord is sent nothing but a request
// to read the channel. Showing it tells Discord the channel was changed, which puts it back. A hidden channel is away altogether:
// no unread mark, and Discord does not treat it as a channel you have until you show it again.
//
// "gateway" is for that and for keeping channels hidden after a restart, "discord-read" for reading the channel
// (its name, topic, place and permissions), which is what puts it back. It reads no messages.
//
// Install: Settings > Sunbird > Plugins > Install from File, and pick this file.

/** @typedef {{ id: string, guild_id?: string, name?: string, type: number, [key: string]: unknown }} Channel */

const CATEGORY = 4;
const THREADS = [10, 11, 12];

/** The hidden channels by id, each as Discord last described it: that copy is what puts it back.
 *  @type {Record<string, Channel>} */
let hidden = phoenix.storage.get("hidden") || {};

const save = () => phoenix.storage.set("hidden", hidden);
const inGuild = (/** @type {string | undefined} */ guild) => Object.values(hidden).filter((channel) => channel.guild_id === guild);
const title = (/** @type {Channel} */ channel) => (channel.type === 2 || channel.type === 13 ? "" : "#") + (channel.name || channel.id);

const { channelDelete, channelUpdate, guildCreate, ready } = phoenix.gateway;
const works = Boolean(channelDelete && channelUpdate);

/** Tells this Discord `event` for `channel`. Sunbird refuses a channel whose topic links somewhere Discord hasn't
 *  shown this plugin since it started, so it goes without the topic then. Discord has it again after a restart. */
function tell(/** @type {any} */ event, /** @type {Channel} */ channel) {
  try {
    phoenix.enqueue(event, channel);
  } catch {
    phoenix.enqueue(event, { ...channel, topic: null });
  }
}
const takeAway = (/** @type {Channel} */ channel) => tell(channelDelete, channel);
// an update and not a create: Discord marks a created channel as new
const putBack = (/** @type {Channel} */ channel) => tell(channelUpdate, channel);

async function hide(/** @type {string} */ id) {
  if (hidden[id]) return;
  let channel;
  try {
    const answer = await phoenix.discord.get(`/channels/${id}`);
    if (!answer.ok) throw new Error(`Discord answered ${answer.status}`);
    channel = /** @type {Channel} */ (answer.json());
  } catch (error) {
    // without a copy there would be nothing to put back
    phoenix.log.warn(`reading the channel failed: ${error}`);
    phoenix.ui.toast("Couldn't hide that channel. Try again in a moment.");
    return;
  }
  if (!channel.guild_id) return phoenix.ui.toast("Only channels in a server can be hidden.");
  if (channel.type === CATEGORY) return phoenix.ui.toast("A category can't be hidden, only the channels in it.");
  if (THREADS.includes(channel.type)) return phoenix.ui.toast("A thread can't be hidden, only a whole channel.");
  hidden[id] = channel;
  save();
  takeAway(channel);
  redraw();
  phoenix.ui.toast(`${title(channel)} is hidden. Right-click the server to show it again.`);
}

async function show(/** @type {string} */ id) {
  let channel = hidden[id];
  if (!channel) return;
  try {
    const answer = await phoenix.discord.get(`/channels/${id}`);
    if (answer.ok) channel = answer.json();
    else if (answer.status === 404 || answer.status === 403) {
      delete hidden[id];
      save();
      redraw();
      phoenix.ui.toast(`${title(channel)} is gone from the server, or you can't see it any more.`);
      return;
    }
  } catch (error) {
    phoenix.log.warn(`reading the channel failed, using the saved copy: ${error}`);
  }
  if (!hidden[id]) return;
  delete hidden[id];
  save();
  putBack(channel);
  redraw();
}

// ---- the list of a server's hidden channels

/** @type {ReturnType<typeof phoenix.ui.showFloatingPanel> | null} */
let panel = null;
/** @type {string | undefined} */
let shown;

function sections() {
  const channels = inGuild(shown).sort((a, b) => title(a).localeCompare(title(b)));
  if (!channels.length) return [{ type: "text", text: "Nothing is hidden in this server." }];
  const rows = channels.map((channel) => ({
    type: "buttons",
    title: title(channel),
    buttons: [{ label: "Show", onPress: () => void show(channel.id) }],
  }));
  if (channels.length > 1) {
    rows.push({
      type: "buttons",
      title: "",
      buttons: [{ label: "Show All", onPress: () => channels.forEach((channel) => void show(channel.id)) }],
    });
  }
  return rows;
}

function redraw() {
  if (panel && !panel.update({ sections: sections() })) panel = null;
}

function openList(/** @type {string | undefined} */ guild) {
  shown = guild;
  if (panel) panel.close();
  panel = phoenix.ui.showFloatingPanel({
    title: "Hidden Channels",
    sections: sections(),
    dismissOnOutsidePress: true,
    onClose: () => { panel = null; },
  });
}

// ---- right-click rows, and keeping channels hidden

if (works && phoenix.ui.addMenuAction) {
  phoenix.ui.addMenuAction({
    target: "channel",
    label: "Hide Channel",
    icon: "EyeSlash",
    place: { side: "after", row: "mute" },
    onPress: (menu) => void hide(menu.channelId || menu.id),
  });
  phoenix.ui.addMenuAction({
    target: "guild",
    label: "Hidden Channels",
    icon: "EyeSlash",
    place: { side: "after", row: "mute" },
    visible: (menu) => inGuild(menu.guildId || menu.id).length > 0,
    onPress: (menu) => openList(menu.guildId || menu.id),
  });

  // Discord lists every channel anew when it connects and when a server comes back
  if (ready) phoenix.on(ready, () => Object.values(hidden).forEach(takeAway));
  if (guildCreate) phoenix.on(guildCreate, (guild) => inGuild(guild.id).forEach(takeAway));
  // a change to a hidden channel would bring it back: keep it for when it is shown
  if (channelUpdate) {
    phoenix.hook(channelUpdate, {
      before: (/** @type {Channel} */ channel) => {
        if (!hidden[channel.id]) return;
        hidden[channel.id] = channel;
        save();
        return false;
      },
    });
  }
  Object.values(hidden).forEach(takeAway);
} else {
  phoenix.ui.toast("Hide Channel doesn't work on this version of Discord or Sunbird.");
}

phoenix.onUnload(() => {
  if (panel) panel.close();
  // turned off or removed: nothing stays hidden without the plugin. Turned on again, it hides them again
  if (works) Object.values(hidden).forEach(putBack);
});

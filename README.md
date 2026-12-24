<div align="center">

<img src="docs/icon.png" width="96" alt="SofaShuffle icon">

# SofaShuffle

**Free furniture arrangement generator: type in your room, get layouts that really fit**

Give it the room size, doors, windows and furniture. It tries hundreds of arrangements and shows you the best six.

**[Open SofaShuffle](https://priyanshugetrekt.github.io/furniture-arrangement-generator-room-layout/)** · [How to use it](#quick-start) · [FAQ](#faq) · [Report a bug](https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout/issues/new?template=bug_report.yml)

[![Tests](https://img.shields.io/github/actions/workflow/status/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout/test.yml?branch=main&style=flat-square&label=tests)](https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout/actions/workflows/test.yml)
[![Stars](https://img.shields.io/github/stars/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout?style=flat-square&color=1f6f54)](https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout/stargazers)
[![License: MIT](https://img.shields.io/github/license/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout?style=flat-square&color=1f6f54)](LICENSE)
![Runs in the browser](https://img.shields.io/badge/runs%20in-the%20browser-1f6f54?style=flat-square)
![No install](https://img.shields.io/badge/-no%20install-1f6f54?style=flat-square)
![Nothing uploaded](https://img.shields.io/badge/-nothing%20uploaded-1f6f54?style=flat-square)

<a href="https://priyanshugetrekt.github.io/furniture-arrangement-generator-room-layout/"><img src="docs/banner.png" width="100%" alt="SofaShuffle: Free furniture arrangement generator: type in your room, get layouts that really fit"></a>

</div>

## Why

You moved, bought a bigger sofa, or are simply bored of the room. Most room planners give you an empty floor and make you drag everything around yourself. SofaShuffle does the thinking: it looks for arrangements where nothing overlaps, doors can open, you can walk to every piece, the bed has its head to a wall and the sofa faces the TV.

## What you get

- **Real layout ideas, not an empty floor** - up to six different arrangements per search, each with a score and the reasons for it.
- **It respects how rooms work** - door swings, windows, walking paths, bedside access, TV distance, daylight on the desk.
- **Keep what you like** - pin a piece with *Keep here* and shuffle only the rest.
- **Your real sizes** - centimetres or inches, 20 kinds of furniture plus your own pieces and fixed things such as a radiator or pillar.
- **L-shaped rooms** - cut out a missing corner.
- **Move things by hand** - drag, turn, undo; the score and warnings update while you drag.
- **Take it with you** - save a picture, print a plan with distances from the walls, or copy a link that holds the whole room.

## Open it

| Where | How |
|---|---|
| Phone, tablet, laptop or PC | **[Open SofaShuffle](https://priyanshugetrekt.github.io/furniture-arrangement-generator-room-layout/)**. There is nothing to install and no account |
| Your own copy | Download this repo and see [Run it yourself](#run-it-yourself) |

## Screenshots

| | |
|---|---|
| <img src="docs/main.png" alt="Living room: the plan, the score and the reasons" width="420"> | <img src="docs/studio.png" alt="Studio flat in dark mode" width="420"> |
| Living room: the plan, the score and the reasons | Studio flat in dark mode |
| <img src="docs/phone.png" alt="On a phone" width="240"> |  |
| On a phone |  |

## Quick start

1. Pick the room closest to yours, or type width and length.
2. Drag the door and windows to where they really are. Tap one to change its width.
3. Add your furniture and correct the sizes.
4. Press **Find layouts** and tap the ideas.
5. Something must stay where it is? Tap it, press **Keep here**, and search again.

Keys: `R` turn · `L` keep here · arrow keys move by 5 cm · `Delete` remove · `Ctrl+Z` undo

## How it works

The engine ([engine.js](engine.js), no dependencies) starts from random arrangements and improves them step by step (simulated annealing) in background workers. Hard rules are overlaps, walls, door swings and a walkable path of about 50 cm from the door to every piece. Soft rules are common room-planning rules of thumb. The score is only a guide for comparing ideas.

## FAQ

**Is it really free?**
Yes. No account, no paid version, no ads.

**Is this AI?**
No. It is an ordinary search program that runs in your browser. The same room can give different ideas each time, because it starts from random arrangements.

**Can it do a whole flat?**
One room at a time. Rooms from 1.2 to 20 metres work.

**Is there a 3D view?**
No, it draws a plan from above.

## Troubleshooting

| Problem | What to do |
|---|---|
| "Does not fit" | There may be too much furniture for the room. Remove a piece, check the sizes, or set the door to *outwards / slides*. |
| A door in the inner wall of an L-shaped room | Not possible yet. Doors and windows can only sit on the outer walls. |

## What has been tested

Ten test rooms (bedrooms, living rooms, studio, office, nursery, L-shape, two doors, pillar) are checked by a separate geometry test: no overlaps, nothing outside the room, doors free, pinned pieces unmoved. The page was tried in Chrome at computer and phone size. Safari and Firefox have not been tested yet.

## Privacy

Your room stays in your browser (local storage, and in the link if you copy one). Nothing is uploaded and there is no tracking.

## Run it yourself

It is plain HTML and JavaScript with no build step.

```bash
git clone https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout.git
cd furniture-arrangement-generator-room-layout
npx serve .
```

Then open the address it prints. You can also open `index.html` directly.

Tests:

```bash
node test/engine.test.js
```

## More free tools by PriyanshuGeTRekT

| Tool | What it does |
|---|---|
| [LateMirror](https://github.com/PriyanshuGeTRekT/delayed-mirror-video-delay-app) | Free video delay app |
| [NegaPeek](https://github.com/PriyanshuGeTRekT/view-old-film-negatives-with-phone) | View old film negatives with your phone |
| [SoundFlip](https://github.com/PriyanshuGeTRekT/SoundFlip) | Switch audio output (headset ↔ speakers) with one hotkey (Windows) |
| [PingPulse](https://github.com/PriyanshuGeTRekT/PingPulse) | Live ping, jitter & packet-loss monitor: is it your Wi-Fi or your ISP? (Windows) |
| [ShortsCut](https://github.com/PriyanshuGeTRekT/ShortsCut) | Turn horizontal videos into 9:16 Shorts, TikToks & Reels (Windows) |
| [MonitorPin](https://github.com/PriyanshuGeTRekT/open-app-on-specific-monitor-windows) | Make any app always open on the monitor you choose (Windows) |
| [DingDetective](https://github.com/PriyanshuGeTRekT/find-usb-device-disconnect-sound-windows) | Find the device behind the random USB disconnect sound (Windows) |
| [SleepWhenDone](https://github.com/PriyanshuGeTRekT/shutdown-pc-when-download-finishes) | Shut down or sleep when a download or program finishes (Windows) |
| [MicLock](https://github.com/PriyanshuGeTRekT/lock-microphone-volume-windows) | Lock your microphone volume so apps can't change it (Windows) |
| [EarGuard](https://github.com/PriyanshuGeTRekT/windows-max-volume-limiter-headphones) | Set a max volume limit per headphone or speaker (Windows) |
| [CursorCage](https://github.com/PriyanshuGeTRekT/lock-mouse-to-monitor-while-gaming) | Lock your mouse to one monitor while gaming (Windows) |
| [SleepSleuth](https://github.com/PriyanshuGeTRekT/why-wont-my-pc-sleep-windows) | Find out why your PC won't sleep and what woke it (Windows) |
| [WinClicker](https://github.com/PriyanshuGeTRekT/WinClicker) | Auto clicker, key presser and macro recorder that works in the background (Windows) |
| [Brightness Tray](https://github.com/PriyanshuGeTRekT/Universal-Monitor-Brightness-control) | Brightness slider for every monitor (Windows) |
| [Solstice](https://github.com/PriyanshuGeTRekT/solstice-pc-game-streaming-sunshine-moonlight) | One-click PC game streaming to a ROG Ally / handheld (Windows) |
| [Claude Profile Switcher](https://github.com/PriyanshuGeTRekT/Claude-Code-Desktop-Switcher) | Several Claude desktop accounts at once (unofficial) (Win · Mac · Linux) |
| [AgentDeck](https://github.com/PriyanshuGeTRekT/AI-harness-Character-creator) | One GUI to configure your AI coding agents (Win · Mac · Linux) |
| [Clash Rekt Bot](https://github.com/PriyanshuGeTRekT/Clashofclans-REKTBOT) | Free Clash of Clans farming bot (Win · Mac · Linux) |
| [Warden](https://github.com/PriyanshuGeTRekT/warden-mac-safety-check-scam-shield) | Safety check + tech-support scam shield (macOS) |
| [Hearth](https://github.com/PriyanshuGeTRekT/hearth-simple-mac-for-seniors) | Simple big-button Mac for seniors (macOS) |
| [Mulligan](https://github.com/PriyanshuGeTRekT/mulligan-undo-deleted-files-mac) | Undo deleted files on Mac (macOS) |
| [MacMate](https://github.com/PriyanshuGeTRekT/macmate-macos-all-in-one-tool) | All-in-one menu bar app (macOS) |
| [LaneFuse](https://github.com/PriyanshuGeTRekT/use-wifi-and-ethernet-at-the-same-time) | Use Wi-Fi, Ethernet and phone data at the same time (Windows, macOS, Linux) |

Videos on the [GET REKT YouTube channel](https://www.youtube.com/channel/UCMAALSgiUMjkYTxhzrQhMsg).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 PriyanshuGeTRekT

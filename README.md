# Erin Weinberg

A local editor for diagrams, relationships, and investigations. It runs in the browser. Projects, notes, and images stay on your machine and are never uploaded.

**No account. No server. Your data stays in the browser.**

[![Open Erin Weinberg](https://img.shields.io/badge/Open-Erin%20Weinberg-171717?style=for-the-badge)](https://hellstation.github.io/erin-weinberg/)
[![CI](https://img.shields.io/github/actions/workflow/status/hellstation/erin-weinberg/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/hellstation/erin-weinberg/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/License-MIT-3d3d3d?style=for-the-badge)](LICENSE)

## What it is for

Erin Weinberg is for analysts and anyone else who needs to turn a pile of messages, transactions, names, and screenshots into a diagram you can actually read.

It is a single-page app: HTML, CSS, and JavaScript, with no framework and no build step. Open `index.html`, or use the hosted page above.

## Features


**Canvas**

- Infinite canvas with a fine grid, zoom from 25% to 250%, and pan by mouse or trackpad.
- Four edge styles: smooth Bézier curves, straight lines, orthogonal branches that share a trunk, and dashed lines. Edges can be one-way, two-way, or any color.
- Labels on edges, from a double-click or the edge settings.
- Auto-layout that arranges a scattered graph left to right, animated at 60 fps.
- Smart guides while dragging, and size snap so nearby text and images line up.

**Working on a case**

- Images from paste (`Ctrl+V`), drag and drop, or the menu, with a fullscreen viewer.
- Highlight, underline, frames, and automatic link detection in text nodes.
- Project notes, a task checklist, a work timer, and three camera bookmarks (`1`, `2`, `3`).
- A playback of how the graph was built, and a presentation mode that hides the editor chrome.

**Sharing one file**

- Export an interactive HTML report. The recipient can zoom through it, or choose **Edit in Erin Weinberg** and keep working.
- Drop an `.html` or `.json` project anywhere on the window to open it, images and notes included.
- Export PNG (including a copy to the clipboard), JPG, and JSON.

## Shortcuts

| Action | Key |
| --- | --- |
| Select | `V` |
| Text node | `T` |
| Connect | `C` |
| Jump to bookmark 1–3 | `1` `2` `3` |
| Save the current view as a bookmark | `Ctrl+1` / `2` / `3` |
| Find a node | `Ctrl+F`, then `Enter` / `Shift+Enter` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Shift+Z` (`Ctrl+Y`) |
| Copy / paste nodes or images | `Ctrl+C` / `Ctrl+V` |
| Delete the selection | `Delete` / `Backspace` |
| Box-select and move a group | Hold the right mouse button |
| Ignore snapping while dragging | Hold `Alt` |

## How it is built

- Storage is IndexedDB plus localStorage. Image bytes are deduplicated in memory.
- `model.js` normalizes a scene before it is drawn, and checks imports before they reach the canvas. Run the checks with `node --test test/model.test.js`.
- Rendering is DOM plus SVG. Off-screen nodes are culled, and updates are synced with `requestAnimationFrame`.
- Image export draws the graph to a canvas at 2× resolution. The HTML export is a single self-contained file.


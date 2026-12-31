# Office Privacy Inspector

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-office-privacy-inspector/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-office-privacy-inspector/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-office-privacy-inspector/)

[日本語版 README](README.ja.md)

A privacy-focused, single-HTML app for inspecting metadata, comments, hidden information, external references, and other review items in DOCX / XLSX / PPTX files before sharing them.

Office Privacy Inspector shows what it found, lets you select only supported cleanup targets, creates a separate cleaned copy, and reinspects that copy before you save it. The original Office file is never overwritten.

## 🚀 Live demo

### [Open Office Privacy Inspector on GitHub Pages](https://ttomohisa.github.io/htmlapps-office-privacy-inspector/)

GitHub Pages serves the initial HTML. File reading, OOXML inspection, cleanup, and reinspection run in the browser. Runtime network connections are blocked by the generated app's Content Security Policy.

[![Office Privacy Inspector screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-office-privacy-inspector/)

The header uses EN to switch to English and JA to switch to Japanese. It shows the app version as `vMAJOR.MINOR.PATCH`; the privacy badge reads “Fully local processing” / “完全ローカル処理”.

Help and confirmation dialogs pause background scrolling. On short screens, scroll inside the dialog body to reach the final notes or confirmation buttons while the header stays visible. Close, Esc, or a backdrop click dismisses the dialog; Cancel does not apply the pending action.

## Features

- **Inspect common Office metadata** — Review Creator, Last Modified By, Company, Manager, editing time, Custom Properties, and other Core / Extended Properties.
- **Check Word-specific information** — Find comments, tracked changes, hidden text, editing-session identifiers (RSID), external relationships, embedded objects, and Custom XML.
- **Check Excel-specific information** — Find legacy cell notes, threaded comments (including replies, author details and cell references), Hidden / Very Hidden sheets, hidden rows and columns, external references, defined names, connections, Pivot / Slicer caches, embedded objects, and macro-related package data.
- **Check PowerPoint-specific information** — Find comments, speaker notes including non-text images/shapes, hidden slides, off-slide objects even inside nested groups, external relationships, embedded objects, Custom XML, and macro-related package data.
- **See actual findings near the summary** — The result summary includes representative values and previews instead of showing counts alone.
- **Clean only supported items** — Remove selected metadata, selected Custom Properties, DOCX RSID/comments, and PPTX comments/speaker notes into a new copy.
- **Reinspect automatically** — After cleanup, compare Before / After finding counts and review anything that remains.
- **Keep risky packages inspection-only** — Digital signatures, macro-enabled packages, macro / ActiveX-related parts, duplicate Relationship IDs, and partial inspection failures disable cleanup instead of being treated as safe to rewrite.
- **Use it on desktop or mobile** — Japanese / English UI, responsive result layout, sticky cleanup controls, and mobile bottom actions are included.
- **Single-HTML distribution** — No third-party runtime library is bundled and no runtime CDN is required.

## Quick start

### Use the web demo

Open the [GitHub Pages demo](https://ttomohisa.github.io/htmlapps-office-privacy-inspector/). No installation or account is required.

### Use the standalone HTML

1. Download the root-level [`office-privacy-inspector.html`](office-privacy-inspector.html), or use `dist/index.html` from a build artifact.
2. Open the file in a current Chrome or Edge browser.
3. Choose a DOCX / XLSX / PPTX file or drag it onto the page.

The self-extracting `dist/index.self-extract.html` is also generated for distribution when a smaller wrapper file is useful.

## Usage

1. Add a DOCX / XLSX / PPTX file. DOCM / XLSM / PPTM can be inspected but are kept inspection-only.
2. Review the summary and the **Information to review before sharing** section. The summary shows representative values from the file.
3. Review Word / Excel / PowerPoint-specific findings and any package cautions.
4. Select cleanup targets. Common safer metadata and DOCX RSID start selected; Custom Properties, comments, and speaker notes start unselected.
5. Choose **Create cleaned copy**. Comment or remove-all-notes operations ask for confirmation when appropriate.
6. Wait for automatic reinspection. When it finishes, the page moves to the **Cleanup and reinspection complete** result.
7. Compare Before / After counts, review remaining findings, edit the output filename if needed, and save the cleaned Office file.

### Cleanup defaults

| Item | Default | DOCX | XLSX | PPTX |
| --- | --- | ---: | ---: | ---: |
| Creator / Last Modified By / Last Printed | On | ✓ | ✓ | ✓ |
| Company / Manager / Total Editing Time | On | ✓ | ✓ | ✓ |
| Selected Custom Properties | Off | ✓ | ✓ | ✓ |
| Editing session information (RSID) | On when found | ✓ | — | — |
| All comments | Off | ✓ | — | ✓ |
| Speaker notes | Off | — | — | ✓ |

The app always creates a separate `-cleaned` copy. It does not overwrite the original file.

## Supported files

Fully supported:

- `.docx`
- `.xlsx`
- `.pptx`

Inspection-only:

- `.docm` / `.xlsm` / `.pptm`
- Signed DOCX / XLSX / PPTX packages
- Normal OOXML packages containing macro / ActiveX-related parts
- Packages with duplicate Relationship IDs
- Packages with partial inspection failures

Not supported:

- `.doc` / `.xls` / `.ppt`
- Encrypted or password-protected Office files

## What it checks

| Finding | DOCX | XLSX | PPTX | Cleanup |
| --- | ---: | ---: | ---: | ---: |
| Creator / Last Modified By / Last Printed | ✓ | ✓ | ✓ | ✓ |
| Company / Manager / Total Editing Time | ✓ | ✓ | ✓ | ✓ |
| Custom Properties | ✓ | ✓ | ✓ | Selected only |
| Comments / cell notes | ✓ | ✓ (legacy and threaded) | ✓ | DOCX / PPTX only |
| Tracked changes | ✓ | — | — | — |
| Hidden text | ✓ | — | — | — |
| Editing session information (RSID) | ✓ | — | — | ✓ |
| Hidden / Very Hidden sheets | — | ✓ | — | — |
| Hidden rows / columns | — | ✓ | — | — |
| External relationships | ✓ | ✓ | ✓ | — |
| External formulas / defined names / connections | — | ✓ | — | — |
| Pivot / Slicer caches | — | ✓ | — | — |
| Speaker notes | — | — | ✓ | ✓ |
| Hidden slides | — | — | ✓ | — |
| Off-slide objects | — | — | ✓ | — |
| Embedded objects | ✓ | ✓ | ✓ | — |
| Custom XML | ✓ | — | ✓ | — |
| Digital signature package data | ✓ | ✓ | ✓ | Inspection only |
| Macro / ActiveX-related package data | ✓ | ✓ | ✓ | Inspection only |
| Duplicate Relationship IDs | ✓ | ✓ | ✓ | Inspection only |
| Partial optional-part inspection failures | ✓ | ✓ | ✓ | Inspection only |

### Word hidden text and paragraph marks

Word can hide a paragraph mark while leaving the text visible. The inspector lists text beside a hidden paragraph mark separately so you can check it in Word. It skips text explicitly set to visible. The JSON summary includes these candidates in the `hiddenText` count.

### Excel notes and threaded comments

The inspector detects worksheet-linked legacy cell notes and threaded comments. Findings include the sheet/cell, text, and available author details; threaded replies and timestamps are also shown. Person records linked to the workbook are used to resolve modern comment authors. This is **inspection-only**: Excel comment and person parts are not removed. Broken/missing referenced comment or person XML makes the inspection partial and blocks cleanup. The downloaded summary JSON contains counts only, never the text, authors, or original file name. Unlinked/orphaned comment parts are not presented as worksheet comments.

## Cleanup behavior

Cleanup is enabled only when the package passes the app's reliability checks. Supported cleanup targets are:

- Creator
- Last Modified By
- Last Printed
- Company
- Manager
- Total Editing Time
- Individually selected Custom Properties
- DOCX editing-session identifiers (RSID)
- All DOCX comments, including references and related comment metadata
- All PPTX comments and comment-author metadata
- PPTX speaker notes for selected slides or all note slides; media used only by removed notes is removed, while media still referenced elsewhere is retained

Only XML parts that need to change are rebuilt. Unchanged ZIP entries, including media and embedded binary files, are carried over without decoding their contents for inspection. After rebuilding, the generated package is parsed again before the completion result is shown.

The before and after counts use the same categories as **Review**. Excel cell notes and threaded comments, including replies, remain in the copy and appear separately in the remaining findings. If reinspection fails, the app warns you and leaves the after count unknown. Check the copy in Office before sharing it.

When you edit a download name, the app prefixes Windows device names such as `CON` with an underscore. For example, `CON` becomes `_CON.docx` for a Word copy or `_CON.json` for a summary.

## Publish with GitHub Pages

The repository includes a workflow that builds the standalone HTML and deploys `dist/` to GitHub Pages.

1. Push the repository to GitHub as `ttomohisa/htmlapps-office-privacy-inspector`.
2. Open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Push to `main`, or manually run **Deploy standalone app to GitHub Pages** from the Actions tab.
4. After deployment, the app is available at `https://ttomohisa.github.io/htmlapps-office-privacy-inspector/`.

The workflow runs the template repository checks before deployment and publishes both the readable standalone HTML and the self-extracting build artifacts.



## Counts-only inspection summary

After inspection, choose **Save inspection summary (.json)**. The editable default filename is `inspection-summary.json`, independent of the Office filename. The locally generated JSON contains schema/app versions, the detected format, supported-check completeness, category counts, and cleanup restrictions. After successful cleanup reinspection it also contains before/after counts.

Source filenames, authors, property names/values, comment or note text, paths, URLs, and raw errors are excluded. No report is stored by the app or sent to a server. If inspection is partial, category counts are `null`; `null` also means a category is not inspected or not applicable, never zero. A failed reinspection has no after counts. Counts describe detected findings, not all document content. Zero findings do not guarantee safety or anonymity. Review the report filename and counts before sharing.

Completeness covers the implemented checks rather than a full OOXML structural audit. Missing referenced worksheet/slide targets are not exhaustively validated. A missing required Word document part is reported as partial and blocks cleanup.

Packages with duplicate normalized ZIP entry names (including slash/backslash collisions) are rejected before inspection or cleanup; the app never selects one duplicate entry.

## Development and build layout

```text
.
├─ src/index.template.html       # Application source template
├─ assets/
│  ├─ favicon.svg                # Canonical app / favicon icon
│  ├─ screenshot.png             # Japanese screenshot
│  └─ screenshot-en.png          # English screenshot
├─ tests/fixtures/               # Synthetic OOXML regression fixtures
├─ app.config.json               # App metadata and version
├─ dependencies.json             # Runtime dependency declaration (empty in v1.0.0)
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
└─ dist/
   ├─ index.html
   └─ index.self-extract.html
```

### Build

On Windows 10 / 11:

```bat
build-standalone.bat
```

The build embeds the canonical SVG icon, validates the standalone HTML, blocks unresolved placeholders, generates the self-extracting build, and produces build / dependency manifests.

The default build also refreshes the public root-level `office-privacy-inspector.html` with the exact bytes from `dist/index.html`. An explicit `-OutputPath` creates an independent export and leaves the root release unchanged.

Do not edit either generated HTML directly. Edit `src/index.template.html` and rebuild. `scripts/check-repository.ps1` requires Node.js 24+ and checks the committed root release against the source and app configuration before rebuilding; the full test suite also runs against source, dist, and the root release.

## Privacy and runtime network protection

The generated standalone HTML uses a Content Security Policy with `connect-src 'none'`. The app does not load a CDN, remote font, analytics SDK, or telemetry client at runtime.

Office ZIP inspection uses browser APIs such as `FileReader`, `DecompressionStream`, `DOMParser`, `CompressionStream`, `Blob`, and object URLs. For large packages, media and embedded binaries are not decoded merely to detect their presence.

A GitHub Pages visit still requires the initial page request. To use the app without a network connection, open the generated `dist/index.html` locally.

## Limitations

- A clean inspection result does **not** guarantee that the file contains no confidential information. Review visible document text, images, shapes, charts, white text, and image-contained text separately.
- Tracked changes, hidden text, hidden sheets / rows / columns, external references, embedded objects, and Custom XML are detected but not automatically removed.
- Legacy Excel cell notes and threaded comments are inspected but are not cleaned.
- VBA / macro content and digital signatures are never rewritten; affected packages are inspection-only.
- Complex Word style / theme interactions can contain hidden behavior that the current hidden-text inspection does not fully model.
- Encrypted / password-protected OOXML files and legacy DOC / XLS / PPT formats are not supported.
- ZIP parts read for inspection (such as XML) have bounded expansion and CRC-32 checks. Other images or videos are not decompressed simply to verify integrity; this is not a complete ZIP-integrity checker.
- Large Office packages can exceed browser memory limits depending on the device.
- The current XML inspection remains on the main thread. Long scans use cooperative yielding and stale reads are cancelled when a new file is selected or the inspection is reset.

## Dependencies

Office Privacy Inspector bundles **no third-party runtime library code**. OOXML ZIP and XML handling use browser-native Web Platform APIs.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details.

## Releases

When a PR is merged into `main`, the `Create version tag and GitHub Release` workflow verifies the standalone build and regression tests, then creates a tag from the version in `app.config.json` (for example, `v1.2.0`). It publishes a GitHub Release with standalone and self-extract HTML assets.

The workflow does not move an existing tag or create a duplicate release for an existing version. Bump `app.config.json` to the next semantic version before merging a subsequent release. GitHub Pages deployment runs independently.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard.

## v1.2.1

Office file selection now uses the visible picker for keyboard input. Tab skips invisible controls. Enter or Space opens the picker once.

## v1.2.2

The app name stays available as the main heading while you work. A named region makes it easier to navigate to result actions with assistive technology.

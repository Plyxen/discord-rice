# Third-party notices

discord-rice is licensed under the GPL-3.0-or-later (see `LICENSE`). It builds on, or ships parts of, the projects below.

## Lucide

The folder icons in `vencord-plugins/folderPictures/icons.ts` come from Lucide v0.460.0. https://lucide.dev

```
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

Of the icons used here, `code`, `moon`, `music` and `terminal` are derived from Feather:

```
The MIT License (MIT)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Iosevka (the font files in `phoenix/fonts`)

`Iosevka-Regular.ttf` and `Iosevka-SemiBold.ttf` are Iosevka 22.1.2, Copyright 2015-2023, Renzhi Li (aka. Belleve Invis, belleve@typeof.net), under the SIL Open Font License, Version 1.1. The licence text is at https://scripts.sil.org/OFL, and each file carries its copyright and licence lines inside it. The files are the Latin subset that the `@fontsource/iosevka` package (5.3.0) publishes as WOFF, unpacked to TTF with no other change, because Sunbird reads TTF.

## The icon font (`phoenix/fonts/discord-rice-icons-2.ttf`)

Built by `phoenix/tools/build-icons.py` from the drawings in `discord-rice.theme.css`: the distro logos from Simple Icons (CC0; https://simpleicons.org), each a trademark of its distribution, and the theme's own folder drawing. The font is not affiliated with or endorsed by any of the distributions.

`phoenix/fonts/discord-rice-tiles-2.ttf`, built by the same script, holds two rounded squares of the project's own and nothing from anyone else.

## Not shipped, only credited

- **Iosevka** by Belleve Invis (SIL Open Font License 1.1) is loaded from jsDelivr by the theme for the old Discord, not included in it. The Phoenix theme does ship it: see below.
- The **Arch Linux logo** comes from Simple Icons (CC0). The logo is a trademark of Arch Linux.

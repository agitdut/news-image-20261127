# news-image-20261127

[![make.fun · news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/agitdut/news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/agitdut/news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)

A one-page newspaper that sums up the world's news of **Friday 27 November 2026** in a single 1024x1024 image: the drone strike in Kuwait that killed two Italian technicians, the Gaza response, the Thanksgiving storm that delayed the 100th Macy's parade, and the day's other top stories from every continent.

## How it works

`main.ts` (Node 22, standard library only, no network) draws the whole front page into a framebuffer — a hand-built 5x7 bitmap font, a quadcopter sketch for the lead story, a six-story grid and twenty briefs — then encodes it as a palette PNG with a hand-written DEFLATE encoder (LZ77 + fixed Huffman). The program is fully deterministic: two runs write byte-identical files.

## Run

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The image is written to `out/entry.png` (1024x1024, under 1 MiB).

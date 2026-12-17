# Performance

How fast Rex NSH moves terminal output from a program to the screen, how that is measured, and what changed to
make it faster. Every number here comes from benchmarks in the repo; the commands to rerun them are at the end.

## The path output takes

```text
program -> PTY (ConPTY) -> pane reader -> pane emulator thread ----------------------> client socket
                                           | Output frame sent first                   |
                                           | libghostty feed (server copy)             | read_frame
                                           | OSC side-channel scan                     | client libghostty feed
                                                                                       | Renderer::frame (dirty rows -> RowPaint)
                                                                                       | draw::draw (RowPaint -> canvas ops)
```

What each stage is measured with:

| Stage | Benchmark |
| --- | --- |
| libghostty feed, snapshots, wire framing, OSC scan | `crates/nex-core/benches/emu.rs` |
| The server's pane pipeline without a PTY (emulator thread, frames, subscribers decoding them) | `crates/nex-core/src/server/bench.rs` (`#[ignore]`d test) |
| End to end through a real server, ConPTY and TCP | `crates/nex-core/benches/server.rs` |
| `Renderer::frame` and `draw::draw` for a 200x60 terminal | `ext/nex-native/src/paint.rs`, `mod bench` (`#[ignore]`d test) |

## Method

- **Workload.** A deterministic generator (`benches/common/mod.rs`) writes about 50 MB of mixed output: `ls --color`
  lines, 256-colour and truecolor SGR (foreground and background, bold, italic, underline), CJK, and plain log
  lines. Every line ends in CRLF, so the terminal scrolls throughout. The native bench builds a 200x60 screen of
  similar content, plus box drawing and block elements.
- **Timing.** No bench crate: the benches use `std::time::Instant` and report the best (and median) of several
  runs. Throughput is MB/s (10^6 bytes) of program output.
- **Before and after in one run.** The native bench keeps the old renderer (`paint::reference`) and the old drawing
  code (`draw_reference.rs`) as test-only modules and times both alternately in the same process, so both see the
  same machine state. Server-side "before" numbers come from the same benches built against the previous
  `proto.rs` / `server.rs`.
- **Noise.** The i7-13700KF has performance and efficiency cores; a thread placed on an E-core runs at about half
  speed, which made early runs swing by 2x. All numbers below were taken pinned to one logical CPU per P-core
  (`start /affinity 5555`).
- **Identical behaviour.** The optimized renderer is checked against the reference renderer on every style,
  wide and combining characters, hyperlinks, background-only cells, selection, search highlights and minimum
  contrast, for full and incremental frames (`paint::reference::optimized_frames_equal_the_reference`). The
  optimized drawing is replayed against the reference drawing and must paint the same shapes and text with the
  same fill, font and alignment (`draw::tests::draws_what_the_reference_draws`). The new frame encoder is checked
  byte for byte against the generic one (`proto::tests::output_frames_match_the_generic_encoder`), and the wire
  format is checked to be unchanged (`proto::tests::byte_fields_keep_the_wire_format`).

Machine: Intel Core i7-13700KF, Windows 11 (build 28000), Rust 1.100.1 stable, release profile.

## Results

### Rendering (client): `Renderer::frame` and `draw::draw`, 200x60

| Per frame | Before | After | Budget |
| --- | ---: | ---: | ---: |
| Full frame (first paint, theme change, resize) | 690 µs | 304 µs | < 3 ms |
| Full frame with search highlights | 699 µs | 313 µs | |
| Nothing changed | 0.4 µs | 0.4 µs | |
| One row changed (incl. feeding the keystroke) | 6.8 µs | 4.2 µs | < 0.5 ms |
| Full scroll: one new line, all 60 rows rebuilt (incl. feed) | 666 µs | 303 µs | < 0.5 ms |
| `draw::draw` for all 60 rows | 224 µs | 152 µs | |
| Canvas ops per row (average / maximum) | 80 / 207 | 57 / 137 | |

### Frames on screen (macOS)

On macOS a canvas whose content changes is drawn again on the main thread by CoreGraphics, glyph by glyph; one that
only moves is not. Profiles of a scrolling terminal showed 58-80% of the main thread there, against under 1 ms per
frame for JavaScript and the engine together. So what matters is how many canvases change:

- **Scrolling.** `rows.rs` matches each new frame's rows with those on screen: a row keeps its canvas and moves with
  it. Scrolling by one line draws one row, not all of them.
- **Resizing panes.** A pane asks its program for a new size once the size has rested for 60 ms, and the panes the
  pointer passes while an edge is dragged are not hovered (that made their header buttons at every step).
- **The panes' edges** under glass had blurred inset shadows, which the window server blurs again at every size; the
  commit then waits for it, and a third of the frames of a drag were late. The glow is two gradients now
  (`paneGlassGlow`), within 3 of 255 levels of the shadows where compared.
- **The Command Palette** is a `List`; its rows, and the parts of the server's model that did not change
  (`src/nex/share.ts`), stay the same objects, so an update makes only the views of what changed again.

The FPS monitor's median with one step per display frame (`requestAnimationFrame`) for 8 seconds, a 1400x900 window on
a 120 Hz 8-core Mac, the two builds run alternately, two runs each. The machine was busy with other work (load average
30-97), which shows in the spread:

| | Before | After |
| --- | ---: | ---: |
| Scrolling a terminal by 2 lines | 12 fps | 62-109 fps |
| Moving a vertical edge between 3 panes | 21-22 fps | 87-116 fps |
| Moving a horizontal edge between them | 36-39 fps | 103 fps |
| Moving the Command Palette's selection | 110-118 fps | 97-112 fps |

At a load average of 7-8, leaving out the blurred shadows alone took the vertical edge from 107-113 to 120 fps, and late
frames from 21-32% to none. The palette's gain is in its spikes: the heaviest commit went from 410 items in 15 ms to 98
in 2.6 ms.

### Server

| | Before | After |
| --- | ---: | ---: |
| Pane pipeline, no PTY, 200x60, no subscriber | 189 MB/s | 271 MB/s |
| Pane pipeline, 64 KiB reads, 1 subscriber decoding | 196 MB/s | 260 MB/s |
| Pane pipeline, 4 KiB reads, 1 subscriber | 211 MB/s | 262 MB/s |
| Pane pipeline, 64 KiB reads, 3 subscribers | 210 MB/s | 266 MB/s |
| Output frame encode (64 KiB messages) | 1,448 MB/s | 3,672 MB/s |
| Output frame decode | 1,446 MB/s | 13,007 MB/s |
| Snapshot frame encode (3.2 MB snapshot) | 3.12 ms | 0.95 ms |
| OSC side-channel scan | 1,251 MB/s | 2,906 MB/s |
| End to end through ConPTY, 80x24 | 17-21 MB/s | 17-21 MB/s |
| End to end through ConPTY, 200x60 | 14-17 MB/s | 14-17 MB/s |

The pipeline target of 100 MB/s is met with room to spare; what remains is libghostty's own parsing.

### libghostty (unchanged, for reference)

| | |
| --- | ---: |
| Feed, 80x24, 64 KiB writes | 328 MB/s |
| Feed, 200x60, 64 KiB writes | 307-322 MB/s |
| Feed, 200x60, 256 KiB writes | 315-322 MB/s |
| Feed, 200x60, 256 B writes | 272-275 MB/s |
| Snapshot of 200x60 + 10,000 lines (3.22 MB): encode | 3.9-4.1 ms |
| Same snapshot: decode | 6.2 ms |

## What changed

**`ext/nex-native/src/paint.rs`: reading cells.** Each cell used to cost about ten calls into libghostty and a
heap allocation. Now:

- The style and the resolved foreground are read when the style id changes, not for every cell; a text cell's
  background is cached with them (a style's background), while background-only cells still ask for their own. Style
  ids belong to a page, so the cache lives for one row.
- A single-codepoint cell's character comes from the raw cell; only grapheme clusters ask for the cluster, into a
  stack buffer instead of a `Vec<char>`.
- The selection is read once per row (`RowIteration::selection`) instead of asking every cell.
- Hyperlinks are asked per cell only in rows libghostty says may have one.
- Minimum contrast is skipped up front when it is off (the default), and the row's highlights reuse one buffer.

**`ext/nex-native/src/draw.rs`: canvas ops.** A small `Pen` tracks the fill style and skips setting a fill equal to
the current one (box drawing set the same colour once per cell, decorations once per decoration); parsed fonts are
cached per thread instead of parsing the CSS font string at every bold/regular switch; the last RGB-to-HSLA
conversion is reused. The shapes, text and their colours are the same as before.

**`crates/nex-core/src/proto.rs`: framing.** Terminal bytes (`Output`, `Snapshot`, `Input` data) are serialized as one
byte string instead of a sequence of numbers. Postcard writes both the same way (a varint length, then the bytes), so
the wire format and `PROTOCOL_VERSION` are unchanged, but encoding and decoding are now a copy instead of a per-byte
visit. `encode_frame` serializes after a 4-byte gap and patches the length in, instead of serializing and then
copying behind a prefix. `output_frame(pane, &[u8])` builds an `Output` frame straight from a borrowed slice.

**`crates/nex-core/src/server.rs`: the pane emulator thread.** `process_output` sends the output frame to subscribers
before feeding the server's emulator, so clients parse in parallel with the server (ordering is unchanged: snapshots
and subscriptions are made on the same thread, between whole chunks). It no longer copies the chunk into a message
first, and makes no frame at all when nobody is subscribed (a pane in a background session).

**`crates/nex-core/src/osc.rs`: the side-channel scanner** skips text between escapes eight bytes at a time looking for
the next ESC.

## Findings

- **ConPTY is the end-to-end ceiling on Windows**: about 15-20 MB/s, the same before and after, while the server
  itself sustains about 260 MB/s. ConPTY parses and re-renders everything a program writes and hands it over in
  about 4 KiB pieces (13,000 frames for 52 MB). Lifting it means ConPTY's passthrough mode or a newer conpty than
  the system's, not changes in Rex.
- **The scrollback budget keeps fewer lines than asked for.** `Emulator::new` turns the line count into libghostty's
  byte budget at 400 bytes a line, but a 200-column row takes several times that: a "10,000 lines" budget keeps about
  4,900 lines at 80 columns and about 2,000 at 200 columns. This was not changed (it would raise memory per pane);
  scaling the budget with the column count would make the setting mean what it says.
- **Attaching to a large scrollback** costs about 4 ms to snapshot and 6 ms to rebuild for 10,000 lines at 200
  columns. libghostty's `snapshot::Decoder::ready` / `next_page` could show the screen first and restore history in
  the background if that ever matters.

## Rerunning

From the crate directories, with the repo's `.cargo/config.toml` in effect (it selects `rust-lld` and libghostty's
prebuilt library). On Windows, run the built binaries under `start /affinity 5555` for steady numbers.

```sh
# Emulator, snapshots, framing, OSC scan (add `-- quick` for an 8 MB workload)
cd crates/nex-core
cargo bench --bench emu

# End to end through a real server and ConPTY (add `-- quick`)
cargo bench --bench server

# The server's pane pipeline without a PTY
cargo test --release --lib bench_pipeline -- --ignored --nocapture

# Renderer::frame and draw::draw, before and after side by side
cd ../../ext/nex-native
cargo test --release bench_frame_and_draw -- --ignored --nocapture
```

Pinned to the P-cores (paths are where cargo put the binaries; `cargo bench --no-run` and `cargo test --no-run` print
them):

```bat
start /affinity 5555 /wait /b target\release\...\emu-<hash>.exe
start /affinity 5555 /wait /b target\release\...\nex_native-<hash>.exe bench_frame_and_draw --ignored --nocapture
```

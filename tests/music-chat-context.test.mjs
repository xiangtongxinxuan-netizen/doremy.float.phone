import assert from "node:assert/strict";
import test from "node:test";

import { buildMusicChatContext, shouldShareMusicContext } from "../lib/music-chat-context.ts";

test("sharing is opt-in and limited to manual private replies", () => {
    assert.equal(shouldShareMusicContext({ enabled: false, isGroup: false, trigger: "manual_private_reply" }), false);
    assert.equal(shouldShareMusicContext({ enabled: true, isGroup: true, trigger: "manual_private_reply" }), false);
    assert.equal(shouldShareMusicContext({ enabled: true, isGroup: false, trigger: "automatic_reply" }), false);
    assert.equal(shouldShareMusicContext({ enabled: true, isGroup: false, trigger: "manual_private_reply" }), true);
});

test("context contains current track and advances estimated progress", () => {
    const context = buildMusicChatContext({
        availability: "active",
        sessionActive: true,
        playbackState: "PLAYING",
        title: "晴天",
        artist: "周杰伦",
        durationMs: 269_000,
        estimatedPositionMs: 60_000,
        speed: 1,
        observedAtEpochMs: 1_000,
    }, 6_000);

    assert.match(context ?? "", /晴天 — 周杰伦/);
    assert.match(context ?? "", /1:05 \/ 4:29/);
    assert.match(context ?? "", /不要.*写入记忆/);
});

test("inactive or unidentified sessions do not create context", () => {
    const base = {
        availability: "active",
        sessionActive: true,
        playbackState: "PAUSED",
        title: "歌名",
        artist: "歌手",
        durationMs: 100_000,
        estimatedPositionMs: 30_000,
        speed: 0,
        observedAtEpochMs: 1_000,
    };
    assert.equal(buildMusicChatContext({ ...base, availability: "idle" }), null);
    assert.equal(buildMusicChatContext({ ...base, sessionActive: false }), null);
    assert.equal(buildMusicChatContext({ ...base, title: " " }), null);
});

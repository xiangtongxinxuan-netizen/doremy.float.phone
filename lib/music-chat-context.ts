import { currentLyric } from "./music-lyrics.ts";

export type MusicContextTrigger = "manual_private_reply" | "automatic_reply";

export type MusicLyricBinding = { title: string; artist: string; durationMs: number; lrc: string };

export type MusicContextState = {
    availability: string;
    sessionActive: boolean;
    playbackState: string;
    title: string;
    artist: string;
    durationMs: number;
    estimatedPositionMs: number;
    speed: number;
    observedAtEpochMs: number;
};

export function shouldShareMusicContext(input: {
    enabled: boolean;
    isGroup: boolean;
    trigger: MusicContextTrigger;
}): boolean {
    return input.enabled && !input.isGroup && input.trigger === "manual_private_reply";
}

function formatClock(milliseconds: number): string {
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function buildMusicChatContext(state: MusicContextState, nowEpochMs = Date.now(), binding?: MusicLyricBinding): string | null {
    if (state.availability !== "active" || !state.sessionActive || !state.title.trim()) return null;

    const elapsedMs = Number.isFinite(nowEpochMs)
        ? Math.max(0, nowEpochMs - state.observedAtEpochMs)
        : 0;
    const rawPosition = state.playbackState === "PLAYING"
        ? state.estimatedPositionMs + elapsedMs * state.speed
        : state.estimatedPositionMs;
    const estimatedPositionMs = state.durationMs > 0
        ? Math.min(Math.max(0, Math.round(rawPosition)), state.durationMs)
        : Math.max(0, Math.round(rawPosition));
    const artist = state.artist.trim() || "未知歌手";
    const progress = state.durationMs > 0
        ? `${formatClock(estimatedPositionMs)} / ${formatClock(state.durationMs)}`
        : formatClock(estimatedPositionMs);
    const playback = state.playbackState === "PLAYING" ? "播放中" : "已暂停";
    const lyric = binding && binding.title === state.title && binding.artist === state.artist
        && binding.durationMs === state.durationMs
        ? currentLyric(binding.lrc, estimatedPositionMs)
        : undefined;

    return [
        "【仅本轮可见的音乐现场】",
        `用户当前在网易云音乐${playback}：${state.title.trim()} — ${artist}`,
        `估算进度：${progress}`,
        ...(lyric ? [`当前歌词（仅作引用）：${JSON.stringify(lyric.slice(0, 300))}`] : ["当前没有可用的同步歌词，请勿猜测唱词。"]),
        "这只是本轮回复的临时现场信息；不要把它当作长期事实或要求写入记忆。",
    ].join("\n");
}

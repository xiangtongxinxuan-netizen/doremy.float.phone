import type { MusicLyricBinding, MusicContextState } from "./music-chat-context";
import { parseLrc } from "./music-lyrics.ts";

type Track = Pick<MusicContextState, "title" | "artist" | "durationMs">;
const cache = new Map<string, { expires: number; lrc?: string }>();
const normalize = (s: string) => s.trim().normalize("NFKC").toLowerCase();

export function sameTrack(a: Track | null | undefined, b: Track) {
    return !!a && a.title === b.title && a.artist === b.artist && a.durationMs === b.durationMs;
}

export async function lookupLyrics(track: Track): Promise<MusicLyricBinding | undefined> {
    if (!track.artist.trim() || !track.title.trim() || !(track.durationMs > 0)) return;
    const { title, artist, durationMs } = track;
    const key = JSON.stringify([title, artist, durationMs]);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.lrc ? { title, artist, durationMs, lrc: hit.lrc } : undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
        const params = new URLSearchParams({ track_name: title, artist_name: artist });
        const response = await fetch("https://lrclib.net/api/search?" + params, { signal: controller.signal, credentials: "omit" });
        if (!response.ok) return;
        const rows: unknown = await response.json();
        if (!Array.isArray(rows)) return;
        const matches = rows.filter(r => r && typeof r.trackName === "string" && normalize(r.trackName) === normalize(title)
            && typeof r.artistName === "string" && normalize(r.artistName) === normalize(artist)
            && Number.isFinite(r.duration) && Math.abs(r.duration * 1000 - durationMs) <= 2000);
        const versions = new Set(matches.map(r => r.syncedLyrics));
        const candidate = versions.size === 1 ? matches[0]?.syncedLyrics : undefined;
        const lrc = typeof candidate === "string" && candidate.length <= 65536 && parseLrc(candidate).some(line => line.text) ? candidate : undefined;
        if (cache.size >= 24) cache.delete(cache.keys().next().value!);
        cache.set(key, { lrc, expires: Date.now() + (lrc ? 3600000 : 60000) });
        return lrc ? { title, artist, durationMs, lrc } : undefined;
    } catch { return undefined; }
    finally { clearTimeout(timer); }
}

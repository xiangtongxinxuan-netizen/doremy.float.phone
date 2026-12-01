export type TimedLyric = { atMs: number; text: string };

export function parseLrc(source: string): TimedLyric[] {
    const offset = Number(source.match(/^\[offset:([+-]?\d+)\][ \t]*$/im)?.[1] ?? 0);
    return source.split(/\r?\n/).flatMap(line => {
        const stamps = /^\s*((?:\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\])+)(.*)$/.exec(line);
        if (!stamps) return [];
        return Array.from(stamps[1].matchAll(/\[(\d+):(\d{2})(?:\.(\d{1,3}))?\]/g), match => ({
            atMs: (Number(match[1]) * 60 + Number(match[2])) * 1000
                + Number((match[3] ?? "").padEnd(3, "0")) + offset,
            text: stamps[2].trim(),
        }));
    }).sort((a, b) => a.atMs - b.atMs);
}

export function currentLyric(source: string, positionMs: number): string | undefined {
    const lines = parseLrc(source);
    for (let index = lines.length - 1; index >= 0; index--) {
        if (lines[index].atMs <= positionMs) return lines[index].text || undefined;
    }
    return undefined;
}

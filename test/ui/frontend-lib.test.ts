import { describe, it, expect } from "vitest";
import { nextCategory } from "../../src/lib/categories.ts";
import { formatDay, formatMonth, formatShortDay, groupByMonth, parseDay, toDay } from "../../src/lib/dates.ts";
import { formatWeight } from "../../src/lib/format.ts";
import { bestSet, groupBySession } from "../../src/lib/history.ts";
import { lastTimeSets } from "../../src/lib/lastTime.ts";

describe("dates", () => {
    it("formats a local date as YYYY-MM-DD", () => {
        expect(toDay(new Date(2026, 0, 5))).toBe("2026-01-05");
    });

    it("parses YYYY-MM-DD as a local date, not UTC", () => {
        const date = parseDay("2026-12-05");
        expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 5]);
    });

    it("formats a day and a month for display", () => {
        expect(formatDay("2026-12-05")).toBe("Sat, Dec 5");
        expect(formatMonth("2026-12-05")).toBe("December 2026");
    });

    it("groups items by month and keeps their order", () => {
        const days = ["2026-12-05", "2026-12-01", "2026-11-29", "2026-10-31"];

        expect(groupByMonth(days, (d) => d)).toEqual([
            { month: "2026-12", items: ["2026-12-05", "2026-12-01"] },
            { month: "2026-11", items: ["2026-11-29"] },
            { month: "2026-10", items: ["2026-10-31"] },
        ]);
    });
});

describe("nextCategory", () => {
    it("rotates Push → Pull → Legs → Push", () => {
        expect(nextCategory("push")).toBe("pull");
        expect(nextCategory("pull")).toBe("legs");
        expect(nextCategory("legs")).toBe("push");
    });

    it("starts with Push when there is no session yet", () => {
        expect(nextCategory(undefined)).toBe("push");
    });
});

describe("lastTimeSets", () => {
    const set = (session_id: number, day: string, position: number, weight = 60) => ({
        id: session_id * 100 + position, session_id, day, position, exercise_id: 1, weight, reps: 10, created_at: "",
    });

    it("returns the sets of the newest session before the current one", () => {
        const history = [set(9, "2026-12-06", 1), set(5, "2026-11-28", 1, 60), set(5, "2026-11-28", 2, 62.5), set(3, "2026-11-20", 1)];

        expect(lastTimeSets(history, { id: 9, day: "2026-12-06" })).toEqual({
            day: "2026-11-28",
            sets: [set(5, "2026-11-28", 1, 60), set(5, "2026-11-28", 2, 62.5)],
        });
    });

    it("skips sessions after the current one, for when an older session is opened", () => {
        const history = [set(9, "2026-12-06", 1), set(5, "2026-11-28", 1)];

        expect(lastTimeSets(history, { id: 5, day: "2026-11-28" })).toBeNull();
    });

    it("counts an earlier session on the same day as before", () => {
        const history = [set(8, "2026-12-06", 1), set(7, "2026-12-06", 1)];

        expect(lastTimeSets(history, { id: 8, day: "2026-12-06" })?.sets).toEqual([set(7, "2026-12-06", 1)]);
    });
});

describe("formatWeight", () => {
    it("drops trailing zeros and floating-point noise", () => {
        expect(formatWeight(60)).toBe("60");
        expect(formatWeight(62.5)).toBe("62.5");
        expect(formatWeight(0.1 + 0.2)).toBe("0.3");
    });
});

describe("formatShortDay", () => {
    it("formats a day without the weekday", () => {
        expect(formatShortDay("2026-12-05")).toBe("Dec 5");
    });
});

describe("bestSet", () => {
    it("returns null for no sets", () => {
        expect(bestSet([])).toBeNull();
    });

    it("picks the heaviest weight, even with fewer reps", () => {
        expect(bestSet([{ weight: 60, reps: 10 }, { weight: 62.5, reps: 5 }, { weight: 60, reps: 12 }]))
            .toEqual({ weight: 62.5, reps: 5 });
    });

    it("picks more reps on a weight tie", () => {
        expect(bestSet([{ weight: 60, reps: 8 }, { weight: 60, reps: 9 }])).toEqual({ weight: 60, reps: 9 });
    });

    it("keeps the first one on a full tie", () => {
        const first = { id: 1, weight: 60, reps: 8 };
        expect(bestSet([first, { id: 2, weight: 60, reps: 8 }])).toBe(first);
    });
});

describe("groupBySession", () => {
    const set = (id: number, session_id: number, day: string, position: number) => ({
        id, session_id, day, position, exercise_id: 1, weight: 60, reps: 8, created_at: "",
    });

    it("groups sets by session and keeps the order", () => {
        const groups = groupBySession([
            set(5, 3, "2026-12-05", 1),
            set(6, 3, "2026-12-05", 3),
            set(2, 2, "2026-12-05", 1),
            set(1, 1, "2026-11-28", 2),
        ]);
        expect(groups.map((g) => [g.sessionId, g.day, g.sets.map((s) => s.id)])).toEqual([
            [3, "2026-12-05", [5, 6]],
            [2, "2026-12-05", [2]],
            [1, "2026-11-28", [1]],
        ]);
    });

    it("returns no groups for no sets", () => {
        expect(groupBySession([])).toEqual([]);
    });
});

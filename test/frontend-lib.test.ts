import { describe, it, expect } from "vitest";
import { nextCategory } from "../src/lib/categories.ts";
import { formatDay, formatMonth, groupByMonth, parseDay, toDay } from "../src/lib/dates.ts";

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

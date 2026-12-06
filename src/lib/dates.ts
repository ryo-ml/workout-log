// Days are "YYYY-MM-DD" strings in the user's local time, as stored in sessions.day.

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's day in local time, as "YYYY-MM-DD". */
export function toDay(date: Date = new Date()): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses "YYYY-MM-DD" as a local date. new Date("YYYY-MM-DD") would read it as UTC. */
export function parseDay(day: string): Date {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year, month - 1, date);
}

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const shortDayFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

/** "Fri, Dec 5" */
export function formatDay(day: string): string {
    return dayFormat.format(parseDay(day));
}

/** "Dec 5", for places with little room. */
export function formatShortDay(day: string): string {
    return shortDayFormat.format(parseDay(day));
}

/** "December 2026" */
export function formatMonth(day: string): string {
    return monthFormat.format(parseDay(day));
}

/** Groups items by the month of their day, keeping their order. Items must already be sorted by day. */
export function groupByMonth<T>(items: T[], getDay: (item: T) => string): { month: string; items: T[] }[] {
    const groups: { month: string; items: T[] }[] = [];
    for (const item of items) {
        const month = getDay(item).slice(0, 7);
        const last = groups.at(-1);
        if (last?.month === month) {
            last.items.push(item);
        } else {
            groups.push({ month, items: [item] });
        }
    }
    return groups;
}

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NumberStepper from "../../src/pages/session/NumberStepper.tsx";

function Reps({ initial = 5 }: { initial?: number }) {
    const [value, setValue] = useState(initial);
    return <NumberStepper label="Reps" value={value} onChange={setValue} step={1} min={1} decimal={false} />;
}

const field = () => screen.getByLabelText("Reps") as HTMLInputElement;
const plus = () => screen.getByLabelText("Increase reps");
const minus = () => screen.getByLabelText("Decrease reps");
const wait = (ms: number) => act(() => {
    vi.advanceTimersByTime(ms);
});

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe("NumberStepper", () => {
    it("steps once on a tap", () => {
        render(<Reps />);
        fireEvent.pointerDown(plus(), { button: 0 });
        fireEvent.pointerUp(plus());
        fireEvent.click(plus(), { detail: 1 });

        expect(field().value).toBe("6");
    });

    it("keeps stepping while held, and stops when released", async () => {
        render(<Reps />);
        fireEvent.pointerDown(plus(), { button: 0 });
        expect(field().value).toBe("6");

        await wait(399);
        expect(field().value).toBe("6");
        await wait(1 + 80 * 3);
        expect(field().value).toBe("10");

        fireEvent.pointerUp(plus());
        await wait(1000);
        expect(field().value).toBe("10");
    });

    it("stops at the minimum while held", async () => {
        render(<Reps initial={3} />);
        fireEvent.pointerDown(minus(), { button: 0 });
        await wait(2000);

        expect(field().value).toBe("1");
        expect((minus() as HTMLButtonElement).disabled).toBe(true);
    });

    it("steps with the keyboard", () => {
        render(<Reps />);
        // A click from Enter or Space has no pointer: detail is 0.
        fireEvent.click(minus(), { detail: 0 });

        expect(field().value).toBe("4");
    });
});

describe("NumberStepper field", () => {
    it("blocks copy, cut and paste", () => {
        render(<Reps />);
        for (const fire of [fireEvent.copy, fireEvent.cut, fireEvent.paste]) {
            // fireEvent returns false when the default action was prevented.
            expect(fire(field())).toBe(false);
        }
    });
});

describe("typing a value", () => {
    it("starts empty, showing the value faintly, so nothing is selected", () => {
        render(<Reps />);
        fireEvent.focus(field());

        expect(field().value).toBe("");
        expect(field().placeholder).toBe("5");
        expect(field().selectionEnd).toBe(0);
    });

    it("keeps the value when nothing is typed", () => {
        render(<Reps />);
        fireEvent.focus(field());
        fireEvent.blur(field());

        expect(field().value).toBe("5");
    });

    it("takes what is typed", () => {
        render(<Reps />);
        fireEvent.focus(field());
        fireEvent.change(field(), { target: { value: "12" } });
        fireEvent.blur(field());

        expect(field().value).toBe("12");
    });
});

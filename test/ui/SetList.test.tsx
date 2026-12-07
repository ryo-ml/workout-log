import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseWithLast } from "../../src/api/types.ts";
import SetList, { type EditDraft } from "../../src/pages/session/SetList.tsx";
import type { SetItem } from "../../src/pages/session/useSessionSets.ts";

const exercise: ExerciseWithLast = { id: 1, name: "Bench press", category: "push", weight_step: 2.5, last_day: null, last_set: null };
const item = (n: number): SetItem => ({
    key: `set-${n}`, exercise_id: 1, weight: 60, reps: 8, status: "saved", saved: null, deleting: false,
});

function setup() {
    const onDone = vi.fn();
    const onOpen = vi.fn();
    const draft: EditDraft = { key: "set-1", exercise_id: 1, weight: 60, reps: 8 };
    render(
        <>
            <p>Outside</p>
            <SetList
                items={[item(1), item(2)]}
                exerciseById={new Map([[1, exercise]])}
                highlightKey={null}
                draft={draft}
                onOpen={onOpen}
                onDraft={() => {}}
                onDone={onDone}
                onDelete={() => {}}
                onRetry={() => {}}
                onChangeExercise={() => {}}
                onMove={() => {}}
                canReorder
            />
        </>,
    );
    return { onDone, onOpen };
}

const tap = (el: Element, move = 0) => {
    fireEvent.pointerDown(el, { clientX: 10, clientY: 10 });
    fireEvent.pointerUp(el, { clientX: 10, clientY: 10 + move });
};

afterEach(cleanup);

describe("closing the set being edited", () => {
    it("closes on a tap outside the set", () => {
        const { onDone } = setup();
        tap(screen.getByText("Outside"));
        expect(onDone).toHaveBeenCalledTimes(1);
    });

    it("does not close on a scroll", () => {
        const { onDone } = setup();
        tap(screen.getByText("Outside"), 40);
        expect(onDone).not.toHaveBeenCalled();
    });

    it("does not close on a tap inside the set", () => {
        const { onDone } = setup();
        tap(screen.getByLabelText("Reps"));
        expect(onDone).not.toHaveBeenCalled();
    });

    it("leaves a tap on another set to that set", () => {
        const { onDone, onOpen } = setup();
        tap(screen.getByLabelText("Open set"));
        expect(onDone).not.toHaveBeenCalled();
        expect(onOpen).toHaveBeenCalledWith("set-2");
    });

    it("closes with a tap on its header, with the keyboard on the header and with Escape", () => {
        const { onDone } = setup();
        tap(screen.getByLabelText("Close set"));
        fireEvent.click(screen.getByLabelText("Close set"), { detail: 0 });
        fireEvent.keyDown(document, { key: "Escape" });
        expect(onDone).toHaveBeenCalledTimes(3);
    });

    it("does not close on the click that ends the tap that opened it", () => {
        const { onDone } = setup();
        // The press started on the closed row; only its click lands on the header.
        fireEvent.click(screen.getByLabelText("Close set"), { detail: 1 });
        expect(onDone).not.toHaveBeenCalled();
    });
});

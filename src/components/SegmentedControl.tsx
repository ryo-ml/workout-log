import type { CSSProperties, ReactNode } from "react";
import styles from "./SegmentedControl.module.css";

/** A row of options where exactly one is chosen. Built on radio buttons, so arrow keys work. */
export default function SegmentedControl<T extends string>({ options, value, onChange, labelledBy, selectedStyle }: {
    options: { value: T; label: string; icon?: ReactNode }[];
    value: T;
    onChange: (value: T) => void;
    labelledBy: string;
    /** Overrides the default accent colors of the chosen option. */
    selectedStyle?: CSSProperties;
}) {
    return (
        <div className={styles.control} role="radiogroup" aria-labelledby={labelledBy}>
            {options.map((option) => {
                const selected = option.value === value;
                return (
                    <label
                        key={option.value}
                        className={`text-body ${styles.option} ${selected ? styles.selected : ""}`}
                        style={selected ? selectedStyle : undefined}
                    >
                        <input
                            type="radio"
                            className="visually-hidden"
                            name={labelledBy}
                            value={option.value}
                            checked={selected}
                            onChange={() => onChange(option.value)}
                        />
                        {option.icon}
                        {option.label}
                    </label>
                );
            })}
        </div>
    );
}

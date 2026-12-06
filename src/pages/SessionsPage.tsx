import { Link } from "react-router";
import PagePlaceholder from "../components/PagePlaceholder.tsx";
import { setThemeChoice, useThemeChoice, type ThemeChoice } from "../theme.ts";

const choices: ThemeChoice[] = ["system", "light", "dark"];

export default function SessionsPage() {
    const theme = useThemeChoice();

    return (
        <PagePlaceholder title="Sessions">
            <Link to="/trash" className="text-body" style={{ color: "var(--accent-text)" }}>Trash</Link>
            {/* Temporary, until the Settings sheet is built. */}
            <div style={{ display: "flex", gap: 8 }}>
                {choices.map((choice) => (
                    <button
                        key={choice}
                        type="button"
                        className="text-label"
                        aria-pressed={theme === choice}
                        onClick={() => setThemeChoice(choice)}
                        style={{ color: theme === choice ? "var(--accent-text)" : "var(--text-secondary)" }}
                    >
                        {choice}
                    </button>
                ))}
            </div>
        </PagePlaceholder>
    );
}

import type { ReactNode } from "react";
import styles from "./StatusMessage.module.css";

/** The layout of empty states and load errors: an icon, a title, one sentence and an optional button. */
export default function StatusMessage({ icon, title, text, action }: {
    icon: ReactNode;
    title: string;
    text: string;
    action?: ReactNode;
}) {
    return (
        <div className={styles.status}>
            <div className={styles.icon}>{icon}</div>
            <h2 className="text-headline">{title}</h2>
            <p className="text-secondary">{text}</p>
            {action && <div className={styles.action}>{action}</div>}
        </div>
    );
}

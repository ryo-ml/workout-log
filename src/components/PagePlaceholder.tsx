import type { ReactNode } from "react";
import styles from "./PagePlaceholder.module.css";

/** Temporary content for screens that are not built yet. */
export default function PagePlaceholder({ title, children }: { title: string; children?: ReactNode }) {
    return (
        <div className={styles.page}>
            <h1 className="text-large-title">{title}</h1>
            {children && <div className={styles.body}>{children}</div>}
        </div>
    );
}

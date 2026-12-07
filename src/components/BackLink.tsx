import { Link } from "react-router";
import { ChevronLeftIcon } from "./icons.tsx";
import styles from "./BackLink.module.css";

/** "‹ Sessions" at the top left: a chevron icon and the name of the screen it goes back to. */
export default function BackLink({ to, label }: { to: string; label: string }) {
    return (
        <Link to={to} className={`link ${styles.back}`}>
            <ChevronLeftIcon size={24} />
            {label}
        </Link>
    );
}

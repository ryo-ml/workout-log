import { NavLink, Outlet } from "react-router";
import styles from "./TabLayout.module.css";

function CalendarIcon() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
    );
}

function DumbbellIcon() {
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
        </svg>
    );
}

/** Sessions and Exercises, with the tab bar at the bottom. */
export default function TabLayout() {
    const tabClass = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab);

    return (
        <div className={styles.layout}>
            <main className={styles.content}>
                <Outlet />
            </main>
            <nav className={styles.tabBar} aria-label="Main">
                <NavLink to="/" end className={tabClass}>
                    <CalendarIcon />
                    <span className="text-tab">Sessions</span>
                </NavLink>
                <NavLink to="/exercises" className={tabClass}>
                    <DumbbellIcon />
                    <span className="text-tab">Exercises</span>
                </NavLink>
            </nav>
        </div>
    );
}

import { useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, Outlet, useOutletContext } from "react-router";
import { CalendarIcon, DumbbellIcon } from "./icons.tsx";
import styles from "./TabLayout.module.css";

type TabLayoutContext = { bottomSlot: HTMLDivElement | null };

/** Sessions and Exercises, with the tab bar at the bottom. */
export default function TabLayout() {
    const [bottomSlot, setBottomSlot] = useState<HTMLDivElement | null>(null);
    const tabClass = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab);

    return (
        <div className={styles.layout}>
            <main className={styles.content}>
                <Outlet context={{ bottomSlot } satisfies TabLayoutContext} />
            </main>
            <div className={styles.bottom}>
                <div ref={setBottomSlot} />
                <nav className={styles.tabBar} aria-label="Main">
                    <NavLink to="/" end className={tabClass}>
                        <CalendarIcon size={22} />
                        <span className="text-tab">Sessions</span>
                    </NavLink>
                    <NavLink to="/exercises" className={tabClass}>
                        <DumbbellIcon size={22} />
                        <span className="text-tab">Exercises</span>
                    </NavLink>
                </nav>
            </div>
        </div>
    );
}

/** Shows its children above the tab bar, such as "Start session" on Sessions. */
export function BottomAction({ children }: { children: React.ReactNode }) {
    const { bottomSlot } = useOutletContext<TabLayoutContext>();
    return bottomSlot ? createPortal(<div className={styles.action}>{children}</div>, bottomSlot) : null;
}

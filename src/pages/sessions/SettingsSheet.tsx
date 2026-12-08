import { useAuth0 } from "@auth0/auth0-react";
import { MoonIcon, PhoneIcon, SunIcon } from "../../components/icons.tsx";
import SegmentedControl from "../../components/SegmentedControl.tsx";
import Sheet from "../../components/Sheet.tsx";
import { setThemeChoice, useThemeChoice, type ThemeChoice } from "../../theme.ts";
import styles from "./SettingsSheet.module.css";

const appearanceOptions: { value: ThemeChoice; label: string; icon: React.ReactNode }[] = [
    { value: "system", label: "System", icon: <PhoneIcon size={16} /> },
    { value: "light", label: "Light", icon: <SunIcon size={16} /> },
    { value: "dark", label: "Dark", icon: <MoonIcon size={16} /> },
];

/** Appearance and the account. A choice applies at once, so there is only Done. */
export default function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
    const theme = useThemeChoice();
    const { user, logout } = useAuth0();

    // Forgets the tokens on this device, ends the login at Auth0, then comes back here,
    // where RequireAuth sends the browser to the login page. No confirmation: logging in again is cheap.
    const logOut = () => logout({ logoutParams: { returnTo: window.location.origin } });

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Settings"
            trailing={<button type="button" className="link" onClick={onClose}>Done</button>}
        >
            <div className={styles.group}>
                <span className="text-label-caps" id="settings-appearance">Appearance</span>
                <SegmentedControl
                    options={appearanceOptions}
                    value={theme}
                    onChange={setThemeChoice}
                    labelledBy="settings-appearance"
                />
                <p className="text-secondary">System follows the phone setting. Saved on this device only.</p>
            </div>

            <div className={styles.group}>
                <span className="text-label-caps">Account</span>
                <div className={styles.accountRow}>
                    <p className="text-secondary">Logged in as {user?.email}</p>
                    <button type="button" className={`btn btn-secondary text-body ${styles.logOut}`} onClick={logOut}>Log out</button>
                </div>
            </div>
        </Sheet>
    );
}

import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, type ReactNode } from "react";
import { setTokenGetter } from "../api/client.ts";
import { AlertCircleIcon } from "./icons.tsx";
import styles from "./RequireAuth.module.css";
import StatusMessage from "./StatusMessage.tsx";

/**
 * Shows its children only after login. Anyone not logged in goes to the Auth0 login page.
 * Nothing is shown while Auth0 checks the login, so the app never appears before it.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
    const { isLoading, isAuthenticated, error, loginWithRedirect, getAccessTokenSilently } = useAuth0();
    // Not on an error: Auth0 would fail again and send the browser back, over and over.
    const loggedOut = !isLoading && !isAuthenticated && !error;

    useEffect(() => {
        if (loggedOut) loginWithRedirect();
    }, [loggedOut, loginWithRedirect]);

    // Auth0 sent the browser back with ?error=..., e.g. access denied or a setup mistake.
    // Wrong passwords never get here: Auth0's login page handles those itself.
    if (error) {
        return (
            <main className={styles.page}>
                <StatusMessage
                    icon={<AlertCircleIcon size={28} />}
                    title="Couldn't log in"
                    text={error.message}
                    action={
                        <button type="button" className="btn btn-secondary text-body" onClick={() => loginWithRedirect()}>
                            Try again
                        </button>
                    }
                />
            </main>
        );
    }

    if (isLoading || loggedOut) return null;
    // Set while rendering, not in an effect: the screens fetch in their own effects,
    // which run before this component's. Setting it again on every render does no harm.
    setTokenGetter(() => getAccessTokenSilently());
    return children;
}

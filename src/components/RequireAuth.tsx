import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, type ReactNode } from "react";

/**
 * Shows its children only after login. Anyone not logged in goes to the Auth0 login page.
 * Nothing is shown while Auth0 checks the login, so the app never appears before it.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
    const { isLoading, isAuthenticated, loginWithRedirect } = useAuth0();
    const loggedOut = !isLoading && !isAuthenticated;

    useEffect(() => {
        if (loggedOut) loginWithRedirect();
    }, [loggedOut, loginWithRedirect]);

    if (isLoading || loggedOut) return null;
    return children;
}

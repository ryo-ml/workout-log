import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { Auth0Provider } from "@auth0/auth0-react";
import "@fontsource-variable/inter";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import { auth0 } from "../shared/auth0.ts";
import RequireAuth from "./components/RequireAuth.tsx";
import "./theme.ts";
import { router } from "./router.tsx";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <Auth0Provider
            domain={auth0.domain}
            clientId={auth0.clientId}
            authorizationParams={{
                redirect_uri: window.location.origin,
                audience: auth0.audience,
            }}
            useRefreshTokens
            cacheLocation="localstorage"
        >
            <RequireAuth>
                <RouterProvider router={router} />
            </RequireAuth>
        </Auth0Provider>
    </StrictMode>,
);

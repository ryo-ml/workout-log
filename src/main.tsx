import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { Auth0Provider } from "@auth0/auth0-react";
import "@fontsource-variable/inter";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import RequireAuth from "./components/RequireAuth.tsx";
import "./theme.ts";
import { router } from "./router.tsx";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <Auth0Provider
            domain={import.meta.env.VITE_AUTH0_DOMAIN}
            clientId={import.meta.env.VITE_AUTH0_CLIENT_ID}
            authorizationParams={{
                redirect_uri: window.location.origin,
                audience: import.meta.env.VITE_AUTH0_AUDIENCE,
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

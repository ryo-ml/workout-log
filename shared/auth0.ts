/**
 * The Auth0 tenant, application and API the app logs in with. The same in development and production.
 * Not secrets: they end up in the JavaScript anyone can download, so they are written here, not in a .env file.
 * Shared by the frontend (to log in) and the Worker (to check tokens), so the two cannot disagree.
 */
export const auth0 = {
    domain: "workout-log.jp.auth0.com",
    clientId: "Ghu7Ruzojj6PnMiXAIkljhcXWb3fnEpW",
    audience: "https://workout-log/api",
};

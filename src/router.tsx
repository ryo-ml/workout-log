import { createBrowserRouter } from "react-router";
import TabLayout from "./components/TabLayout.tsx";
import ExerciseHistoryPage from "./pages/exercises/ExerciseHistoryPage.tsx";
import ExercisesPage from "./pages/exercises/ExercisesPage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";
import SessionPage from "./pages/session/SessionPage.tsx";
import SessionsPage from "./pages/sessions/SessionsPage.tsx";
import TrashPage from "./pages/trash/TrashPage.tsx";

// Screens and URLs: see docs/screens.md.
// Sessions and Exercises have the tab bar. The other screens are detail screens without it.
export const router = createBrowserRouter([
    {
        Component: TabLayout,
        children: [
            { path: "/", Component: SessionsPage },
            { path: "/exercises", Component: ExercisesPage },
        ],
    },
    { path: "/sessions/:id", Component: SessionPage },
    { path: "/exercises/:id", Component: ExerciseHistoryPage },
    { path: "/trash", Component: TrashPage },
    { path: "*", Component: NotFoundPage },
]);

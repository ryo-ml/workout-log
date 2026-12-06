import { Link } from "react-router";
import { CompassIcon } from "../components/icons.tsx";
import StatusMessage from "../components/StatusMessage.tsx";

/** For a URL that matches no screen. */
export default function NotFoundPage() {
    return (
        <main style={{ paddingTop: 48 }}>
            <StatusMessage
                icon={<CompassIcon size={28} />}
                title="Page not found"
                text="The link may be wrong or out of date."
                action={<Link to="/" className="btn btn-secondary text-body">Back to Sessions</Link>}
            />
        </main>
    );
}

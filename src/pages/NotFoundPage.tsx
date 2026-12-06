import { Link } from "react-router";
import PagePlaceholder from "../components/PagePlaceholder.tsx";

export default function NotFoundPage() {
    return (
        <PagePlaceholder title="Not found">
            <Link to="/" className="link" >Back to Sessions</Link>
        </PagePlaceholder>
    );
}

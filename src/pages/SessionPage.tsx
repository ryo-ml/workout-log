import { useParams } from "react-router";
import PagePlaceholder from "../components/PagePlaceholder.tsx";

export default function SessionPage() {
    const { id } = useParams();
    return <PagePlaceholder title={`Session ${id}`} />;
}

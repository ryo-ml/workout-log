import { useParams } from "react-router";
import PagePlaceholder from "../components/PagePlaceholder.tsx";

export default function ExerciseHistoryPage() {
    const { id } = useParams();
    return <PagePlaceholder title={`Exercise ${id}`} />;
}

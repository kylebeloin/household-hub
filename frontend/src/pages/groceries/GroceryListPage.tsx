import { useParams } from "react-router";
import { GroceryList } from "../../components";

export function GroceryListPage() {
  const { listId = "" } = useParams();
  return <GroceryList listId={listId} />;
}

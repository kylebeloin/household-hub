import { useRoutes } from "react-router";
import { routes } from "./pages/routes";

export function App() {
  return useRoutes([routes]);
}

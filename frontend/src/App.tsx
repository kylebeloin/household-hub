import { Route, Routes } from "react-router";
import { Layout } from "./components";
import { HomePage, KioskPage, NotFoundPage } from "./pages";

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="kiosk" element={<KioskPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;

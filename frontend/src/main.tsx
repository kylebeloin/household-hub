import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./global.css";
import { App } from "./App.tsx";
import { UserProvider } from "./components/auth/UserProvider";
import { NotificationProvider } from "./components/notifications";
import { EnvironmentService } from "./services/environmentService";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <NotificationProvider>
        <UserProvider>
          <App />
        </UserProvider>
      </NotificationProvider>
    </BrowserRouter>
  </StrictMode>,
);

if (EnvironmentService.isProduction() && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // The application remains usable without offline support.
    });
  });
}

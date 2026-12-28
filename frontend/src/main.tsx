import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./global.css";
import { App } from "./App.tsx";
import { OfflineStatusProvider } from "./contexts/offline";
import { ThemeProvider } from "./contexts/theme";
import { UserProvider } from "./contexts/user";
import { NotificationProvider } from "./components/notifications";
import { EnvironmentService } from "./services/environment";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <NotificationProvider>
          <OfflineStatusProvider>
            <UserProvider>
              <App />
            </UserProvider>
          </OfflineStatusProvider>
        </NotificationProvider>
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);

if (EnvironmentService.isProduction() && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.warn("Could not register the offline shell", error);
    });
  });
}

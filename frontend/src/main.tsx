import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./global.css";
import { App } from "./App.tsx";
import { OfflineStatusProvider } from "./contexts/offline";
import { UserProvider } from "./contexts/user";
import { NotificationProvider } from "./components/notifications";
import { EnvironmentService } from "./services/environment";
import { errorFields, LogService } from "./services/logging";

LogService.instance.start();
window.addEventListener("error", (event) => {
  LogService.instance.error("window.error", {
    ...errorFields(event.error ?? event.message),
  });
});
window.addEventListener("unhandledrejection", (event) => {
  LogService.instance.error("window.unhandled_rejection", {
    ...errorFields(event.reason),
  });
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <NotificationProvider>
        <OfflineStatusProvider>
          <UserProvider>
            <App />
          </UserProvider>
        </OfflineStatusProvider>
      </NotificationProvider>
    </BrowserRouter>
  </StrictMode>,
);

if (EnvironmentService.isProduction() && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        registration.addEventListener("updatefound", () => {
          LogService.instance.info("service_worker.update_found");
        });
      })
      .catch((error: unknown) => {
        LogService.instance.warn("service_worker.register_failed", {
          ...errorFields(error),
        });
      });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    LogService.instance.info("service_worker.controller_changed");
  });
}

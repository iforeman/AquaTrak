import "./index.css";
import "./vendor/aquacalc-pro/styles.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { applyAppearance, loadAppearance } from "./lib/appearance";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

applyAppearance(loadAppearance());
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  applyAppearance(loadAppearance());
});

for (const ev of ["dragover", "drop"]) window.addEventListener(ev, (e) => e.preventDefault());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);

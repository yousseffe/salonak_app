import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// App.tsx already has QueryClientProvider, no need to wrap it here
createRoot(document.getElementById("root")!).render(<App />);

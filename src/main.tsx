import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./styles/tokens.generated.css";
import "./index.css";
import "./styles/token-library.css";
import { restoreActiveSet } from "./lib/design/library/apply";

void restoreActiveSet().catch(() => {});

createRoot(document.getElementById("root")!).render(<App />);

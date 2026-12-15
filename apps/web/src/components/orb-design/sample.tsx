import { createRoot } from "react-dom/client";
import { Workbench } from "./workbench";
import "./sample.css";
createRoot(document.getElementById("sample")!).render(<Workbench/>);

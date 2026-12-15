import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

const OrbDesk = React.lazy(() => import("./components/orb-integration/OrbDesk"));
function Application() {
  const isDesk = () => /^#orb(?:\/|$)/.test(location.hash);
  const [desk, setDesk] = React.useState(isDesk);
  React.useEffect(() => {
    const changed = () => setDesk(isDesk());
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return desk ? <React.Suspense fallback={<p>Opening ORB desk…</p>}><OrbDesk/></React.Suspense> : <App/>;
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><Application/></React.StrictMode>);

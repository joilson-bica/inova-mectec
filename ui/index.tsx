import { createRoot } from "react-dom/client";
import Portal from "./portal";
import "./globals.css";
const params = new URLSearchParams(location.search);
const manager = params.get("modo") === "admin",
  id = params.get("pedido") || "";
createRoot(document.getElementById("app")!).render(
  <>
    <header>
      <div>
        <img alt="INOVA" src="/logo_i.png" />
        <img alt="MECTEC" src="/logo_m.png" />
      </div>
    </header>
    <main>
      <Portal
        manager={manager}
        pedido={manager && /^[a-f0-9-]{36}$/.test(id) ? id : ""}
      />
    </main>
  </>,
);

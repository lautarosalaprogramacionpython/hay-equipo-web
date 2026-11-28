import React from "react";
import ReactDOM from "react-dom/client";
import { AuthGate } from "./auth";
import { ProductApp } from "./ProductApp";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthGate>{(session) => <ProductApp session={session} />}</AuthGate>
  </React.StrictMode>,
);

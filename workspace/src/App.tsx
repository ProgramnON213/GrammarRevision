import { HashRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "@/components/AppShell";
import AccessGate from "@/pages/AccessGate";
import TestRunner from "@/pages/TestRunner";

export default function App() {
  return (
    <Router>
      <AppShell>
        <Routes>
          <Route path="/" element={<AccessGate />} />
          <Route path="/t/:token" element={<TestRunner />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </Router>
  );
}

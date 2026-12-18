import { lazy, Suspense } from "react";
import { HashRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "@/components/AppShell";
import AccessGate from "@/pages/AccessGate";
import TestRunner from "@/pages/TestRunner";

const TeacherBuilder = import.meta.env.DEV
  ? lazy(() => import("@/pages/TeacherBuilder"))
  : null;

export default function App() {
  return (
    <Router>
      <AppShell>
        <Routes>
          <Route path="/" element={<AccessGate />} />
          <Route path="/t/:token" element={<TestRunner />} />
          {TeacherBuilder && (
            <Route
              path="/teacher"
              element={
                <Suspense
                  fallback={
                    <div
                      role="status"
                      className="py-12 text-center text-sm text-[color:var(--muted)]"
                    >
                      Loading Teacher Builder...
                    </div>
                  }
                >
                  <TeacherBuilder />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </Router>
  );
}

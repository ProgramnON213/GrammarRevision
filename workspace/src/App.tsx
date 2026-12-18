import { lazy, Suspense } from "react";
import { useHashRoute } from "@/hooks/useHashRoute";
import AppShell from "@/components/AppShell";
import AccessGate from "@/pages/AccessGate";
import TestRunner from "@/pages/TestRunner";

const TeacherBuilder = import.meta.env.DEV
  ? lazy(() => import("@/pages/TeacherBuilder"))
  : null;

export default function App() {
  const route = useHashRoute(import.meta.env.DEV);

  let content = <AccessGate />;
  if (route.page === "test") {
    content = <TestRunner token={route.token} />;
  } else if (route.page === "teacher" && TeacherBuilder) {
    content = (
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
    );
  }

  return <AppShell>{content}</AppShell>;
}

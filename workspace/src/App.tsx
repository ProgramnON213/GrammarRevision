import { lazy, Suspense } from "react";
import { useHashRoute } from "@/hooks/useHashRoute";
import AppShell from "@/components/AppShell";
import AccessGate from "@/pages/AccessGate";

const TestRunner = lazy(() => import("@/pages/TestRunner"));

const TeacherBuilder = import.meta.env.DEV
  ? lazy(() => import("@/pages/TeacherBuilder"))
  : null;

function RouteLoadingFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="py-12 text-center text-sm text-[color:var(--muted)]"
    >
      {label}
    </div>
  );
}

export default function App() {
  const route = useHashRoute(import.meta.env.DEV);

  let content = <AccessGate />;
  if (route.page === "test") {
    content = (
      <Suspense fallback={<RouteLoadingFallback label="Đang tải bài thi..." />}>
        <TestRunner token={route.token} />
      </Suspense>
    );
  } else if (route.page === "teacher" && TeacherBuilder) {
    content = (
      <Suspense fallback={<RouteLoadingFallback label="Đang tải trình soạn đề..." />}>
        <TeacherBuilder />
      </Suspense>
    );
  }

  return <AppShell>{content}</AppShell>;
}

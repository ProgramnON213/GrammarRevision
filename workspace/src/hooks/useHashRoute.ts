import { useEffect, useState } from "react";

export type AppRoute =
  | { page: "gate" }
  | { page: "test"; token: string }
  | { page: "teacher" };

export function parseHashRoute(rawHash: string, allowTeacher = false): AppRoute {
  const withoutHash = rawHash.startsWith("#") ? rawHash.slice(1) : rawHash;
  const withoutQuery = withoutHash.split("?")[0] ?? "";
  const normalized =
    withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, "") : withoutQuery;

  if (normalized === "" || normalized === "/") {
    return { page: "gate" };
  }

  if (allowTeacher && normalized === "/teacher") {
    return { page: "teacher" };
  }

  if (normalized.startsWith("/t/")) {
    const rawSegment = normalized.slice(3);
    if (rawSegment.length > 0 && !rawSegment.includes("/")) {
      try {
        return { page: "test", token: decodeURIComponent(rawSegment) };
      } catch {
        return { page: "test", token: rawSegment };
      }
    }
  }

  return { page: "gate" };
}

export function navigateHash(path: string): void {
  if (typeof window === "undefined") return;
  const target = path.startsWith("#") ? path : `#${path.startsWith("/") ? path : `/${path}`}`;
  window.location.hash = target;
}

function readCurrentRoute(allowTeacher: boolean): AppRoute {
  if (typeof window === "undefined") return { page: "gate" };
  return parseHashRoute(window.location.hash, allowTeacher);
}

export function useHashRoute(allowTeacher = false): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => readCurrentRoute(allowTeacher));

  useEffect(() => {
    const sync = () => {
      const next = readCurrentRoute(allowTeacher);
      setRoute(next);

      // Normalize unknown hashes back to #/ without polluting browser history
      const hash = window.location.hash;
      if (next.page === "gate" && hash !== "" && hash !== "#" && hash !== "#/") {
        window.history.replaceState(null, "", "#/");
      }
    };

    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [allowTeacher]);

  return route;
}

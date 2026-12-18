import { describe, expect, it } from "vitest";
import { parseHashRoute } from "@/hooks/useHashRoute";

describe("parseHashRoute", () => {
  it("routes empty, root, and unknown hashes to the access gate", () => {
    expect(parseHashRoute("")).toEqual({ page: "gate" });
    expect(parseHashRoute("#")).toEqual({ page: "gate" });
    expect(parseHashRoute("#/")).toEqual({ page: "gate" });
    expect(parseHashRoute("#/unknown/path")).toEqual({ page: "gate" });
    expect(parseHashRoute("#/t/")).toEqual({ page: "gate" });
    expect(parseHashRoute("#/t/a/b")).toEqual({ page: "gate" });
  });

  it("extracts test tokens from #/t/:token with optional trailing slash or query", () => {
    expect(parseHashRoute("#/t/sample-past-simple")).toEqual({
      page: "test",
      token: "sample-past-simple",
    });
    expect(parseHashRoute("#/t/sample-past-simple/")).toEqual({
      page: "test",
      token: "sample-past-simple",
    });
    expect(parseHashRoute("#/t/sample-past-simple?ref=zalo")).toEqual({
      page: "test",
      token: "sample-past-simple",
    });
    expect(parseHashRoute("#/t/bad%20token")).toEqual({
      page: "test",
      token: "bad token",
    });
    expect(parseHashRoute("#/t/%E0%A4%A")).toEqual({
      page: "test",
      token: "%E0%A4%A",
    });
  });

  it("gates #/teacher strictly behind allowTeacher", () => {
    expect(parseHashRoute("#/teacher", false)).toEqual({ page: "gate" });
    expect(parseHashRoute("#/teacher", true)).toEqual({ page: "teacher" });
    expect(parseHashRoute("#/teacher/", true)).toEqual({ page: "teacher" });
  });
});

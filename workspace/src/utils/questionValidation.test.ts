import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUESTION_POINTS,
  buildQuestionId,
  getQuestionPoints,
  inferSubjectFromPath,
  normalizeQuestion,
  parseQuestionsText,
} from "@/utils/questionValidation";

function getValidationError(raw: unknown): string | null {
  const res = normalizeQuestion(raw);
  return res.ok ? null : res.error;
}

describe("questionValidation", () => {
  it("builds deterministic ids matching V1 for mcq and differentiates new question types", () => {
    const id1 = buildQuestionId({
      type: "mcq",
      category: "Tenses",
      subcategory: "Past Simple",
      question: "We _____ (play) soccer at the park yesterday.",
      options: ["play", "played", "playing", "plays"],
      correctAnswer: "played",
      explanation: "ok",
    });
    const id2 = buildQuestionId({
      type: "mcq",
      category: " tenses ",
      subcategory: "past   simple",
      question: "We _____ (play) soccer at the park yesterday.",
      options: ["play", "played", "playing", "plays"],
      correctAnswer: "played",
      explanation: "ok",
    });
    const idMulti = buildQuestionId({
      type: "multi_select",
      category: "Tenses",
      subcategory: "Past Simple",
      question: "We _____ (play) soccer at the park yesterday.",
      options: ["play", "played"],
      correctAnswers: ["played"],
      explanation: "ok",
    });
    const idTf = buildQuestionId({
      type: "true_false",
      category: "Tenses",
      subcategory: "Past Simple",
      question: "We _____ (play) soccer at the park yesterday.",
      statements: [{ id: "a", text: "Statement A", correct: true }],
      explanation: "ok",
    });

    expect(id1).toEqual(id2);
    expect(idMulti).not.toEqual(id1);
    expect(idTf).not.toEqual(id1);
    expect(idTf).not.toEqual(idMulti);

    // Shared prompt stems with different options/statements produce distinct IDs
    const idMultiOther = buildQuestionId({
      type: "multi_select",
      category: "Tenses",
      subcategory: "Past Simple",
      question: "We _____ (play) soccer at the park yesterday.",
      options: ["go", "went"],
      correctAnswers: ["went"],
      explanation: "ok",
    });
    const idTfOther = buildQuestionId({
      type: "true_false",
      category: "Tenses",
      subcategory: "Past Simple",
      question: "We _____ (play) soccer at the park yesterday.",
      statements: [{ id: "a", text: "Statement B", correct: false }],
      explanation: "ok",
    });
    expect(idMultiOther).not.toEqual(idMulti);
    expect(idTfOther).not.toEqual(idTf);
  });

  it("parses an array JSON file with omitted type (V1 backward compatibility)", () => {
    const r = parseQuestionsText(
      "a.json",
      JSON.stringify([
        {
          category: "Tenses",
          subcategory: "Past Simple",
          question: "We _____ (play) soccer at the park yesterday.",
          options: ["play", "played", "playing", "plays"],
          correctAnswer: "played",
          explanation: "For regular verbs in the Past Simple, we add '-ed'.",
        },
      ]),
      { defaultSubject: "Tiếng Anh" }
    );
    expect(r.parsed.length).toBe(1);
    expect(r.issues.length).toBe(0);
    expect(r.parsed[0].question.type).toBe("mcq");
    expect(r.parsed[0].question.subject).toBe("Tiếng Anh");
    expect(getQuestionPoints(r.parsed[0].question)).toBe(DEFAULT_QUESTION_POINTS);
  });

  it("reports invalid items and invalid JSON files", () => {
    const badItem = parseQuestionsText("bad.json", JSON.stringify([{ a: 1 }]));
    expect(badItem.parsed.length).toBe(0);
    expect(badItem.issues.length).toBe(1);
    expect(badItem.issues[0].message).toContain("category");
    expect(badItem.issues[0].rawPreview).toContain('"a":1');

    const broken = parseQuestionsText("broken.json", "{not-json");
    expect(broken.parsed.length).toBe(0);
    expect(broken.issues.length).toBe(1);
    expect(broken.issues[0].itemIndex).toBe(-1);
    expect(broken.issues[0].message).toContain("File is not valid JSON");
  });

  it("rejects duplicate options on both mcq and multi_select", () => {
    const dupMcq = getValidationError({
      type: "mcq",
      category: "Toán",
      subcategory: "Đại số",
      question: "Tính $1 + 1$",
      options: ["2", "2", "3"],
      correctAnswer: "2",
      explanation: "1 + 1 = 2",
    });
    expect(dupMcq).toMatch(/duplicate/i);

    const dupMulti = getValidationError({
      type: "multi_select",
      category: "Toán",
      subcategory: "Đại số",
      question: "Chọn số chẵn",
      options: ["2", "4", "4"],
      correctAnswers: ["2", "4"],
      explanation: "2 và 4 là số chẵn",
    });
    expect(dupMulti).toMatch(/duplicate/i);
  });

  it("validates multi_select questions and rejects invalid correctAnswers", () => {
    const valid = normalizeQuestion({
      type: "multi_select",
      subject: "Toán",
      category: "Số học",
      subcategory: "Số nguyên tố",
      question: "Chọn tất cả các số nguyên tố:",
      options: ["2", "3", "4", "5"],
      correctAnswers: ["2", "3", "5"],
      explanation: "2, 3, 5 là số nguyên tố.",
      points: 0.5,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok && valid.question.type === "multi_select") {
      expect(valid.question.correctAnswers).toEqual(["2", "3", "5"]);
      expect(getQuestionPoints(valid.question)).toBe(0.5);
    }

    expect(
      getValidationError({
        type: "multi_select",
        category: "Số học",
        subcategory: "Số nguyên tố",
        question: "Chọn",
        options: ["2", "3"],
        correctAnswers: [],
        explanation: "ok",
      })
    ).toMatch(/correctAnswers/i);

    expect(
      getValidationError({
        type: "multi_select",
        category: "Số học",
        subcategory: "Số nguyên tố",
        question: "Chọn",
        options: ["2", "3"],
        correctAnswers: ["2", "99"],
        explanation: "ok",
      })
    ).toMatch(/options/i);

    expect(
      getValidationError({
        type: "multi_select",
        category: "Số học",
        subcategory: "Số nguyên tố",
        question: "Chọn",
        options: ["2", "3"],
        correctAnswers: ["2", "2"],
        explanation: "ok",
      })
    ).toMatch(/duplicate/i);
  });

  it("validates Vietnamese true_false questions and auto-assigns a/b/c/d IDs when omitted", () => {
    const normalized = normalizeQuestion({
      type: "true_false",
      subject: "Toán",
      category: "Hàm số",
      subcategory: "Đơn điệu",
      question: "Cho hàm số $y = x^2 - 2x$. Xét tính đúng sai của các mệnh đề sau:",
      statements: [
        { text: "Đạo hàm $y' = 2x - 2$.", correct: true, explanation: "Đạo hàm đa thức." },
        { text: "Hàm số đồng biến trên $\\mathbb{R}$.", correct: false },
        { text: "Điểm cực tiểu là $x = 1$.", correct: true },
        { text: "Giá trị nhỏ nhất là $0$.", correct: false },
      ],
      explanation: "Xét bảng biến thiên của parabol.",
      points: 1,
    });

    expect(normalized.ok).toBe(true);
    if (normalized.ok && normalized.question.type === "true_false") {
      expect(normalized.question.statements.map((s) => s.id)).toEqual(["a", "b", "c", "d"]);
      expect(normalized.question.statements[0].explanation).toBe("Đạo hàm đa thức.");
      expect(normalized.question.statements[1].explanation).toBeUndefined();
    }

    expect(
      getValidationError({
        type: "true_false",
        category: "Hàm số",
        subcategory: "Đơn điệu",
        question: "Xét:",
        statements: [],
        explanation: "ok",
      })
    ).toMatch(/statements/i);

    expect(
      getValidationError({
        type: "true_false",
        category: "Hàm số",
        subcategory: "Đơn điệu",
        question: "Xét:",
        statements: [
          { id: "a", text: "Mệnh đề 1", correct: true },
          { id: "a", text: "Mệnh đề 2", correct: false },
        ],
        explanation: "ok",
      })
    ).toMatch(/duplicate/i);

    expect(
      getValidationError({
        type: "true_false",
        category: "Hàm số",
        subcategory: "Đơn điệu",
        question: "Xét:",
        statements: [{ text: "Mệnh đề 1", correct: "yes" }],
        explanation: "ok",
      })
    ).toMatch(/boolean/i);
  });

  it("validates points (including >= 0.0001 rounding floor) and subject constraints", () => {
    const base = {
      type: "mcq",
      category: "Toán",
      subcategory: "Đại số",
      question: "Q",
      options: ["A", "B"],
      correctAnswer: "A",
      explanation: "E",
    };

    for (const badPoints of [0, 0.00001, -1, Number.NaN, Number.POSITIVE_INFINITY, 101, "1"]) {
      expect(getValidationError({ ...base, points: badPoints })).toMatch(/points/i);
    }
    expect(getValidationError({ ...base, points: 0.0001 })).toBeNull();
    expect(getValidationError({ ...base, points: 0.25 })).toBeNull();
    expect(getValidationError({ ...base, points: 100 })).toBeNull();

    expect(getValidationError({ ...base, subject: "" })).toMatch(/subject/i);
    expect(getValidationError({ ...base, subject: "S".repeat(81) })).toMatch(/subject/i);
    expect(getValidationError({ ...base, subject: "Vật lý" })).toBeNull();
  });

  it("infers Vietnamese subject display names from nested exercise paths", () => {
    expect(inferSubjectFromPath("english/pastSimple.json")).toBe("Tiếng Anh");
    expect(inferSubjectFromPath("math/ham-so.json")).toBe("Toán");
    expect(inferSubjectFromPath("physics\\co-hoc.json")).toBe("Vật lý");
    expect(inferSubjectFromPath("chemistry/hoa.json")).toBe("Hóa học");
    expect(inferSubjectFromPath("biology/di-truyen.json")).toBe("Sinh học");
    expect(inferSubjectFromPath("informatics/thuat-toan.json")).toBe("Tin học");
    expect(inferSubjectFromPath("civics/unit1.json")).toBe("Civics");
    expect(inferSubjectFromPath("pastSimple.json")).toBeUndefined();
  });
});

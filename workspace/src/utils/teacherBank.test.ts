import { describe, expect, it } from "vitest";
import { buildTeacherBankFromEntries } from "@/utils/teacherBank";

describe("buildTeacherBankFromEntries", () => {
  it("infers Vietnamese subject from nested exercise/<subject>/*.json paths and preserves explicit overrides", () => {
    const data = buildTeacherBankFromEntries([
      [
        "../../../exercise/english/pastSimple.json",
        [
          {
            category: "Tenses",
            subcategory: "Past Simple",
            question: "We _____ yesterday.",
            options: ["play", "played"],
            correctAnswer: "played",
            explanation: "Regular verb.",
          },
        ],
      ],
      [
        "../../../exercise/math/ham-so.json",
        [
          {
            type: "true_false",
            category: "Hàm số",
            subcategory: "Đạo hàm",
            points: 1,
            question: "Xét $f(x) = x^2$:",
            statements: [
              { text: "$f'(x) = 2x$", correct: true },
              { text: "$f(0) = 1$", correct: false },
            ],
            explanation: "Đạo hàm cơ bản.",
          },
          {
            type: "mcq",
            subject: "Toán nâng cao",
            category: "Hàm số",
            subcategory: "Cực trị",
            question: "Giá trị lớn nhất?",
            options: ["1", "2"],
            correctAnswer: "2",
            explanation: "Bằng 2.",
          },
        ],
      ],
      [
        "../../../exercise/chemistry/hoa-hoc.json",
        [
          {
            type: "multi_select",
            category: "Vô cơ",
            subcategory: "Axit",
            question: "Chọn axit mạnh:",
            options: ["HCl", "NaCl", "H2SO4"],
            correctAnswers: ["HCl", "H2SO4"],
            explanation: "HCl và H2SO4.",
          },
        ],
      ],
      [
        "../../../exercise/root-bank.json",
        [
          {
            category: "General",
            subcategory: "Misc",
            question: "Root question?",
            options: ["A", "B"],
            correctAnswer: "A",
            explanation: "Root level.",
          },
        ],
      ],
    ]);

    expect(data.issues).toEqual([]);
    expect(data.sources).toEqual([
      "chemistry/hoa-hoc.json",
      "english/pastSimple.json",
      "math/ham-so.json",
      "root-bank.json",
    ]);
    expect(data.questions).toHaveLength(5);

    const byPrompt = new Map(data.questions.map((pq) => [pq.question.question, pq.question]));
    expect(byPrompt.get("We _____ yesterday.")?.subject).toBe("Tiếng Anh");
    expect(byPrompt.get("Xét $f(x) = x^2$:")?.subject).toBe("Toán");
    expect(byPrompt.get("Giá trị lớn nhất?")?.subject).toBe("Toán nâng cao");
    expect(byPrompt.get("Chọn axit mạnh:")?.subject).toBe("Hóa học");
    expect(byPrompt.get("Root question?")?.subject).toBeUndefined();
  });

  it("deduplicates identical QuestionIds across files with a ParseIssue warning and retains valid items", () => {
    const duplicateMcq = {
      category: "Tenses",
      subcategory: "Past Simple",
      question: "She _____ home.",
      options: ["go", "went"],
      correctAnswer: "went",
      explanation: "Irregular verb.",
    };

    const data = buildTeacherBankFromEntries([
      ["../../../exercise/english/a.json", [duplicateMcq, { bad: true }]],
      ["../../../exercise/english/b.json", [duplicateMcq]],
    ]);

    expect(data.questions).toHaveLength(1);
    expect(data.questions[0].question.subject).toBe("Tiếng Anh");
    expect(data.issues).toHaveLength(2);
    expect(data.issues[0].fileName).toBe("english/a.json");
    expect(data.issues[1].fileName).toBe("english/b.json");
    expect(data.issues[1].message).toMatch(/duplicate question id/i);
  });
});

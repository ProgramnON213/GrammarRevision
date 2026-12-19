export type QuestionType = "mcq" | "multi_select" | "true_false";

export type QuestionBase = {
  type: QuestionType;
  subject?: string;
  category: string;
  subcategory: string;
  question: string;
  explanation: string;
  points?: number;
};

export type McqQuestion = QuestionBase & {
  type: "mcq";
  options: string[];
  correctAnswer: string;
};

export type MultiSelectQuestion = QuestionBase & {
  type: "multi_select";
  options: string[];
  correctAnswers: string[];
};

export type TrueFalseStatement = {
  id: string;
  text: string;
  correct: boolean;
  explanation?: string;
};

export type TrueFalseQuestion = QuestionBase & {
  type: "true_false";
  statements: TrueFalseStatement[];
};

export type Question = McqQuestion | MultiSelectQuestion | TrueFalseQuestion;

export type QuestionId = string;

export type ParsedQuestion = {
  id: QuestionId;
  question: Question;
};

export type ParseIssue = {
  fileName: string;
  itemIndex: number;
  message: string;
  rawPreview?: string;
};

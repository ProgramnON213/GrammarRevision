export type Question = {
  category: string;
  subcategory: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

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

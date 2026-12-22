export interface GuideStep {
  title: string;
  body: string;
}

export interface GuideBenefit {
  title: string;
  body: string;
}

export interface GuideUseCase {
  title: string;
  body: string;
  audience?: string;
}

export interface GuideFaq {
  question: string;
  answer: string;
}

export interface GuideExample {
  input: string;
  output: string;
  explanation: string;
}

export interface ToolGuide {
  primaryIntent: string;
  introduction: string;
  benefits: readonly GuideBenefit[];
  steps: readonly (GuideStep | string)[];
  example?: GuideExample;
  useCases: readonly GuideUseCase[];
  limitations: readonly string[];
  faqs: readonly GuideFaq[];
}

export interface CollectionGuide {
  primaryIntent: string;
  introduction: string;
  audience: string;
  workflow: readonly GuideStep[];
  faqs: readonly GuideFaq[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  target: string | null;
  profile: Record<string, string | number>;
}
export interface Course {
  id: string;
  title: string;
  description: string;
  skills: string[];
  source: string;
  hours: number;
  lessons: { title: string; content: string }[];
  rubric: { name: string; maximum: number }[];
  explanation?: string;
  stage?: "Foundation" | "Next Stage" | string;
  prerequisites_missing?: string[];
  prerequisites_met?: string[];
  recommended_order?: number;
}
export interface Gap {
  skill: string;
  current: number;
  target: number;
  weight: number;
  gap: number;
  explanation: string;
}
export interface Skill {
  skill: string;
  score: number;
  evidence_count: number;
  last_verified: string;
  needs_refresh: boolean;
}
export interface Evidence {
  id: string;
  skill: string;
  score: number;
  created: string;
  feedback: string;
}
export interface Twin {
  readiness: number;
  skills: Skill[];
  gaps: Gap[];
  evidence: Evidence[];
  calculated_at: string;
}
export interface JobRole {
  id: string;
  title: string;
  requirements: { skill: string; target: number; weight: number }[];
}
export interface FutureScopePrediction {
  overall_scope_score: number;
  readiness_tier: string;
  student_context: {
    education_level: string;
    years_experience: number;
    current_status: string;
    interests: string;
  };
  predicted_roles: {
    id: string;
    title: string;
    current_fit_percent: number;
    projected_fit_percent: number;
    growth_outlook: string;
    estimated_ramp_weeks: number;
    career_ladder: string[];
    interest_match: boolean;
  }[];
  growth_trajectory: {
    horizon: string;
    label: string;
    projected_score: number;
    milestone: string;
  }[];
  skill_versatility: {
    skill: string;
    role_count: number;
    total_roles: number;
  }[];
  action_plan: string[];
  confidence_note: string;
}
export interface CareerOutlookResult {
  detected_skills: { skill: string; sources: string[] }[];
  paths: {
    id: string;
    title: string;
    alignment_percent: number;
    matched_skills: { skill: string; sources: string[] }[];
    missing_skills: string[];
    courses: { id: string; title: string; hours?: number; skills: string[] }[];
  }[];
  requested_role: string | null;
  profile_context: { designation: string; experience?: number };
  verified_skill_count: number;
  future_scope?: FutureScopePrediction;
  notice: string;
}
export interface Assessment {
  id: string;
  title: string;
  skill: string;
  question_count: number;
}
export interface Attempt {
  id: string;
  questions: { prompt: string; options: string[]; type: string }[];
}
export interface Submission {
  id: string;
  owner: string;
  course_id: string;
  title: string;
  content: string;
  status: string;
  attachment?: { name: string };
  score?: number;
  feedback?: string;
}
export interface MatriculationQuestion {
  id: string;
  question: string;
  marks: string;
  difficulty: string;
  answer_hint: string;
  youtube_topic: string;
  youtube_url: string;
}
export interface MatriculationChapter {
  id: string;
  title: string;
  summary: string;
  key_formulas: string[];
  questions: MatriculationQuestion[];
}
export interface MatriculationUnit {
  class_level: string;
  subject: string;
  description: string;
  chapters: MatriculationChapter[];
}
export interface MatriculationSyllabus {
  classes: string[];
  subjects: string[];
  total_questions: number;
  units: MatriculationUnit[];
}

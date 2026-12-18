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

export interface Env {
  DB: D1Database;
  APP_ENV: string;
  AI_PROVIDER: "mock" | "openai" | "anthropic";
  TRANSCRIPTION_PROVIDER: "mock" | "openai";
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENAI_TRANSCRIBE_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_MODEL?: string;
  SESSION_TTL_DAYS?: string;
  SESSION_IDLE_DAYS?: string;
  BOOTSTRAP_ADMIN_SECRET?: string;
}

export type Role = "ALUNO" | "PERSONAL_TRAINER" | "ADMIN_MASTER";

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: Role[];
  photoUrl?: string | null;
}

export interface TrainingPlanPayload {
  summary: string;
  durationWeeks: number;
  phases: Array<{ name: string; startWeek: number; endWeek: number; focus: string }>;
  weeks: Array<{
    weekNumber: number;
    focus: string;
    sessions: Array<{
      dayOfWeek: number;
      modality: string;
      sessionType: string;
      title: string;
      details: string;
      exercises: Array<{
        name: string;
        sets: string;
        reps: string;
        durationMinutes: number;
        restSeconds: number;
        notes: string;
      }>;
    }>;
  }>;
}

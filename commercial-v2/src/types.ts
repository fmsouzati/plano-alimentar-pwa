export type Role = "ALUNO" | "PERSONAL_TRAINER" | "ADMIN_MASTER";

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: Role[];
  photoUrl?: string | null;
  legalPending?: boolean;
};

export type Trainer = {
  user_id: string;
  public_code: string;
  display_name: string;
  city?: string;
  state?: string;
  photo_url?: string;
  bio?: string;
  years_experience?: number;
  service_mode?: string;
  service_region?: string;
  education_level?: string;
  degree_course?: string;
  degree_institution?: string;
  degree_status?: string;
  postgraduate?: string;
  modalities: string[];
  cref_verified?: number;
};

export type RoutineSession = {
  dayOfWeek: number;
  orderInDay: number;
  modality: string;
  sessionType: string;
  details?: Record<string, unknown>;
};

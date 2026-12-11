export type Role = "candidate" | "staff" | "admin";

export interface User {
  id: string;
  email: string;
  role: Role;
  createdAt?: string;
}

export interface CandidateProfile {
  userId: string;
  fullName: string;
  candidateNumber?: string | null;
  dateOfBirth?: string;
  passportNumber?: string;
  nationality?: string;
  photoUrl?: string;
}

export interface TeacherProfile {
  userId: string;
  certificationNumber?: string;
  qualification?: string;
}

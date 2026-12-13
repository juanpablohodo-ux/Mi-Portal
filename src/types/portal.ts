export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface PortalNote {
  id: string;
  title: string;
  content: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSuccessResponse {
  user: PublicUser;
}

export interface ApiErrorPayload {
  error: string;
  fieldErrors?: Record<string, string>;
}

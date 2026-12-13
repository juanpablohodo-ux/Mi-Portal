import type { ApiErrorPayload, AuthSuccessResponse, PortalNote, PublicUser } from '../types/portal.ts';

export class ApiClientError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'MiPortal');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError(
      'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.',
      0,
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errPayload = (payload ?? {}) as Partial<ApiErrorPayload>;
    throw new ApiClientError(
      errPayload.error || 'Ocurrió un error al procesar tu solicitud.',
      response.status,
      errPayload.fieldErrors,
    );
  }

  return payload as T;
}

export const apiClient = {
  getCurrentUser(): Promise<AuthSuccessResponse> {
    return requestJson<AuthSuccessResponse>('/api/auth/me', { method: 'GET' });
  },

  register(input: { name: string; email: string; password: string }): Promise<AuthSuccessResponse> {
    return requestJson<AuthSuccessResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: { email: string; password: string }): Promise<AuthSuccessResponse> {
    return requestJson<AuthSuccessResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  updateProfile(input: { name: string }): Promise<{ user: PublicUser }> {
    return requestJson<{ user: PublicUser }>('/api/portal/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  listNotes(): Promise<{ notes: PortalNote[] }> {
    return requestJson<{ notes: PortalNote[] }>('/api/portal/notes', {
      method: 'GET',
    });
  },

  createNote(input: { title: string; content: string }): Promise<{ note: PortalNote }> {
    return requestJson<{ note: PortalNote }>('/api/portal/notes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  toggleNote(noteId: string): Promise<{ note: PortalNote }> {
    return requestJson<{ note: PortalNote }>(`/api/portal/notes/${encodeURIComponent(noteId)}`, {
      method: 'PATCH',
    });
  },

  deleteNote(noteId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/portal/notes/${encodeURIComponent(noteId)}`, {
      method: 'DELETE',
    });
  },
};

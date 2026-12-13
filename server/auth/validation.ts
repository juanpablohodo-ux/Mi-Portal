export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeSingleLine(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export function validateRegistrationInput(body: unknown): ValidationResult<{
  name: string;
  email: string;
  password: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Solicitud inválida. Envía los datos del formulario.' };
  }

  const raw = body as Record<string, unknown>;
  const name = sanitizeSingleLine(raw['name']);
  const email = sanitizeSingleLine(raw['email']).toLowerCase();
  const password = typeof raw['password'] === 'string' ? raw['password'] : '';

  const fieldErrors: Record<string, string> = {};

  if (!name) {
    fieldErrors['name'] = 'El nombre es obligatorio.';
  } else if (name.length < 2) {
    fieldErrors['name'] = 'El nombre debe tener al menos 2 caracteres.';
  } else if (name.length > 80) {
    fieldErrors['name'] = 'El nombre no puede superar los 80 caracteres.';
  }

  if (!email) {
    fieldErrors['email'] = 'El correo electrónico es obligatorio.';
  } else if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    fieldErrors['email'] = 'Ingresa un correo electrónico válido.';
  }

  if (!password) {
    fieldErrors['password'] = 'La contraseña es obligatoria.';
  } else if (password.length < 8) {
    fieldErrors['password'] = 'La contraseña debe tener al menos 8 caracteres.';
  } else if (password.length > 128) {
    fieldErrors['password'] = 'La contraseña no puede superar los 128 caracteres.';
  } else if (!/[a-zA-ZÀ-ÿ]/.test(password) || !/\d/.test(password)) {
    fieldErrors['password'] = 'La contraseña debe incluir al menos una letra y un número.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMessage = Object.values(fieldErrors)[0] ?? 'Revisa los campos del formulario.';
    return { ok: false, error: firstMessage, fieldErrors };
  }

  return {
    ok: true,
    data: { name, email, password },
  };
}

export function validateLoginInput(body: unknown): ValidationResult<{
  email: string;
  password: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Solicitud inválida. Envía tus credenciales.' };
  }

  const raw = body as Record<string, unknown>;
  const email = sanitizeSingleLine(raw['email']).toLowerCase();
  const password = typeof raw['password'] === 'string' ? raw['password'] : '';

  const fieldErrors: Record<string, string> = {};

  if (!email) {
    fieldErrors['email'] = 'El correo electrónico es obligatorio.';
  } else if (!EMAIL_REGEX.test(email)) {
    fieldErrors['email'] = 'Ingresa un correo electrónico válido.';
  }

  if (!password) {
    fieldErrors['password'] = 'Ingresa tu contraseña.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMessage = Object.values(fieldErrors)[0] ?? 'Revisa los campos ingresados.';
    return { ok: false, error: firstMessage, fieldErrors };
  }

  return {
    ok: true,
    data: { email, password },
  };
}

export function validateProfileUpdateInput(body: unknown): ValidationResult<{ name: string }> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Datos inválidos para actualizar el perfil.' };
  }

  const raw = body as Record<string, unknown>;
  const name = sanitizeSingleLine(raw['name']);

  if (!name) {
    return {
      ok: false,
      error: 'El nombre es obligatorio.',
      fieldErrors: { name: 'El nombre es obligatorio.' },
    };
  }
  if (name.length < 2) {
    return {
      ok: false,
      error: 'El nombre debe tener al menos 2 caracteres.',
      fieldErrors: { name: 'El nombre debe tener al menos 2 caracteres.' },
    };
  }
  if (name.length > 80) {
    return {
      ok: false,
      error: 'El nombre no puede superar los 80 caracteres.',
      fieldErrors: { name: 'El nombre no puede superar los 80 caracteres.' },
    };
  }

  return { ok: true, data: { name } };
}

export function validateNoteInput(body: unknown): ValidationResult<{
  title: string;
  content: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Datos inválidos para crear la nota.' };
  }

  const raw = body as Record<string, unknown>;
  const title = sanitizeSingleLine(raw['title']);
  const content =
    typeof raw['content'] === 'string'
      ? raw['content'].replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
      : '';

  const fieldErrors: Record<string, string> = {};

  if (!title) {
    fieldErrors['title'] = 'El título es obligatorio.';
  } else if (title.length > 120) {
    fieldErrors['title'] = 'El título no puede superar los 120 caracteres.';
  }

  if (content.length > 1000) {
    fieldErrors['content'] = 'El detalle no puede superar los 1000 caracteres.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMessage = Object.values(fieldErrors)[0] ?? 'Revisa los datos de la nota.';
    return { ok: false, error: firstMessage, fieldErrors };
  }

  return { ok: true, data: { title, content } };
}

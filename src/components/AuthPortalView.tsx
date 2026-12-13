import { useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Database,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import type { PublicUser } from '../types/portal.ts';
import { PortalBrandLogo } from './PortalBrandLogo.tsx';

type AuthMode = 'login' | 'register';

interface AuthPortalViewProps {
  onAuthenticated: (user: PublicUser) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthPortalView({ onAuthenticated }: AuthPortalViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [imageFailed, setImageFailed] = useState(false);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFormError(null);
    setFieldErrors({});
    setPassword('');
    setShowPassword(false);
    setTimeout(() => {
      if (nextMode === 'register') {
        nameInputRef.current?.focus();
      } else {
        emailInputRef.current?.focus();
      }
    }, 50);
  };

  const validateClientForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedEmail = email.trim();

    if (mode === 'register') {
      const trimmedName = name.trim();
      if (!trimmedName) {
        errors['name'] = 'El nombre completo es obligatorio.';
      } else if (trimmedName.length < 2) {
        errors['name'] = 'El nombre debe tener al menos 2 caracteres.';
      } else if (trimmedName.length > 80) {
        errors['name'] = 'El nombre no puede superar los 80 caracteres.';
      }
    }

    if (!trimmedEmail) {
      errors['email'] = 'Ingresa tu correo electrónico.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors['email'] = 'El formato del correo electrónico no es válido.';
    }

    if (!password) {
      errors['password'] = 'Ingresa tu contraseña.';
    } else if (mode === 'register') {
      if (password.length < 8) {
        errors['password'] = 'La contraseña debe tener al menos 8 caracteres.';
      } else if (!/[a-zA-ZÀ-ÿ]/.test(password) || !/\d/.test(password)) {
        errors['password'] = 'La contraseña debe incluir al menos una letra y un número.';
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError(Object.values(errors)[0] ?? 'Por favor corrige los campos marcados.');
      return false;
    }

    setFormError(null);
    return true;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (!validateClientForm()) return;

    setSubmitting(true);
    setFormError(null);

    try {
      if (mode === 'register') {
        const result = await apiClient.register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        onAuthenticated(result.user);
      } else {
        const result = await apiClient.login({
          email: email.trim().toLowerCase(),
          password,
        });
        onAuthenticated(result.user);
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        setFieldErrors(error.fieldErrors ?? {});
      } else {
        setFormError('No se pudo completar la operación. Inténtalo nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const hasMinLength = password.length >= 8;
  const hasLetterAndDigit = /[a-zA-ZÀ-ÿ]/.test(password) && /\d/.test(password);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-md"
          >
            <PortalBrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#acceso"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Acceso privado
            </a>
            <a
              href="#seguridad"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Seguridad
            </a>
            <a
              href="#arquitectura"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Arquitectura
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              {mode === 'login' ? 'Crear cuenta' : 'Iniciar sesión'}
            </button>
          </div>
        </div>
      </header>

      <main id="inicio" className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <p className="text-sm font-medium text-blue-700">
                  Espacio personal autenticado
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 text-balance leading-[1.12]">
                  Tu portal privado, protegido desde el servidor.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                  Registra tu cuenta, inicia sesión con credenciales verificadas en el servidor y
                  accede a tu panel personal adaptado a cualquier pantalla.
                </p>
              </div>

              <div className="relative rounded-xl border border-slate-200 bg-white overflow-hidden">
                {!imageFailed ? (
                  <img
                    src="/src/assets/images/portal_architectural_studio_1797184457403.jpg"
                    alt="Escritorio minimalista iluminado con luz natural representando el espacio privado de Mi Portal"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-64 sm:h-80 lg:h-88 object-cover object-center block"
                  />
                ) : (
                  <div className="w-full h-64 sm:h-80 lg:h-88 bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <ShieldCheck className="w-10 h-10 text-blue-700" aria-hidden="true" />
                    <p className="font-display font-semibold text-slate-900">
                      Espacio de trabajo privado
                    </p>
                    <p className="text-sm text-slate-600 max-w-sm">
                      Autenticación verificada en el servidor con acceso exclusivo a tu panel.
                    </p>
                  </div>
                )}
                <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Autenticación en el servidor</span>
                  <span aria-hidden="true">·</span>
                  <span>Sesión con cookie HttpOnly</span>
                  <span aria-hidden="true">·</span>
                  <span>Compatible con Vercel y Neon PostgreSQL</span>
                </div>
              </div>
            </div>

            <div id="acceso" className="lg:col-span-5 flex flex-col justify-center">
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
                <div
                  role="tablist"
                  aria-label="Modo de autenticación"
                  className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => switchMode('login')}
                    className={`py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      mode === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Iniciar sesión
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    onClick={() => switchMode('register')}
                    className={`py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      mode === 'register'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Crear cuenta
                  </button>
                </div>

                <div className="mb-6">
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {mode === 'login' ? 'Accede a tu panel privado' : 'Crea tu cuenta en Mi Portal'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {mode === 'login'
                      ? 'Ingresa tu correo y contraseña para continuar.'
                      : 'Completa tus datos para registrar tu acceso personal.'}
                  </p>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-sm font-medium text-slate-700 mb-1.5"
                      >
                        Nombre completo
                      </label>
                      <input
                        ref={nameInputRef}
                        id="auth-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (fieldErrors['name']) {
                            setFieldErrors((prev) => ({ ...prev, name: '' }));
                          }
                        }}
                        placeholder="Ej. Ana García"
                        aria-invalid={Boolean(fieldErrors['name'])}
                        className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 transition-colors ${
                          fieldErrors['name'] ? 'border-red-400' : 'border-slate-300'
                        }`}
                      />
                      {fieldErrors['name'] && (
                        <p className="mt-1.5 text-xs text-red-700">{fieldErrors['name']}</p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Correo electrónico
                    </label>
                    <input
                      ref={emailInputRef}
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors['email']) {
                          setFieldErrors((prev) => ({ ...prev, email: '' }));
                        }
                      }}
                      placeholder="nombre@correo.com"
                      aria-invalid={Boolean(fieldErrors['email'])}
                      className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 transition-colors ${
                        fieldErrors['email'] ? 'border-red-400' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors['email'] && (
                      <p className="mt-1.5 text-xs text-red-700">{fieldErrors['email']}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors['password']) {
                            setFieldErrors((prev) => ({ ...prev, password: '' }));
                          }
                        }}
                        placeholder={
                          mode === 'login' ? 'Ingresa tu contraseña' : 'Mínimo 8 caracteres'
                        }
                        aria-invalid={Boolean(fieldErrors['password'])}
                        className={`w-full rounded-lg border pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 transition-colors ${
                          fieldErrors['password'] ? 'border-red-400' : 'border-slate-300'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:text-blue-700"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors['password'] && (
                      <p className="mt-1.5 text-xs text-red-700">{fieldErrors['password']}</p>
                    )}

                    {mode === 'register' && (
                      <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 ${
                              hasMinLength ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                          <span className={hasMinLength ? 'text-slate-800' : 'text-slate-500'}>
                            Mínimo 8 caracteres
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 ${
                              hasLetterAndDigit ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                          <span className={hasLetterAndDigit ? 'text-slate-800' : 'text-slate-500'}>
                            Incluye al menos una letra y un número
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white font-medium text-sm py-2.5 px-4 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    <span>
                      {submitting
                        ? mode === 'login'
                          ? 'Verificando acceso...'
                          : 'Creando cuenta...'
                        : mode === 'login'
                          ? 'Iniciar sesión'
                          : 'Registrarme en Mi Portal'}
                    </span>
                    {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-slate-100 text-center text-sm text-slate-600">
                  {mode === 'login' ? (
                    <span>
                      ¿Todavía no tienes cuenta?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-medium text-blue-700 hover:text-blue-800 underline underline-offset-4"
                      >
                        Regístrate aquí
                      </button>
                    </span>
                  ) : (
                    <span>
                      ¿Ya tienes una cuenta?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-medium text-blue-700 hover:text-blue-800 underline underline-offset-4"
                      >
                        Inicia sesión
                      </button>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="seguridad"
          className="border-t border-slate-200 bg-white py-12 lg:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                Protección ejecutada exclusivamente en el servidor
              </h2>
              <p className="mt-2 text-slate-600">
                Cada credencial, consulta y sesión se procesa detrás de rutas del servidor sin
                exponer secretos ni lógica sensible al navegador.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2.5 pt-4 border-t border-slate-200">
                <LockKeyhole className="w-5 h-5 text-blue-700" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  01. Contraseñas cifradas con scrypt
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Cada contraseña se procesa en el servidor con sal aleatoria única y comparación en
                  tiempo constante. Nunca se almacena ni se devuelve texto plano.
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-slate-200">
                <ShieldCheck className="w-5 h-5 text-blue-700" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  02. Sesiones firmadas y cookies HttpOnly
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  El acceso al panel privado exige una sesión verificada criptográficamente en cada
                  petición y validación de origen en acciones protegidas.
                </p>
              </div>

              <div id="arquitectura" className="space-y-2.5 pt-4 border-t border-slate-200">
                <Database className="w-5 h-5 text-blue-700" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  03. Capas separadas para Vercel y Neon
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Interfaz React independiente de las rutas API serverless y de los repositorios
                  SQL parametrizados para PostgreSQL de Neon.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Mi Portal · Espacio privado de usuarios</span>
          <span>Autenticación y acceso a datos en el servidor</span>
        </div>
      </footer>
    </div>
  );
}

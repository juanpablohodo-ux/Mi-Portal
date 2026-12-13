import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { ApiClientError, apiClient } from '../services/apiClient.ts';
import type { PortalNote, PublicUser } from '../types/portal.ts';
import { PortalBrandLogo } from './PortalBrandLogo.tsx';

type PortalSection = 'overview' | 'notes' | 'account';
type NoteFilter = 'all' | 'pending' | 'completed';

interface PrivateDashboardProps {
  user: PublicUser;
  onUserUpdated: (user: PublicUser) => void;
  onLoggedOut: () => void;
}

function formatSpanishDate(iso: string | null): string {
  if (!iso) return 'Primer acceso';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MP';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function PrivateDashboard({
  user,
  onUserUpdated,
  onLoggedOut,
}: PrivateDashboardProps) {
  const [section, setSection] = useState<PortalSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [notes, setNotes] = useState<PortalNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notesError, setNotesError] = useState<string | null>(null);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteFormError, setNoteFormError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [noteFilter, setNoteFilter] = useState<NoteFilter>('all');
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);

  const [profileName, setProfileName] = useState(user.name);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setProfileName(user.name);
  }, [user.name]);

  useEffect(() => {
    let active = true;
    setNotesLoading(true);
    setNotesError(null);

    apiClient
      .listNotes()
      .then((res) => {
        if (!active) return;
        setNotes(res.notes);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          onLoggedOut();
          return;
        }
        setNotesError(
          error instanceof Error ? error.message : 'No se pudieron cargar tus notas privadas.',
        );
      })
      .finally(() => {
        if (active) setNotesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [onLoggedOut]);

  const stats = useMemo(() => {
    const total = notes.length;
    const completed = notes.filter((n) => n.completed).length;
    const pending = total - completed;
    return { total, completed, pending };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (noteFilter === 'pending' && note.completed) return false;
      if (noteFilter === 'completed' && !note.completed) return false;
      if (!query) return true;
      return (
        note.title.toLowerCase().includes(query) ||
        note.content.toLowerCase().includes(query)
      );
    });
  }, [notes, noteFilter, searchQuery]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiClient.logout();
    } catch {
      // Cerramos la vista local aunque la red falle temporalmente
    } finally {
      setLoggingOut(false);
      onLoggedOut();
    }
  };

  const handleCreateNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (noteSubmitting) return;

    const cleanTitle = noteTitle.trim();
    const cleanContent = noteContent.trim();

    if (!cleanTitle) {
      setNoteFormError('Escribe un título para tu nota privada.');
      return;
    }
    if (cleanTitle.length > 120) {
      setNoteFormError('El título no puede superar los 120 caracteres.');
      return;
    }

    setNoteSubmitting(true);
    setNoteFormError(null);

    try {
      const res = await apiClient.createNote({ title: cleanTitle, content: cleanContent });
      setNotes((prev) => [res.note, ...prev]);
      setNoteTitle('');
      setNoteContent('');
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        onLoggedOut();
        return;
      }
      setNoteFormError(
        error instanceof Error ? error.message : 'No se pudo guardar la nota en el servidor.',
      );
    } finally {
      setNoteSubmitting(false);
    }
  };

  const handleToggleNote = async (noteId: string) => {
    if (busyNoteId) return;
    setBusyNoteId(noteId);
    setNotesError(null);

    try {
      const res = await apiClient.toggleNote(noteId);
      setNotes((prev) => prev.map((n) => (n.id === noteId ? res.note : n)));
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        onLoggedOut();
        return;
      }
      setNotesError(
        error instanceof Error ? error.message : 'No se pudo actualizar el estado de la nota.',
      );
    } finally {
      setBusyNoteId(null);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (busyNoteId) return;
    setBusyNoteId(noteId);
    setNotesError(null);

    try {
      await apiClient.deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        onLoggedOut();
        return;
      }
      setNotesError(error instanceof Error ? error.message : 'No se pudo eliminar la nota.');
    } finally {
      setBusyNoteId(null);
    }
  };

  const handleUpdateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profileSaving) return;

    const trimmed = profileName.trim();
    if (trimmed.length < 2) {
      setProfileError('El nombre debe tener al menos 2 caracteres.');
      setProfileSuccess(null);
      return;
    }

    setProfileSaving(true);
    setProfileError(null);
    setProfileSuccess(null);

    try {
      const res = await apiClient.updateProfile({ name: trimmed });
      onUserUpdated(res.user);
      setProfileSuccess('Tu nombre se actualizó correctamente.');
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        onLoggedOut();
        return;
      }
      setProfileError(
        error instanceof Error ? error.message : 'No se pudo guardar el cambio de nombre.',
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const sectionTitleMap: Record<PortalSection, string> = {
    overview: 'Resumen',
    notes: 'Mis notas',
    account: 'Mi cuenta',
  };

  const selectSection = (next: PortalSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <PortalBrandLogo />
        </div>

        <nav aria-label="Navegación del panel privado" className="flex-1 p-4 space-y-1">
          <button
            type="button"
            onClick={() => selectSection('overview')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              section === 'overview'
                ? 'bg-blue-50 text-blue-800'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Resumen</span>
          </button>

          <button
            type="button"
            onClick={() => selectSection('notes')}
            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              section === 'notes'
                ? 'bg-blue-50 text-blue-800'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span className="inline-flex items-center gap-3">
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mis notas</span>
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">{stats.total}</span>
          </button>

          <button
            type="button"
            onClick={() => selectSection('account')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              section === 'account'
                ? 'bg-blue-50 text-blue-800'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mi cuenta</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
              <PortalBrandLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1">
              <button
                type="button"
                onClick={() => selectSection('overview')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                  section === 'overview'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Resumen</span>
              </button>
              <button
                type="button"
                onClick={() => selectSection('notes')}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                  section === 'notes'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Mis notas</span>
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {stats.total}
                </span>
              </button>
              <button
                type="button"
                onClick={() => selectSection('account')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                  section === 'account'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mi cuenta</span>
              </button>
            </nav>

            <div className="p-4 border-t border-slate-200 space-y-3">
              <div className="px-2">
                <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{loggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">Mi Portal</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {sectionTitleMap[section]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-sm text-slate-600 truncate max-w-52">
              {user.name}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{loggingOut ? 'Saliendo...' : 'Cerrar sesión'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* Welcome Banner displaying Authenticated User Name */}
          <section className="pb-6 border-b border-slate-200">
            <p className="text-sm font-medium text-blue-700">Panel privado</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              Hola, {user.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-500">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Cuenta creada el {formatSpanishDate(user.createdAt)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Último acceso: {formatSpanishDate(user.lastLoginAt)}
              </span>
            </div>
          </section>

          {notesError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{notesError}</span>
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-8">
              {/* Metrics Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500">Notas privadas</p>
                  <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.total}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500">Pendientes</p>
                  <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.pending}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500">Completadas</p>
                  <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.completed}
                  </p>
                </div>
              </div>

              {/* Quick Create + Recent List */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form
                  onSubmit={handleCreateNote}
                  className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Nueva nota privada
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Solo tú puedes ver y administrar estas notas en el servidor.
                    </p>
                  </div>

                  {noteFormError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                      <span>{noteFormError}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="quick-note-title"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Título
                    </label>
                    <input
                      id="quick-note-title"
                      type="text"
                      value={noteTitle}
                      onChange={(e) => {
                        setNoteTitle(e.target.value);
                        if (noteFormError) setNoteFormError(null);
                      }}
                      placeholder="Ej. Revisar presupuesto mensual"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="quick-note-content"
                      className="block text-sm font-medium text-slate-700 mb-1"
                    >
                      Detalle (opcional)
                    </label>
                    <textarea
                      id="quick-note-content"
                      rows={3}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Anota recordatorios o pasos pendientes..."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={noteSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{noteSubmitting ? 'Guardando...' : 'Guardar nota'}</span>
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Actividad reciente
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('notes')}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      Ver todas
                    </button>
                  </div>

                  {notesLoading ? (
                    <div className="divide-y divide-slate-100">
                      {[1, 2, 3].map((row) => (
                        <div key={row} className="px-6 py-4 flex items-center gap-3 animate-pulse">
                          <div className="w-5 h-5 rounded bg-slate-200" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3.5 bg-slate-200 rounded w-1/2" />
                            <div className="h-3 bg-slate-100 rounded w-1/3" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : notes.length === 0 ? (
                    <div className="p-8 text-center space-y-2">
                      <p className="text-sm font-medium text-slate-900">
                        Aún no tienes notas registradas
                      </p>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        Crea tu primera nota privada en el formulario lateral para guardarla en tu
                        cuenta.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {notes.slice(0, 5).map((note) => (
                        <li
                          key={note.id}
                          className="px-6 py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleNote(note.id)}
                              disabled={busyNoteId === note.id}
                              aria-label={
                                note.completed
                                  ? `Marcar "${note.title}" como pendiente`
                                  : `Marcar "${note.title}" como completada`
                              }
                              className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                note.completed
                                  ? 'bg-blue-700 border-blue-700 text-white'
                                  : 'border-slate-300 bg-white hover:border-blue-700'
                              }`}
                            >
                              {note.completed && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium break-words ${
                                  note.completed ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {note.title}
                              </p>
                              {note.content && (
                                <p className="mt-0.5 text-xs text-slate-500 break-words">
                                  {note.content}
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            disabled={busyNoteId === note.id}
                            aria-label={`Eliminar "${note.title}"`}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {section === 'notes' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar en mis notas..."
                    aria-label="Buscar en mis notas"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                  {(
                    [
                      ['all', 'Todas'],
                      ['pending', 'Pendientes'],
                      ['completed', 'Completadas'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setNoteFilter(value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        noteFilter === value
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleCreateNote}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-4">
                    <input
                      type="text"
                      value={noteTitle}
                      onChange={(e) => {
                        setNoteTitle(e.target.value);
                        if (noteFormError) setNoteFormError(null);
                      }}
                      placeholder="Título de la nueva nota"
                      aria-label="Título de la nueva nota"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <input
                      type="text"
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Detalle opcional"
                      aria-label="Detalle opcional"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      disabled={noteSubmitting}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{noteSubmitting ? 'Guardando' : 'Agregar'}</span>
                    </button>
                  </div>
                </div>
                {noteFormError && <p className="text-xs text-red-700">{noteFormError}</p>}
              </form>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {notesLoading ? (
                  <div className="divide-y divide-slate-100">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="px-6 py-4 flex items-center gap-3 animate-pulse">
                        <div className="w-5 h-5 rounded bg-slate-200" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 bg-slate-200 rounded w-1/3" />
                          <div className="h-3 bg-slate-100 rounded w-1/4" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredNotes.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-900">
                      {notes.length === 0
                        ? 'Tu lista privada está vacía'
                        : 'No hay notas que coincidan con este filtro'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {notes.length === 0
                        ? 'Usa el formulario superior para registrar tu primera nota.'
                        : 'Prueba cambiando el término de búsqueda o seleccionando todas las notas.'}
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {filteredNotes.map((note) => (
                      <li
                        key={note.id}
                        className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleNote(note.id)}
                            disabled={busyNoteId === note.id}
                            aria-label={
                              note.completed
                                ? `Marcar "${note.title}" como pendiente`
                                : `Marcar "${note.title}" como completada`
                            }
                            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              note.completed
                                ? 'bg-blue-700 border-blue-700 text-white'
                                : 'border-slate-300 bg-white hover:border-blue-700'
                            }`}
                          >
                            {note.completed && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium break-words ${
                                note.completed ? 'line-through text-slate-400' : 'text-slate-900'
                              }`}
                            >
                              {note.title}
                            </p>
                            {note.content && (
                              <p className="mt-1 text-xs text-slate-600 break-words">
                                {note.content}
                              </p>
                            )}
                            <p className="mt-1 text-xs text-slate-400 tabular-nums">
                              Creada el {formatSpanishDate(note.createdAt)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          disabled={busyNoteId === note.id}
                          aria-label={`Eliminar "${note.title}"`}
                          className="p-2 text-slate-400 hover:text-red-600 rounded-md transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {section === 'account' && (
            <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Información de tu cuenta
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Administra cómo aparece tu nombre en el panel privado.
                </p>
              </div>

              {profileError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{profileError}</span>
                </div>
              )}

              {profileSuccess && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{profileSuccess}</span>
                </div>
              )}

              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label
                    htmlFor="account-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Nombre visible
                  </label>
                  <input
                    id="account-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => {
                      setProfileName(e.target.value);
                      setProfileError(null);
                      setProfileSuccess(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="account-email"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="account-email"
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
                  />
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500">Identificador de usuario</p>
                  <p className="mt-1 font-mono text-xs text-slate-700 tabular-nums break-all">
                    {user.id}
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {profileSaving ? 'Guardando...' : 'Guardar cambios'}
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{loggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

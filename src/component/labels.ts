/** Every visible or announced string (MI-06). `{query}` is replaced by the typed text. */
export interface Labels {
  suggestions: string;
  loading: string;
  noResults: string;
  loadError: string;
  retry: string;
  create: string;
  creating: string;
  /** `{query}` is replaced by what could not be created. */
  createError: string;
  /** A mention left out by `maxLength`; `{mention}` and `{max}` are replaced. */
  tooLong: string;
  /** Announced when the list has one result. */
  oneResult: string;
  /** Announced with more; `{count}` is replaced. */
  results: string;
  /** `{mention}` is replaced by trigger + label. */
  mentionAdded: string;
  mentionRemoved: string;
}

export type Locale = 'en' | 'es';

export const LABELS: Record<Locale, Labels> = {
  en: {
    suggestions: 'Suggestions',
    loading: 'Loading…',
    noResults: 'No results',
    loadError: 'Could not load suggestions',
    retry: 'Retry',
    create: 'Create "{query}"',
    creating: 'Creating…',
    createError: 'Could not create "{query}"',
    tooLong: 'No room for {mention}: {max} characters at most',
    oneResult: '1 suggestion',
    results: '{count} suggestions',
    mentionAdded: '{mention} added',
    mentionRemoved: '{mention} removed',
  },
  es: {
    suggestions: 'Sugerencias',
    loading: 'Cargando…',
    noResults: 'Sin resultados',
    loadError: 'No se pudieron cargar las sugerencias',
    retry: 'Reintentar',
    create: 'Crear «{query}»',
    creating: 'Creando…',
    createError: 'No se pudo crear «{query}»',
    tooLong: 'No cabe {mention}: máximo {max} caracteres',
    oneResult: '1 sugerencia',
    results: '{count} sugerencias',
    mentionAdded: '{mention} agregada',
    mentionRemoved: '{mention} eliminada',
  },
};

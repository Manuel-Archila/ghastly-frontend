/**
 * Geometría y filtrado del dropdown (`Select.tsx`), como funciones puras para
 * poder probar sin un dispositivo las dos garantías que importan:
 *
 * 1. Una lista larga siempre hace scroll: la tarjeta tiene un alto ACOTADO
 *    (con buscador, alto fijo — la lista usa `flex: 1` y sin alto definido no
 *    scrollea; sin buscador, `maxHeight`).
 * 2. El teclado nunca la tapa: la tarjeta se ancla arriba y su alto se recorta
 *    para terminar antes del borde superior del teclado.
 */

/** Con más opciones que esto, la tarjeta muestra buscador. */
export const SEARCH_THRESHOLD = 6;
/** Proporción de la pantalla que ocupa la tarjeta (alto fijo con buscador,
 * tope sin él), si el teclado deja lugar. */
export const SHEET_RATIO = 0.5;

export function isSearchable(optionCount: number): boolean {
  return optionCount > SEARCH_THRESHOLD;
}

export interface SheetGeometryInput {
  windowHeight: number;
  insetTop: number;
  insetBottom: number;
  /** Alto del teclado abierto (0 si está cerrado). */
  keyboardHeight: number;
  /** Separación de la tarjeta con el borde superior y con el teclado. */
  gutter: number;
  searchable: boolean;
}

export interface SheetGeometry {
  /** Distancia del borde superior de la ventana al de la tarjeta. */
  top: number;
  /** Alto fijo (con buscador) o tope de alto (sin buscador). Siempre finito. */
  size: number;
  /** Estilo de alto para la tarjeta. */
  sizeStyle: { height: number } | { maxHeight: number };
}

export function sheetGeometry(input: SheetGeometryInput): SheetGeometry {
  const top = input.insetTop + input.gutter;
  const bottomObstruction = Math.max(input.keyboardHeight, input.insetBottom);
  const available = input.windowHeight - top - bottomObstruction - input.gutter;
  const size = Math.max(0, Math.min(input.windowHeight * SHEET_RATIO, available));
  return {
    top,
    size,
    sizeStyle: input.searchable ? { height: size } : { maxHeight: size },
  };
}

export function filterOptions<T extends { label: string }>(options: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter((o) => o.label.toLowerCase().includes(q));
}

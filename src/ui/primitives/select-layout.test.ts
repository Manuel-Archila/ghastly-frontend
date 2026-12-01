import { describe, expect, it } from "vitest";

import {
  SEARCH_THRESHOLD,
  SHEET_RATIO,
  filterOptions,
  isSearchable,
  sheetGeometry,
} from "./select-layout";

const GUTTER = 16;
/** Alto de una fila de la lista (`ListItem` a 48 de alto mínimo). */
const ROW = 48;

/** Pantallas reales (puntos lógicos) con el teclado más alto que muestran,
 * incluida la barra de sugerencias. */
const DEVICES = [
  { name: "iPhone SE 1ª gen", windowHeight: 568, insetTop: 20, insetBottom: 0, keyboard: 253 },
  { name: "iPhone SE 3ª gen", windowHeight: 667, insetTop: 20, insetBottom: 0, keyboard: 260 },
  { name: "iPhone 15", windowHeight: 852, insetTop: 59, insetBottom: 34, keyboard: 336 },
  { name: "iPhone 15 Pro Max", windowHeight: 932, insetTop: 59, insetBottom: 34, keyboard: 346 },
  { name: "Android chico", windowHeight: 640, insetTop: 24, insetBottom: 0, keyboard: 300 },
  { name: "Android, teclado con fuente grande", windowHeight: 700, insetTop: 32, insetBottom: 24, keyboard: 380 },
  { name: "iPhone horizontal", windowHeight: 375, insetTop: 0, insetBottom: 21, keyboard: 200 },
];

describe("sheetGeometry: el teclado nunca tapa la tarjeta", () => {
  for (const d of DEVICES) {
    for (const searchable of [true, false]) {
      it(`${d.name}, ${searchable ? "con" : "sin"} buscador`, () => {
        const g = sheetGeometry({
          windowHeight: d.windowHeight,
          insetTop: d.insetTop,
          insetBottom: d.insetBottom,
          keyboardHeight: d.keyboard,
          gutter: GUTTER,
          searchable,
        });
        const keyboardTop = d.windowHeight - d.keyboard;
        // El borde inferior de la tarjeta queda por encima del teclado, con aire.
        expect(g.top + g.size).toBeLessThanOrEqual(keyboardTop - GUTTER);
        // Y debajo de la barra de estado / notch.
        expect(g.top).toBeGreaterThanOrEqual(d.insetTop);
        expect(g.size).toBeGreaterThan(0);
      });
    }
  }

  it("sin teclado ocupa la mitad de la pantalla", () => {
    const g = sheetGeometry({
      windowHeight: 852,
      insetTop: 59,
      insetBottom: 34,
      keyboardHeight: 0,
      gutter: GUTTER,
      searchable: true,
    });
    expect(g.size).toBe(852 * SHEET_RATIO);
  });

  it("un teclado más alto que la ventana deja alto 0, nunca negativo", () => {
    const g = sheetGeometry({
      windowHeight: 300,
      insetTop: 0,
      insetBottom: 0,
      keyboardHeight: 400,
      gutter: GUTTER,
      searchable: true,
    });
    expect(g.size).toBe(0);
  });
});

describe("sheetGeometry: una lista larga siempre hace scroll", () => {
  const base = {
    windowHeight: 667,
    insetTop: 20,
    insetBottom: 0,
    keyboardHeight: 260,
    gutter: GUTTER,
  };

  it("con buscador la tarjeta tiene alto FIJO (la lista con flex: 1 necesita un alto definido)", () => {
    const g = sheetGeometry({ ...base, searchable: true });
    expect(g.sizeStyle).toEqual({ height: g.size });
  });

  it("sin buscador tiene un tope de alto, nunca crece sin límite", () => {
    const g = sheetGeometry({ ...base, keyboardHeight: 0, searchable: false });
    expect(g.sizeStyle).toEqual({ maxHeight: g.size });
    expect(Number.isFinite(g.size)).toBe(true);
  });

  it("200 categorías no caben: el contenido supera el alto y la lista scrollea", () => {
    for (const d of DEVICES) {
      const g = sheetGeometry({
        windowHeight: d.windowHeight,
        insetTop: d.insetTop,
        insetBottom: d.insetBottom,
        keyboardHeight: d.keyboard,
        gutter: GUTTER,
        searchable: isSearchable(200),
      });
      expect(200 * ROW).toBeGreaterThan(g.size);
      expect("height" in g.sizeStyle).toBe(true);
    }
  });
});

describe("isSearchable", () => {
  it(`muestra buscador con más de ${SEARCH_THRESHOLD} opciones`, () => {
    expect(isSearchable(SEARCH_THRESHOLD)).toBe(false);
    expect(isSearchable(SEARCH_THRESHOLD + 1)).toBe(true);
  });
});

describe("filterOptions", () => {
  const options = [
    { value: "1", label: "Comida" },
    { value: "2", label: "Supermercado" },
    { value: "3", label: "Comisiones" },
  ];

  it("sin búsqueda devuelve todo", () => {
    expect(filterOptions(options, "  ")).toBe(options);
  });

  it("filtra sin distinguir mayúsculas e ignora espacios en los bordes", () => {
    expect(filterOptions(options, " COM ").map((o) => o.value)).toEqual(["1", "3"]);
  });

  it("sin coincidencias devuelve vacío", () => {
    expect(filterOptions(options, "gasolina")).toEqual([]);
  });
});

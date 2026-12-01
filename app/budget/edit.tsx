import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import { Stack, useFocusEffect, useRouter } from "expo-router";

import { errorMessageFor } from "@/data/api/error-messages";
import { listCategories, type Category } from "@/data/repositories/categories";
import {
  createBudgetLocally,
  getActiveBudget,
  listBudgetItems,
  setBudgetRolloverLocally,
  upsertBudgetItemLocally,
  type Budget,
} from "@/data/repositories/budgets";
import { effectiveParents, summarizeHierarchy } from "@/domain/budget";
import { flattenTree } from "@/domain/categoryTree";
import { parseCentsFromInput, Money } from "@/domain/money";
import { nestByParent } from "@/features/budget/nest";
import { removeBudgetItemWithUndo } from "@/features/budget/remove-with-undo";
import { triggerSync } from "@/features/sync/sync-manager";
import {
  Button,
  Icon,
  Input,
  Notice,
  Screen,
  SectionHeader,
  Select,
  Text,
  type SelectOption,
} from "@/ui/primitives";
import { useTokens } from "@/ui/tokens";

/** Fila del editor: un ítem existente (`itemId`) o uno recién agregado. */
interface Row {
  key: string;
  itemId?: string;
  categoryId: string;
  amount: string;
  /** Monto guardado, para saber si cambió. */
  savedCents?: number;
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export default function BudgetEditScreen() {
  const router = useRouter();
  const { spacing, colors, minTouchTarget } = useTokens();

  const [budget, setBudget] = useState<Budget | undefined>();
  const [name, setName] = useState("Presupuesto mensual");
  const [rollover, setRollover] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Al volver de Categorías puede haber categorías nuevas: se recargan solo
  // las categorías, sin pisar lo que se está editando.
  useFocusEffect(
    useCallback(() => {
      void listCategories("expense").then(setCategories);
    }, []),
  );

  useEffect(() => {
    void (async () => {
      const existing = await getActiveBudget();
      if (existing) {
        setBudget(existing);
        setName(existing.name);
        setRollover(existing.rolloverEnabled);
        const items = await listBudgetItems(existing.id);
        setRows(
          items.map((it) => ({
            key: it.id,
            itemId: it.id,
            categoryId: it.categoryId,
            amount: centsToInput(it.amountCents),
            savedCents: it.amountCents,
          })),
        );
      }
      setLoaded(true);
    })();
  }, []);

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Jerarquía en vivo: la advertencia aparece apenas los hijos se pasan,
  // sin esperar a guardar. Nunca bloquea.
  const view = useMemo(() => {
    const parentOf = effectiveParents(
      new Map(rows.map((r) => [r.categoryId, catById.get(r.categoryId)?.parentId ?? null])),
    );
    const budgeted = new Map(rows.map((r) => [r.categoryId, parseCentsFromInput(r.amount) ?? 0]));
    const summary = summarizeHierarchy(budgeted, parentOf);
    const nested = nestByParent(
      rows.map((r) => ({ ...r, parentCategoryId: parentOf.get(r.categoryId) ?? null })),
    );
    return { summary, nested, budgeted };
  }, [rows, catById]);

  // Categorías de gasto que AÚN no están en el presupuesto, agrupadas por padre.
  const available = useMemo(() => {
    const used = new Set(rows.map((r) => r.categoryId));
    const groups: { root: Category; options: Category[] }[] = [];
    for (const { category, depth } of flattenTree(categories)) {
      if (depth === 0) groups.push({ root: category, options: [] });
      if (!used.has(category.id)) groups[groups.length - 1]?.options.push(category);
    }
    return groups.filter((g) => g.options.length > 0);
  }, [categories, rows]);

  // Las mismas, como opciones del dropdown. Si el padre ya está en el
  // presupuesto, sus subcategorías libres suben a primer nivel con el nombre
  // del padre para no perder el contexto.
  const addOptions = useMemo(() => {
    const out: SelectOption[] = [];
    for (const { root, options } of available) {
      const rootFree = options.some((c) => c.id === root.id);
      for (const c of options) {
        if (c.id === root.id) {
          out.push({ value: c.id, label: options.length > 1 ? `${c.name} (todo)` : c.name, depth: 0 });
        } else if (rootFree) {
          out.push({ value: c.id, label: c.name, depth: 1 });
        } else {
          out.push({ value: c.id, label: `${root.name} · ${c.name}`, depth: 0 });
        }
      }
    }
    return out;
  }, [available]);

  function addRow(categoryId: string) {
    setError(null);
    setRows((prev) => [...prev, { key: `new-${categoryId}`, categoryId, amount: "" }]);
  }

  async function onRemove(row: Row) {
    const label = catById.get(row.categoryId)?.name ?? "Categoría";
    if (row.itemId) {
      // Sin diálogo: se quita ya y el aviso ofrece Deshacer. Si se deshace, la
      // fila vuelve con lo que se estaba escribiendo.
      await removeBudgetItemWithUndo(row.itemId, label, (restoredId) =>
        setRows((prev) =>
          prev.some((r) => r.categoryId === row.categoryId)
            ? prev
            : [...prev, { ...row, key: restoredId, itemId: restoredId }],
        ),
      );
    }
    setRows((prev) => prev.filter((r) => r.key !== row.key));
  }

  const invalid = rows.some((r) => parseCentsFromInput(r.amount) === null);

  async function onSave() {
    if (invalid) {
      setError("Poné un monto en cada categoría, o quitala del presupuesto.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const parsed = rows.map((r) => ({ row: r, cents: parseCentsFromInput(r.amount) as number }));
      if (budget) {
        for (const { row, cents } of parsed) {
          if (!row.itemId || row.savedCents !== cents) {
            await upsertBudgetItemLocally(budget.id, row.categoryId, cents, row.itemId);
          }
        }
        if (rollover !== budget.rolloverEnabled) {
          await setBudgetRolloverLocally(budget.id, rollover);
        }
      } else if (parsed.length > 0) {
        await createBudgetLocally({
          name: name.trim(),
          items: parsed.map((p) => ({ categoryId: p.row.categoryId, amountCents: p.cents })),
        });
      }
      triggerSync();
      router.back();
    } catch (e) {
      setError(errorMessageFor(e));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: budget ? "Editar presupuesto" : "Nuevo presupuesto" }} />
      <ScrollView contentContainerStyle={{ gap: spacing[4], paddingBottom: spacing[8] }}>
        {!budget ? <Input label="Nombre" value={name} onChangeText={setName} /> : null}

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1, paddingRight: spacing[3] }}>
            <Text variant="body">Rollover</Text>
            <Text variant="caption" color="tertiary">
              Lo que sobra en una categoría pasa al mes siguiente.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Rollover"
            value={rollover}
            onValueChange={setRollover}
            trackColor={{ false: colors.border.control, true: colors.accent.bg }}
          />
        </View>

        <View style={{ gap: spacing[3] }}>
          <SectionHeader label="En el presupuesto" />
          {rows.some((r) => r.itemId) ? (
            <Text variant="caption" color="secondary">
              Quitar una categoría no borra sus gastos: quedan como “sin presupuesto”.
            </Text>
          ) : null}

          {loaded && rows.length === 0 ? (
            <Text variant="body" color="secondary">
              Todavía no hay categorías en el presupuesto. Agregá la primera abajo.
            </Text>
          ) : null}

          {view.nested.map(({ item: row, depth }) => {
            const category = catById.get(row.categoryId);
            const childrenSum = view.summary.childrenBudgeted.get(row.categoryId);
            const excess = view.summary.childrenExcess.get(row.categoryId) ?? 0;
            const cents = view.budgeted.get(row.categoryId) ?? 0;
            return (
              <View
                key={row.key}
                style={{
                  gap: spacing[2],
                  marginLeft: depth === 1 ? spacing[5] : 0,
                  paddingBottom: spacing[3],
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border.subtle,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing[2] }}>
                  <View style={{ flex: 1 }}>
                    <Input
                      label={category?.name ?? "Categoría"}
                      value={row.amount}
                      onChangeText={(v) =>
                        setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: v } : r)))
                      }
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${category?.name ?? "categoría"} del presupuesto`}
                    onPress={() => void onRemove(row)}
                    style={({ pressed }) => ({
                      minWidth: minTouchTarget,
                      minHeight: minTouchTarget,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <Icon name="close-circle-outline" size={24} />
                  </Pressable>
                </View>

                {childrenSum !== undefined ? (
                  <Text variant="caption" color="secondary">
                    Subcategorías: {new Money(childrenSum).format()} de {new Money(cents).format()}
                  </Text>
                ) : null}
                {excess > 0 ? (
                  <Notice
                    text={`Las subcategorías suman ${new Money(excess).format()} más que el tope de ${category?.name ?? "la categoría"}.`}
                  />
                ) : null}
              </View>
            );
          })}

          <Text variant="caption" color="tertiary">
            Presupuestado total: {new Money(view.summary.rootTotalCents).format()}
          </Text>
        </View>

        <View style={{ gap: spacing[3] }}>
          <SectionHeader label="Agregar categoría" />

          {categories.length === 0 ? (
            <View style={{ gap: spacing[2] }}>
              <Text variant="body" color="secondary">
                Todavía no tenés categorías de gasto.
              </Text>
              <Button label="Ir a categorías" variant="secondary" onPress={() => router.push("/categories")} />
            </View>
          ) : available.length === 0 ? (
            <Text variant="body" color="secondary">
              Ya están todas las categorías de gasto en el presupuesto.
            </Text>
          ) : (
            <Select
              label="Categoría"
              placeholder="Elegí una categoría para agregar"
              value={null}
              options={addOptions}
              onChange={addRow}
            />
          )}
          {categories.length > 0 ? (
            <Button
              label="Administrar categorías"
              variant="ghost"
              onPress={() => router.push("/categories")}
            />
          ) : null}
        </View>

        {error ? <Notice tone="danger" text={error} /> : null}

        <Button label={busy ? "Guardando…" : "Guardar"} onPress={onSave} disabled={busy} />
      </ScrollView>
    </Screen>
  );
}

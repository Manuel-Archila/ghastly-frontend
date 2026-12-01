import { useMemo, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/ui/primitives/Icon";
import { Input } from "@/ui/primitives/Input";
import { ListItem } from "@/ui/primitives/ListItem";
import { Text } from "@/ui/primitives/Text";
import {
  filterOptions,
  isSearchable,
  sheetGeometry,
} from "@/ui/primitives/select-layout";
import { useTokens } from "@/ui/tokens";
import { useKeyboardHeight } from "@/ui/useKeyboardHeight";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  /** Subcategoría: se indenta bajo su padre en la lista (árbol de 2 niveles,
   * mismo criterio que `domain/categoryTree.ts::flattenTree`). */
  depth?: 0 | 1;
}

export interface SelectProps<T extends string = string> {
  label?: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  /** Qué mostrar en el botón cuando no hay ninguna opción para elegir. */
  emptyMessage?: string;
}

/**
 * Selector tipo dropdown: un botón compacto que muestra lo elegido y, al
 * tocarlo, abre una hoja con TODAS las opciones — para cuentas y categorías,
 * donde una fila de chips se vuelve ilegible apenas hay más de un puñado
 * (y, en captura rápida, antes ni dejaba elegir una que no estuviera entre
 * las 6 más usadas). Con buscador cuando hay más de 6 opciones.
 */
export function Select<T extends string = string>({
  label,
  value,
  options,
  onChange,
  placeholder = "Elegí una opción",
  emptyMessage,
}: SelectProps<T>) {
  const { spacing, colors, radii, minTouchTarget, iconSize, stroke } =
    useTokens();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight(open);

  const selected = options.find((o) => o.value === value);
  const searchable = isSearchable(options.length);
  const hasChildren = options.some((o) => o.depth === 1);

  const filtered = useMemo(() => filterOptions(options, query), [options, query]);
  const sheet = sheetGeometry({
    windowHeight,
    insetTop: insets.top,
    insetBottom: insets.bottom,
    keyboardHeight,
    gutter: spacing[4],
    searchable,
  });

  function openSheet() {
    if (options.length === 0) return;
    // Sin buscador no hace falta teclado: si un campo del formulario lo tenía
    // abierto, se cierra para que no quede encima de la tarjeta.
    if (!searchable) Keyboard.dismiss();
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setQuery("");
  }

  const triggerLabel =
    selected?.label ??
    (options.length === 0 ? (emptyMessage ?? placeholder) : placeholder);

  return (
    <View style={{ gap: spacing[1] }}>
      {label ? (
        <Text variant="caption" color="secondary">
          {label}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}, ${triggerLabel}` : triggerLabel}
        onPress={openSheet}
        disabled={options.length === 0}
        style={({ pressed }) => ({
          minHeight: minTouchTarget,
          borderRadius: radii.sm,
          borderWidth: stroke.hairline,
          borderColor: colors.border.control,
          paddingHorizontal: spacing[3],
          backgroundColor: colors.bg.surface,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: pressed ? 0.7 : options.length === 0 ? 0.5 : 1,
        })}
      >
        <Text variant="body" color={selected ? "primary" : "tertiary"}>
          {triggerLabel}
        </Text>
        <Icon
          name="chevron-down-outline"
          size={iconSize.sm}
          color={colors.text.tertiary}
        />
      </Pressable>

      <Modal
        visible={open}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={close}
      >
        {/*
          Todos los dropdowns abren igual: una tarjeta anclada ARRIBA, cuyo alto
          recorta `sheetGeometry` para terminar antes del teclado (medido con
          `useKeyboardHeight`; sin medida, la mitad de la pantalla). Con buscador
          el alto es fijo y no solo `maxHeight`: así la lista (`flex: 1`) siempre
          tiene un alto definido y hace scroll. Sin buscador la tarjeta se ajusta
          al contenido, con el mismo tope. Las dos garantías tienen tests en
          `select-layout.test.ts`.
        */}
        <View
          style={{
            flex: 1,
            justifyContent: "flex-start",
            paddingTop: sheet.top,
            paddingHorizontal: spacing[4],
          }}
        >
          <Pressable
            accessibilityLabel="Cerrar"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: colors.scrim,
            }}
            onPress={close}
          />
          <View
            style={{
              ...sheet.sizeStyle,
              borderRadius: radii.lg,
              paddingBottom: spacing[2],
              backgroundColor: colors.bg.elevated,
              paddingTop: spacing[3],
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: spacing[4],
                paddingBottom: spacing[2],
              }}
            >
              <Text variant="title2">{label ?? "Elegí una opción"}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                onPress={close}
                style={{
                  minWidth: minTouchTarget,
                  minHeight: minTouchTarget,
                  alignItems: "flex-end",
                  justifyContent: "center",
                }}
              >
                <Icon
                  name="close"
                  size={iconSize.md}
                  color={colors.text.secondary}
                />
              </Pressable>
            </View>

            {searchable ? (
              <View
                style={{
                  paddingHorizontal: spacing[4],
                  paddingBottom: spacing[2],
                }}
              >
                <Input
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Buscar…"
                  autoFocus
                />
              </View>
            ) : null}

            <ScrollView
              style={{
                flex: searchable ? 1 : undefined,
                flexShrink: 1,
                paddingHorizontal: spacing[4],
              }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {filtered.length === 0 ? (
                <Text
                  variant="body"
                  color="secondary"
                  style={{ paddingVertical: spacing[4] }}
                >
                  Nada coincide con “{query}”.
                </Text>
              ) : (
                filtered.map((o, index) => (
                  <View
                    key={o.value}
                    style={{ paddingLeft: o.depth === 1 ? spacing[5] : 0 }}
                  >
                    <ListItem
                      title={o.label}
                      strong={o.depth === 0 && hasChildren}
                      trailing={
                        value === o.value ? (
                          <Icon
                            name="checkmark"
                            size={iconSize.md}
                            color={colors.accent.bg}
                          />
                        ) : undefined
                      }
                      chevron={false}
                      onPress={() => {
                        onChange(o.value);
                        close();
                      }}
                      last={index === filtered.length - 1}
                    />
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

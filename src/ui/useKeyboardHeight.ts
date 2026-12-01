import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

function currentKeyboardHeight(): number {
  return Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0;
}

/**
 * Alto del teclado mientras `enabled`; 0 si está cerrado o deshabilitado.
 *
 * Escucha durante toda la vida del componente (no solo con `enabled`): así, si
 * el teclado ya estaba abierto al habilitarse (un campo del formulario tenía el
 * foco), el valor ya está. En iOS se usan los eventos "will" para recortar
 * antes de que el teclado termine de subir; en Android solo existen los "did".
 */
export function useKeyboardHeight(enabled: boolean): number {
  const [height, setHeight] = useState(currentKeyboardHeight);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return enabled ? height : 0;
}

// Não inspeciona o valor digitado, o sistema operacional ou o tamanho da tela.
// Teclados virtuais/composição sem código físico não geram aviso.
export function capsLockAtivado(evento) {
  if (!evento.code || evento.code === "Unidentified" || evento.isComposing || evento.nativeEvent?.isComposing) return false;
  try {
    return typeof evento.getModifierState === "function" && evento.getModifierState("CapsLock") === true;
  } catch {
    return false;
  }
}

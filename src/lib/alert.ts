import { Alert as RNAlert, Platform, type AlertButton } from 'react-native';
/**
 * Alert, das auch in der Web-App funktioniert. React Native Web zeigt
 * Alert.alert nicht an, deshalb nutzen wir dort die Browser-Dialoge.
 */
function alert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') return RNAlert.alert(title, message, buttons);
  const text = [title, message].filter(Boolean).join('\n\n');
  const actions = (buttons ?? []).filter((b) => b.style !== 'cancel');
  const cancel = (buttons ?? []).find((b) => b.style === 'cancel');
  if (!buttons?.length || (actions.length === 1 && !cancel && buttons.length === 1)) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  if (actions.length === 1) {
    // Ja/Nein-Frage
    if (window.confirm(text)) actions[0].onPress?.();
    else cancel?.onPress?.();
    return;
  }
  // Mehrere Möglichkeiten: der Reihe nach fragen
  for (const b of actions) {
    if (window.confirm(`${text}\n\n→ ${b.text}?`)) return b.onPress?.();
  }
  cancel?.onPress?.();
}

export const Alert = { alert };

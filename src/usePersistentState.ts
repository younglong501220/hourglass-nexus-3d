import { useEffect, useState } from 'react';
import { readSave, writeSave, showSaveToast } from './saveGame';

// 和 useState 用法相同，但值會存在這台裝置的瀏覽器，重新整理或下次打開時自動接續。
// key 建議用「遊戲名-save-v1:欄位」的格式，方便一次清除整個遊戲的存檔。

let toastShown = false;

export function usePersistentState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const saved = readSave<{ v: T }>(key);
    if (saved && 'v' in saved) {
      if (!toastShown) { toastShown = true; showSaveToast('已讀取上次的進度'); }
      return saved.v;
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  useEffect(() => { writeSave(key, { v: value }); }, [key, value]);
  return [value, setValue] as const;
}

/** 清除某個前綴底下的所有存檔（例如 'storybook-realm-save-v1:'） */
export function clearSavesWithPrefix(prefix: string): void {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(prefix)).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

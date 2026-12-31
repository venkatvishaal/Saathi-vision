import type { Lang } from "@/contracts";
import { en, type TextKey } from "./en";
import { ta } from "./ta";

export type { TextKey };
export const texts: Record<Lang, Record<TextKey, string>> = { en, ta };
export const isTextKey = (k: string): k is TextKey => Object.hasOwn(en, k);

/** The line in her language, with {name} slots filled. A slot value that is itself a key is said in her language too. */
export function t(lang: Lang, key: TextKey, vars: Record<string, string | number> = {}): string {
  return texts[lang][key].replace(/\{(\w+)\}/g, (all, name: string) => {
    const v = vars[name];
    return v === undefined ? all : typeof v === "string" && isTextKey(v) ? texts[lang][v] : String(v);
  });
}

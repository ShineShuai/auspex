import { en, type MessageKey } from './en';
import { zh } from './zh';

export type Lang = 'zh' | 'en';
export type { MessageKey };

const messages: Record<Lang, Record<MessageKey, string>> = { zh, en };

export const t = (lang: Lang, key: MessageKey): string => messages[lang][key];

/** Replace `{name}` placeholders. */
export const fmt = (template: string, vars: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));

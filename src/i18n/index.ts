import { en, type MessageKey } from './en';
import { zh } from './zh';

export type Lang = 'zh' | 'en';
export type { MessageKey };

const messages: Record<Lang, Record<MessageKey, string>> = { zh, en };

export const t = (lang: Lang, key: MessageKey): string => messages[lang][key];

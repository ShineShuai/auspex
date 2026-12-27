import type { Plugin } from 'vite';

export const SW_FILE: string;
export interface BuildFile {
  path: string;
  bytes: Uint8Array;
}
export function readBuild(dir: string): BuildFile[];
export function buildServiceWorker(template: string, files: BuildFile[]): string;
export function serviceWorker(): Plugin;

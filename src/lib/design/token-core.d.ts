export type CssVars = Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDoc = any;
export const REQUIRED_COLORS: string[];
export function colorVar(name: string): string;
export function shadowVar(name: string): string;
export function gradientVar(name: string): string;
export function gradientToCss(doc: AnyDoc, def: unknown, mode: "light" | "dark"): string;
export function resolveValue(doc: AnyDoc, value: unknown): unknown;
export function modeValue(doc: AnyDoc, value: unknown, mode: "light" | "dark"): string;
export function docToCssVars(doc: AnyDoc): { light: CssVars; dark: CssVars };
export function renderCss(doc: AnyDoc): string;
export function tailwindExtend(doc: AnyDoc): Record<string, Record<string, string>>;
export function renderTs(doc: AnyDoc): string;
export function renderTokenTables(doc: AnyDoc): string;

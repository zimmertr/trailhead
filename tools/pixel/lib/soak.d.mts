// The types of soak.mjs, for the browser suite's soak.spec.ts.
import type { Page } from '@playwright/test'

export type SoakResult = { name: string; minutes: number; sim?: number; frames?: number; heap?: [number, number]; found: string[]; errors: string[] }
export declare const CASES: string[]
export declare const MINUTE: number
export declare function soak(page: Page, origin: string, name: string, mins?: number, opts?: { ignore?: RegExp[] }): Promise<SoakResult>

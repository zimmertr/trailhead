// The types of soak.mjs, for the browser suite's soak.spec.ts.
import type { Page } from '@playwright/test'

// most: the most animals one check saw. before: for the crowd, the animals the map had before the crowd was put on
// it (-1 for every other case). rules: how many checks asked the map's rules. All three are missing when the page
// never became ready.
export type SoakResult = { name: string; minutes: number; sim?: number; frames?: number; heap?: [number, number]; most?: number; before?: number; rules?: number; found: string[]; errors: string[] }
export declare const CASES: string[]
export declare const MINUTE: number
export declare function soak(page: Page, origin: string, name: string, mins?: number, opts?: { ignore?: RegExp[] }): Promise<SoakResult>

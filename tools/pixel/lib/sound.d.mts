// The types of sound.mjs, for the browser suite's sound.spec.ts.
import type { Page } from '@playwright/test'

export type Loudness = { I: number; M: number; peak: number }
export type Measured = { tunes: string[]; sets: string[]; music: Loudness[][]; fx: Record<string, Loudness[]>; amb: Record<string, Loudness>; rain: Loudness; pile: (Loudness & { tune: string; bed: string; fx: string[] })[] }
export declare const PAGE: { path: string; body: string }
export declare const AMB: string[]
export declare function measure(page: Page, origin: string): Promise<Measured>
export declare function balance(out: Measured): { bad: string[]; mean: number; spread: number; fxSpread: number; pilePeak: number }

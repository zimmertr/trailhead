// The types of sound.mjs, for the browser suite's sound.spec.ts.
import type { Page } from '@playwright/test'

export type Loudness = { I: number; M: number; peak: number }
export type Ears = { left: number; right: number; mono: number }
export type Measured = { tunes: string[]; sets: string[]; music: Loudness[][]; fx: Record<string, Loudness[]>; place: Record<string, Record<string, Ears>>; run: { tune?: { name: string; alone: Loudness } } & Record<string, { alone: Loudness; over?: Loudness; name?: string }>; amb: Record<string, Loudness>; sky: Record<string, { amb: string; alone: Loudness; over: Loudness }>; pile: (Loudness & { tune: string; bed: string; sky: string; fx: string[] })[] }
export declare const PAGE: { path: string; body: string }
export declare const AMB: string[]
export declare const SKY: Record<string, string>
export declare function measure(page: Page, origin: string): Promise<Measured>
export declare function balance(out: Measured): { bad: string[]; mean: number; spread: number; fxSpread: number; pilePeak: number }

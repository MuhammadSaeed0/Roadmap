import { CURRENT_DESIGN, ConceptId, DesignConfig } from './design.model';

/**
 * The three redesign concepts as starting points. Loaded on demand: only the owner's previews and the design
 * studio need them; a published design arrives in index.html already complete.
 */

/** A: a study notebook. Paper and ink, a reading column, quiet chrome. */
const EDITORIAL: DesignConfig = {
  ...CURRENT_DESIGN, concept: 'editorial', font: 'serif-headings', radius: 6, density: 'airy', shadow: 'none', skins: false,
  hero: 'editorial', dashboard: 'focus', topic: 'reading',
  sections: (['steps', 'features', 'facts', 'audience', 'tracks', 'final'] as const).map(id => ({ id, visible: true })),
  light: {
    bg: '#f7f5f0', surface: '#fffdf9', 'surface-2': '#f1ede4', 'surface-3': '#e8e2d6', border: '#e4ddcf', 'border-strong': '#cfc6b4',
    text: '#1d1b17', 'text-2': '#45413a', muted: '#68635a', accent: '#1f4e79', 'accent-hover': '#173c5e', 'accent-soft': '#e6edf4',
    'accent-text': '#1f4e79', 'on-accent': '#ffffff',
  },
  dark: {
    bg: '#14130f', surface: '#1c1a15', 'surface-2': '#23211b', 'surface-3': '#2c2922', border: '#2f2c25', 'border-strong': '#423e34',
    text: '#ede8dc', 'text-2': '#c9c2b2', muted: '#a0998c', accent: '#8fb4d9', 'accent-hover': '#a9c7e6', 'accent-soft': '#1f2a35',
    'accent-text': '#a9c7e6', 'on-accent': '#10161d',
  },
};

/** B: a developer's instrument. Graphite, one signal green, mono figures, a compact rail. */
const INSTRUMENT: DesignConfig = {
  ...CURRENT_DESIGN, concept: 'instrument', font: 'mono-figures', radius: 8, density: 'compact', shadow: 'none', skins: false,
  nav: 'rail', hero: 'code', dashboard: 'grid', topic: 'split',
  light: {
    bg: '#f5f6f7', surface: '#ffffff', 'surface-2': '#f0f1f3', 'surface-3': '#e5e7ea', border: '#e1e3e6', 'border-strong': '#c9cdd2',
    text: '#111315', 'text-2': '#3b4046', muted: '#5c636b', accent: '#0d7a5d', 'accent-hover': '#0a6650', 'accent-soft': '#e3f3ee',
    'accent-text': '#0a6650', 'on-accent': '#ffffff',
  },
  dark: {
    bg: '#0d0f11', surface: '#14171a', 'surface-2': '#1a1e22', 'surface-3': '#22272c', border: '#252a30', 'border-strong': '#343b43',
    text: '#e8eaed', 'text-2': '#b9bec5', muted: '#8d949d', accent: '#3ddc97', 'accent-hover': '#6be5b0', 'accent-soft': '#12271e',
    'accent-text': '#6be5b0', 'on-accent': '#06140e',
  },
};

/** C: the journey. A route line through every page, stops for phases, one warm signal colour. */
const JOURNEY: DesignConfig = {
  ...CURRENT_DESIGN, concept: 'journey', radius: 14, skins: false, nav: 'sidebar', hero: 'map', dashboard: 'timeline',
  sections: (['facts', 'steps', 'audience', 'features', 'tracks', 'final'] as const).map(id => ({ id, visible: true })),
  light: {
    bg: '#f7f7f4', surface: '#ffffff', 'surface-2': '#f0f1ec', 'surface-3': '#e5e7df', border: '#e3e5dc', 'border-strong': '#cbcfc2',
    text: '#14181f', 'text-2': '#3c4350', muted: '#5e6573', accent: '#c2410c', 'accent-hover': '#9a3412', 'accent-soft': '#fdf0e8',
    'accent-text': '#a8380a', 'on-accent': '#ffffff',
  },
  dark: {
    bg: '#0f1115', surface: '#161a20', 'surface-2': '#1c2129', 'surface-3': '#252b35', border: '#272d37', 'border-strong': '#38404d',
    text: '#eceef2', 'text-2': '#bfc5cf', muted: '#8f97a5', accent: '#fb8a4c', 'accent-hover': '#fda574', 'accent-soft': '#2b1d15',
    'accent-text': '#fda574', 'on-accent': '#1a0d05',
  },
};

export const CONCEPTS: Readonly<Record<ConceptId, DesignConfig>> = {
  current: CURRENT_DESIGN, editorial: EDITORIAL, instrument: INSTRUMENT, journey: JOURNEY,
};


import type { WorldId } from '@/games/ids';
import type { AmbientId, MusicId } from '@/lib/audio/types';

export interface WorldDef {
  readonly id: WorldId;
  readonly music: MusicId;
  readonly ambient: AmbientId;
  readonly character: 'Jeje' | 'Pipi' | 'Lulu' | 'Kuku';
  readonly palette: {
    readonly sky: string;
    readonly hillFar: string;
    readonly ground: string;
    readonly groundDark: string;
    readonly accent: string;
  };
  /** Curated Home/Result GameCard surface tokens, distinct from PageBackdrop sky & white shell. */
  readonly card: {
    readonly stage: string;
    readonly stageBorder: string;
    readonly border: string;
    readonly ledge: string;
  };
}

export const WORLDS: Record<WorldId, WorldDef> = {
  angka: {
    id: 'angka',
    music: 'world-angka',
    ambient: 'meadow',
    character: 'Jeje',
    palette: {
      sky: '#CDEFFF',
      hillFar: '#9FE0C4',
      ground: '#3DBE7A',
      groundDark: '#2FA866',
      accent: '#0A8FD6',
    },
    card: {
      stage: '#D5F3E3',
      stageBorder: '#AEE4C7',
      border: '#B7E4CE',
      ledge: '#86CFA9',
    },
  },
  huruf: {
    id: 'huruf',
    music: 'world-huruf',
    ambient: 'breeze',
    character: 'Pipi',
    palette: {
      sky: '#FFF0F6',
      hillFar: '#FFC2DC',
      ground: '#F48FB8',
      groundDark: '#E8769F',
      accent: '#E8458B',
    },
    card: {
      stage: '#FFE0EE',
      stageBorder: '#F7B9D5',
      border: '#F5C4DA',
      ledge: '#E89EC0',
    },
  },
  hijaiyyah: {
    id: 'hijaiyyah',
    music: 'world-hijaiyyah',
    ambient: 'night',
    character: 'Lulu',
    palette: {
      sky: '#DCE6FF',
      hillFar: '#A9B8F5',
      ground: '#6C7FD8',
      groundDark: '#5A6CC4',
      accent: '#FFE29A',
    },
    card: {
      stage: '#E3DDFF',
      stageBorder: '#C4B8F7',
      border: '#C9C0F2',
      ledge: '#A397E0',
    },
  },
  memori: {
    id: 'memori',
    music: 'world-memori',
    ambient: 'waves',
    character: 'Kuku',
    palette: {
      sky: '#FFF3DD',
      hillFar: '#7FD3FF',
      ground: '#F2B36F',
      groundDark: '#E3A15A',
      accent: '#3DBE7A',
    },
    card: {
      stage: '#FFEAC7',
      stageBorder: '#F5CE90',
      border: '#F2D3A0',
      ledge: '#E0B16B',
    },
  },
} as const;

import type { HijaiyyahId } from '@/content/hijaiyyah';
import type { Glyph } from './types';

const bowl = {
  points: [[85, 45], [86, 53], [83, 62], [76, 68], [65, 70], [50, 70], [34, 70], [24, 68], [17, 62], [14, 54], [15, 48]],
} as const;

// Right-to-left isolated forms; dots (nuqthah) are dot: true strokes last, right-to-left.
export const HIJAIYYAH_GLYPHS: Record<HijaiyyahId, Glyph> = {
  alif: { id: 'alif', strokes: [{ points: [[52, 16], [52, 84]] }] },
  ba: {
    id: 'ba',
    strokes: [
      bowl,
      { points: [[50, 86]], dot: true },
    ],
  },
  ta: {
    id: 'ta',
    strokes: [
      bowl,
      { points: [[58, 34]], dot: true },
      { points: [[42, 34]], dot: true },
    ],
  },
  tsa: {
    id: 'tsa',
    strokes: [
      bowl,
      { points: [[60, 36]], dot: true },
      { points: [[40, 36]], dot: true },
      { points: [[50, 22]], dot: true },
    ],
  },
  jim: {
    id: 'jim',
    strokes: [
      { points: [[32, 30], [56, 26], [76, 30], [52, 48], [36, 64], [44, 80], [66, 84], [80, 74]] },
      { points: [[56, 62]], dot: true },
    ],
  },
  hha: {
    id: 'hha',
    strokes: [
      { points: [[32, 30], [56, 26], [76, 30], [52, 48], [36, 64], [44, 80], [66, 84], [80, 74]] },
    ],
  },
  kha: {
    id: 'kha',
    strokes: [
      { points: [[32, 34], [56, 30], [76, 34], [52, 52], [36, 66], [44, 82], [66, 86], [80, 76]] },
      { points: [[56, 18]], dot: true },
    ],
  },
  dal: {
    id: 'dal',
    strokes: [{ points: [[44, 30], [66, 46], [68, 64], [48, 72], [28, 70]] }],
  },
  dzal: {
    id: 'dzal',
    strokes: [
      { points: [[44, 34], [66, 50], [68, 68], [48, 76], [28, 74]] },
      { points: [[56, 20]], dot: true },
    ],
  },
  ra: {
    id: 'ra',
    strokes: [{ points: [[64, 30], [68, 52], [58, 72], [38, 82], [22, 82]] }],
  },
  zai: {
    id: 'zai',
    strokes: [
      { points: [[64, 34], [68, 56], [58, 74], [38, 84], [22, 84]] },
      { points: [[62, 18]], dot: true },
    ],
  },
  sin: {
    id: 'sin',
    strokes: [
      { points: [[86, 40], [82, 56], [70, 56], [68, 42], [64, 56], [52, 56], [50, 42], [46, 66], [34, 80], [18, 74], [14, 56]] },
    ],
  },
  syin: {
    id: 'syin',
    strokes: [
      { points: [[86, 44], [82, 60], [70, 60], [68, 46], [64, 60], [52, 60], [50, 46], [46, 70], [34, 82], [18, 76], [14, 58]] },
      { points: [[74, 30]], dot: true },
      { points: [[58, 30]], dot: true },
      { points: [[66, 18]], dot: true },
    ],
  },
  shad: {
    id: 'shad',
    strokes: [
      { points: [[52, 56], [68, 38], [84, 42], [86, 56], [66, 60], [48, 56], [44, 72], [30, 82], [16, 72], [16, 54]] },
    ],
  },
  dhad: {
    id: 'dhad',
    strokes: [
      { points: [[52, 58], [68, 40], [84, 44], [86, 58], [66, 62], [48, 58], [44, 74], [30, 84], [16, 74], [16, 56]] },
      { points: [[70, 24]], dot: true },
    ],
  },
  tha: {
    id: 'tha',
    strokes: [
      { points: [[28, 66], [56, 46], [78, 50], [80, 66], [54, 70], [20, 70]] },
      { points: [[44, 18], [44, 66]] },
    ],
  },
  zha: {
    id: 'zha',
    strokes: [
      { points: [[28, 66], [56, 46], [78, 50], [80, 66], [54, 70], [20, 70]] },
      { points: [[44, 18], [44, 66]] },
      { points: [[66, 30]], dot: true },
    ],
  },
  ain: {
    id: 'ain',
    strokes: [
      { points: [[68, 26], [50, 22], [40, 34], [52, 46], [70, 44], [44, 56], [34, 72], [48, 86], [74, 82]] },
    ],
  },
  ghain: {
    id: 'ghain',
    strokes: [
      { points: [[68, 30], [50, 26], [40, 38], [52, 50], [70, 48], [44, 60], [34, 74], [48, 86], [74, 82]] },
      { points: [[54, 14]], dot: true },
    ],
  },
  fa: {
    id: 'fa',
    strokes: [
      {
        curve: true,
        points: [[68, 55], [62, 50], [63, 41], [70, 36], [77, 40], [77, 49], [72, 55], [62, 60], [46, 62], [30, 61], [20, 56], [17, 47]],
      },
      { points: [[70, 24]], dot: true },
    ],
  },
  qaf: {
    id: 'qaf',
    strokes: [
      {
        curve: true,
        points: [[60, 50], [53, 44], [54, 35], [62, 30], [70, 34], [71, 43], [67, 50], [71, 60], [69, 72], [59, 82], [44, 86], [30, 82], [22, 71], [23, 59]],
      },
      { points: [[68, 18]], dot: true },
      { points: [[55, 18]], dot: true },
    ],
  },
  kaf: {
    id: 'kaf',
    strokes: [
      { points: [[74, 18], [74, 66], [52, 74], [24, 72], [18, 62]] },
      { points: [[56, 36], [44, 44], [54, 50], [42, 56]] },
    ],
  },
  lam: {
    id: 'lam',
    strokes: [{ points: [[68, 16], [68, 66], [56, 82], [36, 82], [26, 68], [26, 56]] }],
  },
  mim: {
    id: 'mim',
    strokes: [
      {
        curve: true,
        points: [[60, 50], [52, 46], [52, 37], [59, 31], [67, 35], [68, 44], [61, 51], [50, 55], [42, 63], [40, 75], [40, 88]],
      },
    ],
  },
  nun: {
    id: 'nun',
    strokes: [
      {
        curve: true,
        points: [[76, 46], [77, 58], [72, 70], [61, 79], [46, 82], [32, 77], [23, 67], [22, 55]],
      },
      { points: [[50, 42]], dot: true },
    ],
  },
  waw: {
    id: 'waw',
    strokes: [
      {
        curve: true,
        points: [[57, 48], [50, 42], [51, 33], [58, 28], [66, 32], [67, 41], [63, 48], [65, 58], [61, 70], [51, 79], [38, 84], [26, 84]],
      },
    ],
  },
  haa: {
    id: 'haa',
    strokes: [
      {
        curve: true,
        points: [[50, 26], [62, 30], [69, 42], [69, 58], [62, 72], [50, 77], [38, 72], [31, 58], [31, 42], [38, 30], [50, 26]],
      },
    ],
  },
  ya: {
    id: 'ya',
    strokes: [
      {
        curve: true,
        points: [[68, 30], [58, 29], [51, 35], [54, 43], [65, 49], [71, 58], [66, 69], [52, 77], [35, 78], [23, 71], [20, 60]],
      },
      { points: [[54, 89]], dot: true },
      { points: [[40, 89]], dot: true },
    ],
  },
};

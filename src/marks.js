// Shared by the page and tools/plan.mjs: the set presets the writer may use, and their named marks.
// A mark is [x, z] on the ground (metres). The action line runs along x at z ≈ 0; the camera looks from +z.
export const PRESETS = ['station', 'street', 'forest', 'interior', 'shore'];
export const TIMES = ['night', 'dusk', 'dawn', 'day'];
export const WEATHER = ['clear', 'fog', 'rain', 'snow'];
export const SHOTS = ['establish', 'two_shot', 'close', 'track', 'reveal', 'orbit', 'overhead'];
export const POSE_NAMES = ['idle', 'point', 'surprised', 'sad', 'kneel', 'holdup', 'think', 'lookup', 'sit'];
export const LIGHT_TARGETS = ['lamps', 'window', 'landmark', 'lantern', 'all'];
export const LIGHT_TO = ['on', 'off', 'flicker'];
export const SFX = ['door', 'bell', 'thunder', 'steps', 'train', 'wind', 'chime', 'crash', 'heartbeat', 'whoosh', 'creak', 'splash'];

// 9:16 frames are narrow: left/right sit 2.8 m apart so a two-shot holds both
const COMMON = { left: [-1.4, .7], center: [0, .8], right: [1.4, .7], front: [0, 2.0], 'front-left': [-1.2, 1.8], 'front-right': [1.2, 1.8], 'far-left': [-4.5, .4], 'far-right': [4.5, .4] };
export const MARKS = {
  station: { ...COMMON, back: [-1, -2.4], door: [-2, -3.2], bench: [2.6, -2.2], landmark: [7, -3] },
  street: { ...COMMON, back: [0, -2.2], door: [-6.4, -3.7], bench: [3.5, -2.6], landmark: [0, -3.2] },
  forest: { ...COMMON, back: [0, -2.2], door: [-4, -2.6], bench: [3, -2], landmark: [0, -3.6] },
  interior: { ...COMMON, front: [0, 1.6], 'front-left': [-1.2, 1.4], 'front-right': [1.2, 1.4], 'far-left': [-4.5, .2], 'far-right': [4.5, .2], back: [0, -2.4], door: [5.4, -3.1], bench: [2.2, -.6], landmark: [-4.3, -3.2] },
  shore: { ...COMMON, back: [0, -2.4], door: [6, -4.4], bench: [3.2, 3.6], landmark: [-8, -5] },
};
// Height (m) the camera aims at for the landmark of each preset, and for a person
export const LANDMARK_Y = { station: 5.2, street: 1.6, forest: 1.2, interior: 1.2, shore: 7.5 };
export const markPos = (preset, m) => Array.isArray(m) ? m : (MARKS[preset] || MARKS.street)[m] || [0, .8];

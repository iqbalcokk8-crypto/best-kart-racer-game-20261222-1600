// BRINEWAKE GRAND PRIX — content data.
// Every number in the title is counted from these tables at runtime:
// 20 circuits x 2 directions = 40 layouts, 16 karts, 16 drivers,
// 160 named corners (8 per circuit), 6 cups / 24 rounds, 72 medals,
// 8 items, 6 surfaces, 6 weathers, 4 modes, 8-kart grid.

export const SURFACES = [
  { id: 'asphalt', name: 'Harbour Asphalt', grip: 1.00, drag: 0.00 },
  { id: 'planks', name: 'Boardwalk Planks', grip: 0.92, drag: 0.02 },
  { id: 'wetstone', name: 'Wet Quay Stone', grip: 0.84, drag: 0.01 },
  { id: 'sand', name: 'Packed Beach Sand', grip: 0.88, drag: 0.07 },
  { id: 'coral', name: 'Coral Gravel', grip: 0.90, drag: 0.04 },
  { id: 'basalt', name: 'Volcanic Basalt', grip: 0.96, drag: 0.00 },
];

export const WEATHERS = [
  { id: 'clear', name: 'Clear Trade Wind', grip: 1.00, view: 1.00 },
  { id: 'sunset', name: 'Amber Sunset', grip: 1.00, view: 0.96 },
  { id: 'rain', name: 'Squall Rain', grip: 0.86, view: 0.88 },
  { id: 'fog', name: 'Harbour Fog', grip: 0.97, view: 0.62 },
  { id: 'night', name: 'Lantern Night', grip: 0.99, view: 0.80 },
  { id: 'storm', name: 'Stormbell Gale', grip: 0.82, view: 0.84 },
];

// theme: sky top/bottom, sea, ground light/dark, road, kerb, accent, prop kind
const T = (skyA, skyB, sea, gA, gB, road, kerb, accent, prop) =>
  ({ skyA, skyB, sea, gA, gB, road, kerb, accent, prop });

// 20 circuits. shape: 8 corner curves (-5 hard left .. +5 hard right),
// hills: 8 corner rises. Each circuit races both ways = 40 layouts.
export const CIRCUITS = [
  { name: 'Coral Crown', place: 'Tropical harbour', surface: 0, weather: 0, seed: 11,
    shape: [2, -3, 4, -2, 3, -4, 2, -2], hills: [0, 1, 0, 2, 0, 1, 0, 0],
    theme: T('#2e9be6', '#bfe9ff', '#17b6c9', '#f2d492', '#e8c87e', '#5b5f6e', '#ff5a5a', '#ff8c42', 'palm') },
  { name: 'Saltglass Run', place: 'Glass-sand beach', surface: 3, weather: 0, seed: 23,
    shape: [-2, 3, -4, 2, -3, 4, -2, 3], hills: [1, 0, 1, 0, 2, 0, 1, 0],
    theme: T('#37b6e8', '#d8f6ff', '#22c3d6', '#f7e3ac', '#eed391', '#8a7a5c', '#ffffff', '#ff6b9d', 'umbrella') },
  { name: 'Lantern Quay', place: 'Night port town', surface: 1, weather: 4, seed: 37,
    shape: [3, 3, -2, -4, 2, 4, -3, -2], hills: [0, 0, 1, 1, 0, 0, 2, 0],
    theme: T('#141b3d', '#3a2a5e', '#123a5e', '#3d4a63', '#33405a', '#4a4258', '#ffd166', '#ffd166', 'lantern') },
  { name: 'Driftwood Bay', place: 'Wreck-strewn bay', surface: 3, weather: 1, seed: 41,
    shape: [-3, -2, 4, 3, -4, -2, 3, 2], hills: [0, 2, 0, 1, 0, 1, 0, 1],
    theme: T('#7a4a9e', '#ffb36b', '#2a7fa8', '#e8b07d', '#d99a63', '#6e5a4a', '#fff3e0', '#ff7847', 'wreck') },
  { name: 'Stormbell Cliffs', place: 'Gale cliffs', surface: 2, weather: 5, seed: 53,
    shape: [4, -4, 5, -3, 4, -5, 3, -3], hills: [2, 0, 3, 0, 2, 0, 2, 0],
    theme: T('#46586e', '#93a7ba', '#2e5a74', '#6d7f6a', '#5d705c', '#4c525c', '#e8eef4', '#ffd23f', 'bell') },
  { name: 'Bluefin Crossing', place: 'Sea bridge', surface: 0, weather: 0, seed: 67,
    shape: [2, 2, -3, 3, -2, -2, 4, -3], hills: [1, 2, 1, 2, 1, 2, 1, 0],
    theme: T('#1f8fe0', '#aee3ff', '#0f9bb5', '#7fc8a9', '#6cb894', '#565b68', '#ffffff', '#2ec4b6', 'buoy') },
  { name: 'Sunken Market', place: 'Canal city', surface: 2, weather: 2, seed: 71,
    shape: [-4, 2, 2, -3, 5, -2, -4, 3], hills: [0, 1, 0, 1, 0, 2, 0, 1],
    theme: T('#5e7d8c', '#c4d6da', '#3d7d8c', '#8c9a7d', '#7a8a6d', '#5a5a52', '#ffb703', '#fb8500', 'stall') },
  { name: 'Seagrass Speedway', place: 'Lagoon flats', surface: 4, weather: 0, seed: 83,
    shape: [3, -2, -2, 4, -3, 3, 2, -4], hills: [0, 0, 2, 0, 1, 0, 0, 2],
    theme: T('#2ea8d8', '#c8f2e8', '#18bfae', '#a8d88c', '#92c474', '#7d7461', '#ffffff', '#06d6a0', 'reed') },
  { name: 'Ember Lighthouse', place: 'Volcanic point', surface: 5, weather: 1, seed: 97,
    shape: [-5, 3, -3, 4, -2, 5, -4, 2], hills: [3, 0, 2, 0, 1, 0, 3, 0],
    theme: T('#4a2a5e', '#ff9a5c', '#274b73', '#5e4a42', '#4e3d36', '#3d3d47', '#ff6b35', '#ff6b35', 'lighthouse') },
  { name: 'Pearlwind Pass', place: 'Coastal mountains', surface: 0, weather: 3, seed: 103,
    shape: [5, -3, 4, -5, 3, -4, 5, -2], hills: [3, 1, 3, 1, 2, 0, 3, 1],
    theme: T('#8aa8b8', '#e2ecef', '#5e8ca3', '#7d9a7a', '#6a8768', '#555a63', '#ffffff', '#e63946', 'pine') },
  { name: 'Moonwake Harbor', place: 'Moonlit harbour', surface: 1, weather: 4, seed: 109,
    shape: [-2, -3, 3, 4, -4, 2, 3, -3], hills: [0, 1, 0, 1, 0, 2, 0, 1],
    theme: T('#101736', '#2e3a6e', '#14365e', '#42506e', '#37455f', '#48445e', '#a8e6ff', '#a8e6ff', 'lantern') },
  { name: 'Tidal Crown', place: 'Grand final atoll', surface: 4, weather: 1, seed: 127,
    shape: [4, 4, -5, 3, -4, -3, 5, -4], hills: [1, 2, 0, 2, 0, 1, 2, 0],
    theme: T('#6e3a8c', '#ffc46b', '#1a8ca8', '#f0c98c', '#e2b574', '#5c5468', '#ffe66d', '#ffe66d', 'arch') },
  { name: 'Kelpforest Loop', place: 'Kelp shallows', surface: 4, weather: 3, seed: 131,
    shape: [-3, 4, -2, -2, 4, -3, 2, 3], hills: [1, 0, 1, 2, 0, 1, 0, 0],
    theme: T('#7db8a8', '#dff2e4', '#2a9d8f', '#9ac48c', '#84ae74', '#6b6a58', '#f4f1de', '#e9c46a', 'reed') },
  { name: 'Gullcry Docks', place: 'Fishing docks', surface: 1, weather: 0, seed: 139,
    shape: [2, -4, 3, 3, -3, -4, 2, 4], hills: [0, 1, 0, 0, 2, 0, 1, 0],
    theme: T('#2f9fd8', '#c2ecff', '#1595b8', '#c9b18c', '#b89c74', '#66584a', '#ffffff', '#ef476f', 'crate') },
  { name: 'Amber Reef', place: 'Reef causeway', surface: 3, weather: 1, seed: 149,
    shape: [-4, -3, 2, 5, -3, 2, -2, 4], hills: [0, 0, 2, 0, 1, 0, 2, 0],
    theme: T('#8c4a7d', '#ffb98a', '#1f7fa3', '#f2c184', '#e5ab6d', '#7a6650', '#fff3e0', '#ffd166', 'coral') },
  { name: 'Foghorn Point', place: 'Foggy headland', surface: 2, weather: 3, seed: 157,
    shape: [3, 5, -4, 2, -5, 3, 4, -3], hills: [2, 1, 0, 2, 0, 2, 1, 0],
    theme: T('#93a9b5', '#e6edef', '#62879b', '#7f967f', '#6d846d', '#52565e', '#ffffff', '#f77f00', 'lighthouse') },
  { name: 'Cinder Shoals', place: 'Ash shoals', surface: 5, weather: 5, seed: 163,
    shape: [-5, -4, 4, -3, 5, 2, -4, -2], hills: [2, 0, 1, 0, 3, 1, 0, 2],
    theme: T('#3d4457', '#8c7d8c', '#2c4a63', '#65544c', '#55463f', '#403f47', '#ff8c42', '#ff8c42', 'rock') },
  { name: 'Verdigris Quay', place: 'Copper-roof port', surface: 0, weather: 2, seed: 167,
    shape: [4, -2, -4, 3, 2, -5, 3, 3], hills: [1, 0, 1, 0, 2, 0, 1, 0],
    theme: T('#5e8494', '#c8dde2', '#33748c', '#7d9a8c', '#6a8778', '#54565c', '#ffd166', '#2ec4b6', 'stall') },
  { name: 'Saffron Strand', place: 'Saffron beach', surface: 3, weather: 0, seed: 173,
    shape: [-2, 5, -3, -4, 3, 4, -2, -3], hills: [0, 1, 0, 1, 0, 0, 2, 0],
    theme: T('#35aede', '#d2f4ff', '#1db3c9', '#f7dc9c', '#ecca7e', '#8a7a5c', '#ffffff', '#f15bb5', 'umbrella') },
  { name: 'Abyssal Gate', place: 'Deep-water gate', surface: 5, weather: 4, seed: 179,
    shape: [5, 3, -5, -4, 4, -3, -5, 4], hills: [2, 1, 0, 2, 1, 0, 3, 0],
    theme: T('#0d1230', '#24356e', '#0f2f52', '#3a4663', '#303c54', '#423e54', '#7df9ff', '#7df9ff', 'arch') },
];

// 160 named corners: 8 per circuit, generated from coastal word banks so
// every name is unique and shown on trackside boards + the HUD.
const CORNER_A = ['Brine', 'Gull', 'Anchor', 'Lantern', 'Coral', 'Salt', 'Tide', 'Pearl',
  'Storm', 'Kelp', 'Amber', 'Fog', 'Ember', 'Moon', 'Drift', 'Harbour',
  'Seaglass', 'Windward', 'Leeward', 'Breakwater'];
const CORNER_B = ['Hook', 'Elbow', 'Sweep', 'Kink', 'Hairpin', 'Chicane', 'Crescent', 'Switchback'];
CIRCUITS.forEach((c, i) => {
  c.corners = c.shape.map((curve, j) => ({
    name: CORNER_A[(i * 8 + j) % 20] + ' ' + CORNER_B[Math.floor((i * 8 + j) / 20)],
    curve, hill: c.hills[j],
  }));
});

// 16 karts in 4 handling classes; stats 1..10 drive real physics.
export const KARTS = [
  ['Brine Dart', 'Speed', '#ff5a5a', 10, 7, 6, 6], ['Gale Runner', 'Speed', '#ff8c42', 10, 8, 5, 5],
  ['Saffron Bolt', 'Speed', '#ffd23f', 9, 8, 6, 6], ['Abyss Arrow', 'Speed', '#4361ee', 10, 6, 6, 7],
  ['Wake Dancer', 'Drift', '#06d6a0', 7, 8, 6, 10], ['Ribbon Fox', 'Drift', '#f15bb5', 8, 8, 5, 10],
  ['Tide Slider', 'Drift', '#00b4d8', 7, 9, 6, 9], ['Moon Skipper', 'Drift', '#9d4edd', 8, 7, 6, 10],
  ['Anchor Grip', 'Grip', '#2a9d8f', 7, 7, 10, 5], ['Basalt Ox', 'Grip', '#6d6875', 8, 6, 10, 4],
  ['Quay Mule', 'Grip', '#b5838d', 7, 8, 9, 5], ['Coral Clamp', 'Grip', '#e76f51', 8, 7, 10, 5],
  ['Harbour Hero', 'Balanced', '#118ab2', 8, 8, 8, 8], ['Lantern Cub', 'Balanced', '#ffb703', 8, 9, 7, 8],
  ['Pearl Pony', 'Balanced', '#ef476f', 9, 7, 8, 7], ['Verdigris Bee', 'Balanced', '#43aa8b', 7, 9, 8, 8],
].map(([name, cls, color, spd, acc, grip, drift], i) =>
  ({ id: i, name, cls, color, spd, acc, grip, drift }));

// 16 drivers; trait bonuses feed AI pace / player recovery.
export const DRIVERS = [
  ['Mira Salt', 'Comeback heart', '#ffd6a5'], ['Jonah Reef', 'Late braker', '#caffbf'],
  ['Pia Lantern', 'Gate reader', '#9bf6ff'], ['Tomas Gale', 'Storm chaser', '#ffc6ff'],
  ['Ines Coral', 'Apex surgeon', '#fdffb6'], ['Rudi Anchor', 'Never spins', '#a0c4ff'],
  ['Sana Pearl', 'Pearl hunter', '#ffadad'], ['Felix Fog', 'Fog whisperer', '#dee2e6'],
  ['Lara Ember', 'Boost hoarder', '#ffb4a2'], ['Owen Kelp', 'Drift poet', '#b9fbc0'],
  ['Nadia Storm', 'Rain dancer', '#a2d2ff'], ['Kito Moon', 'Night owl', '#cdb4db'],
  ['Alba Saffron', 'Grid rocket', '#ffe5d9'], ['Bram Basalt', 'Wall of stone', '#d6ccc2'],
  ['Yuki Seaglass', 'Ribbon cutter', '#caf0f8'], ['Dario Abyss', 'Deep diver', '#90e0ef'],
].map(([name, trait, skin], i) => ({ id: i, name, trait, skin, pace: 0.90 + (i % 8) * 0.016 }));

// 8 pickup items, all with real effects.
export const ITEMS = [
  { id: 'gale', name: 'Gale Burst', icon: '≋', desc: 'Instant boost' },
  { id: 'bubble', name: 'Bubble Guard', icon: '◯', desc: 'Shield 6s' },
  { id: 'magnet', name: 'Tide Magnet', icon: '◎', desc: 'Pulls pearls in' },
  { id: 'buoy', name: 'Decoy Buoy', icon: '⚓', desc: 'Drops a hazard' },
  { id: 'anchor', name: 'Anchor Snare', icon: '⬇', desc: 'Slows kart ahead' },
  { id: 'lantern', name: 'Lantern Flare', icon: '✦', desc: 'Dazzles rivals' },
  { id: 'spring', name: 'Coral Spring', icon: '⤒', desc: 'Hop + boost' },
  { id: 'whirl', name: 'Whirlpool', icon: '↻', desc: 'Spins nearest rival' },
];

// 6 cups x 4 rounds = 24 rounds (final cup re-runs 4 circuits reversed).
export const CUPS = [
  { name: 'Harbour Cup', rounds: [0, 13, 5, 18], reverse: false },
  { name: 'Lantern Cup', rounds: [2, 10, 6, 17], reverse: false },
  { name: 'Storm Cup', rounds: [4, 16, 9, 15], reverse: false },
  { name: 'Reef Cup', rounds: [7, 12, 14, 1], reverse: false },
  { name: 'Ember Cup', rounds: [8, 3, 19, 11], reverse: false },
  { name: 'Tidal Crown Cup', rounds: [11, 4, 8, 19], reverse: true },
];

export const MODES = [
  { id: 'cup', name: 'Grand Cup', desc: '6 cups · 24 rounds · points' },
  { id: 'quick', name: 'Quick Race', desc: 'One circuit, 8 karts, 3 laps' },
  { id: 'time', name: 'Time Attack', desc: 'Solo vs your best lap' },
  { id: 'wake', name: 'Wake Trial', desc: 'Score Wake Slings in 90s' },
];

// 72 medals: 3 per circuit (win / podium / 3 slings) = 60, plus 12 cup medals.
export const MEDALS = [];
CIRCUITS.forEach((c, i) => {
  MEDALS.push({ id: `win-${i}`, name: `${c.name} Champion`, how: `Win at ${c.name}` });
  MEDALS.push({ id: `pod-${i}`, name: `${c.name} Podium`, how: `Top 3 at ${c.name}` });
  MEDALS.push({ id: `sling-${i}`, name: `${c.name} Ribbon Cutter`, how: `3 Wake Slings at ${c.name}` });
});
CUPS.forEach((cup, i) => {
  MEDALS.push({ id: `cup-${i}`, name: `${cup.name} Winner`, how: `Win the ${cup.name}` });
  MEDALS.push({ id: `cuppod-${i}`, name: `${cup.name} Podium`, how: `Top 3 in the ${cup.name}` });
});

export const COUNTS = {
  circuits: CIRCUITS.length,
  layouts: CIRCUITS.length * 2,
  karts: KARTS.length,
  drivers: DRIVERS.length,
  corners: CIRCUITS.reduce((n, c) => n + c.corners.length, 0),
  cups: CUPS.length,
  rounds: CUPS.reduce((n, c) => n + c.rounds.length, 0),
  medals: MEDALS.length,
  items: ITEMS.length,
  surfaces: SURFACES.length,
  weathers: WEATHERS.length,
  modes: MODES.length,
  grid: 8,
};

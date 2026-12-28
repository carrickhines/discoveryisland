// Every number worth tuning lives here. Distances are meters, times are seconds.
export const ISLAND = {
  cell: 3.5,          // size of one ground facet
  tileCells: 38,      // facets per tile side
  tiles: 6,           // tiles per side, so 6 * 38 * 3.5 = 798 m of map
  radius: 310,        // average distance from the middle to the shore
  seed: 20261228,     // same seed, same trees, on every iPad
};

export const PLAYER = {
  speed: 4.4,         // walking pace: two to three minutes to cross the island
  jump: 6.2,
  gravity: 17,
  radius: 0.38,
  stepUp: 0.65,       // tallest ledge he can walk onto
  maxSlope: 1.25,     // rise over run he can climb
  wade: -0.75,        // how far below sea level the ground may be before he stops
};

export const CAMERA = { distance: 8.5, pitch: 0.34, height: 1.35, fov: 52, minDistance: 2.6 };

export const QUALITY = {
  maxPixelRatio: 2,
  minPixelRatio: 1,
  nearTrees: 72,      // tiles nearer than this get detailed trees with shadows
  shadowSize: 34,     // half width of the shadowed area around the player
  grass: 900,
};

// The two mayors.
export const MAYORS = {
  blue: { label: 'Blue hat', coat: '#f08a3c', hat: '#2f6fb5', skin: '#f1c19b', hair: '#6b4226', scale: 1 },
  red: { label: 'Red hat', coat: '#39a6a0', hat: '#d9534a', skin: '#f1c19b', hair: '#8a5a2e', scale: 0.88 },
};

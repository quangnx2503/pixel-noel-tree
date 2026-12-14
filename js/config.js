// Cấu hình dùng chung: bảng màu, đồ trang trí, mẫu pixel.
// Muốn thêm theme / màu đèn / đỉnh cây mới: chỉ cần thêm một mục vào object tương ứng.

export const TREE_THEMES = {
  pine:     { name: 'Thông xanh', leaves: ['#184d2a', '#1c6431', '#2e8c42', '#53b55c'] },
  frost:    { name: 'Băng giá',   leaves: ['#225566', '#2d6f7e', '#58a3ad', '#a6dcd8'] },
  gold:     { name: 'Hoàng kim',  leaves: ['#6e4c10', '#9a6f14', '#cf9f25', '#f2d06a'] },
  sakura:   { name: 'Anh đào',    leaves: ['#6e2349', '#a94275', '#d873a0', '#f5b2cf'] },
  midnight: { name: 'Tím đêm',    leaves: ['#2e2060', '#3e2c82', '#634cba', '#9783e6'] },
  silver:   { name: 'Bạc tuyết',  leaves: ['#4f5a70', '#7d8aa2', '#adb9cc', '#e1e8f3'] },
};

export const TRUNK_COLORS = ['#4a2c14', '#5e3a1c', '#6e4524'];
export const SNOW_COLORS  = ['#f1f6ff', '#dfe9f8', '#cad9ee'];
export const DIRT_COLORS  = ['#5b3a22', '#6b4529', '#4d301b'];
export const STONE_COLORS = ['#4b5060', '#5a6072', '#3f4352'];

export const LIGHT_PALETTES = {
  classic: { name: 'Cổ điển',  colors: ['#ff3b3b', '#ffd23f', '#3bc6ff', '#3bff7a', '#ff8a3b'] },
  rainbow: { name: 'Cầu vồng', colors: ['#ff4d4d', '#ff9f1c', '#ffe14d', '#4dff88', '#4dc3ff', '#a06bff', '#ff5ec4'] },
  ice:     { name: 'Băng',     colors: ['#bfefff', '#7fd6ff', '#ffffff', '#9db8ff'] },
  warm:    { name: 'Vàng ấm',  colors: ['#ffcf6b', '#ffb347', '#fff1c2', '#ff9a3c'] },
  candy:   { name: 'Kẹo ngọt', colors: ['#ff5ec4', '#ffffff', '#ff3b6b', '#ffc2e6'] },
};

export const DECO_COLORS = ['#e63946', '#f4c430', '#3a86ff', '#d9dde6', '#9b5de5', '#ff70a6', '#06d6a0', '#ff8c42'];

export const ITEMS = {
  ornament: { name: 'Quả châu', hint: 'click để đổi màu' },
  light:    { name: 'Bóng đèn', hint: 'click để đổi màu' },
  cane:     { name: 'Kẹo gậy',  hint: 'click để xoay' },
  bow:      { name: 'Nơ',       hint: 'click để lắc' },
  gift:     { name: 'Hộp quà',  hint: 'click để mở' },
};

export const LIGHT_MODES = {
  twinkle: 'Lấp lánh',
  chase:   'Đuổi',
  steady:  'Sáng',
  off:     'Tắt',
};

export const PIXEL_MODES = {
  sharp: { name: 'Nét',   ratio: null },   // null = devicePixelRatio
  retro: { name: 'Retro', ratio: 0.5 },
  '8bit': { name: '8-bit', ratio: 0.26 },
};

// Đỉnh cây: lưới 9×9, '#' = khối.
export const TOPPERS = {
  star: {
    name: 'Ngôi sao', color: '#ffd23f',
    pattern: [
      '....#....',
      '....#....',
      '...###...',
      '#########',
      '.#######.',
      '..#####..',
      '..##.##..',
      '.##...##.',
      '.#.....#.',
    ],
  },
  heart: {
    name: 'Trái tim', color: '#ff4d6d',
    pattern: [
      '.........',
      '.##...##.',
      '####.####',
      '#########',
      '#########',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
    ],
  },
  snowflake: {
    name: 'Bông tuyết', color: '#bfeaff',
    pattern: [
      '#...#...#',
      '.#..#..#.',
      '..#.#.#..',
      '...###...',
      '#########',
      '...###...',
      '..#.#.#..',
      '.#..#..#.',
      '#...#...#',
    ],
  },
  diamond: {
    name: 'Kim cương', color: '#7fe7ff',
    pattern: [
      '....#....',
      '...###...',
      '..#####..',
      '.#######.',
      '#########',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
    ],
  },
};

// Icon pixel cho UI (8×8).
export const ICONS = {
  ornament: {
    palette: { y: '#ffd23f', r: '#e63946', w: '#ffffff', d: '#a4202c' },
    pattern: ['...yy...', '..yyyy..', '.rrrrrr.', 'rrwwrrrr', 'rrwrrrrd', 'rrrrrrrd', '.rrrrdd.', '..dddd..'],
  },
  light: {
    palette: { g: '#2c5e34', b: '#ffd23f', w: '#fff7cc', o: '#e0a512' },
    pattern: ['...gg...', '..gggg..', '..bbbb..', '.bwbbbb.', '.bwbbbo.', '.bbbbbo.', '..bboo..', '...oo...'],
  },
  cane: {
    palette: { r: '#e63946', w: '#ffffff' },
    pattern: ['..rwr...', '.w...w..', '.r...r..', '.....w..', '.....r..', '.....w..', '.....r..', '.....w..'],
  },
  bow: {
    palette: { r: '#e63946', k: '#ff8fa0', d: '#a4202c' },
    pattern: ['........', 'rr....rr', 'rrr..rrr', 'rdrkkrdr', 'rrr..rrr', 'rr.dd.rr', '...d.d..', '..d...d.'],
  },
  gift: {
    palette: { b: '#3a86ff', y: '#ffd23f', d: '#2a5fc0' },
    pattern: ['..y..y..', '...yy...', 'bbbyybbb', 'bbbyybbb', 'yyyyyyyy', 'bbbyybbd', 'bbbyybbd', 'dddyyddd'],
  },
};

export const DEFAULT_SETTINGS = {
  tool: 'view',          // view | place | erase
  item: 'ornament',
  color: '#e63946',
  theme: 'pine',
  snowCaps: true,
  lightMode: 'twinkle',
  lightPalette: 'classic',
  brightness: 1,
  topper: 'star',
  snow: true,
  autoRotate: true,
  sound: true,
  music: true,
  pixel: 'sharp',
  glow: 0.85,
};

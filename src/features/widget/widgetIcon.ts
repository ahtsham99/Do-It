import type { ImageProps } from '@expo/ui/swift-ui';

import { isGlossy, plainIcon } from '@/lib/glossyIcons';

type SymbolName = NonNullable<ImageProps['systemName']>;

/**
 * Apple's own symbol for each white line icon the countdown icon page offers.
 * Widgets can't load the app's icon font, so without this they'd write out the
 * icon's name ("airplane-outline"). Only symbols that exist on iOS 16.4, the
 * oldest iOS the app runs on: a missing one draws nothing.
 */
const SYMBOLS: Record<string, SymbolName> = {
  accessibility: 'figure.arms.open',
  airplane: 'airplane',
  alarm: 'alarm',
  'american-football': 'football',
  analytics: 'chart.line.uptrend.xyaxis',
  bag: 'bag',
  balloon: 'balloon',
  bandage: 'bandage',
  'bar-chart': 'chart.bar',
  barbell: 'dumbbell',
  baseball: 'baseball',
  basket: 'basket',
  basketball: 'basketball',
  bed: 'bed.double',
  beer: 'mug',
  bicycle: 'bicycle',
  boat: 'ferry',
  body: 'figure.stand',
  bonfire: 'flame',
  book: 'book',
  briefcase: 'briefcase',
  brush: 'paintbrush',
  bulb: 'lightbulb',
  bus: 'bus',
  business: 'building.2',
  cafe: 'cup.and.saucer',
  calculator: 'plus.forwardslash.minus',
  calendar: 'calendar',
  camera: 'camera',
  car: 'car',
  'car-sport': 'car.side',
  card: 'creditcard',
  cart: 'cart',
  cash: 'banknote',
  chatbubbles: 'bubble.left.and.bubble.right',
  clipboard: 'clipboard',
  cloudy: 'cloud',
  'code-slash': 'chevron.left.forwardslash.chevron.right',
  'color-palette': 'paintpalette',
  'color-wand': 'wand.and.stars',
  compass: 'location.north.circle',
  construct: 'wrench.and.screwdriver',
  create: 'square.and.pencil',
  cut: 'scissors',
  desktop: 'desktopcomputer',
  'document-text': 'doc.text',
  ear: 'ear',
  earth: 'globe.europe.africa',
  easel: 'photo.artframe',
  eye: 'eye',
  'fast-food': 'takeoutbag.and.cup.and.straw',
  film: 'film',
  fish: 'fish',
  fitness: 'bolt.heart',
  flag: 'flag',
  flame: 'flame',
  flash: 'bolt',
  flask: 'testtube.2',
  flower: 'camera.macro',
  football: 'soccerball',
  'game-controller': 'gamecontroller',
  gift: 'gift',
  globe: 'globe',
  golf: 'figure.golf',
  hammer: 'hammer',
  happy: 'face.smiling',
  headset: 'headphones',
  heart: 'heart',
  'heart-circle': 'heart.circle',
  'heart-half': 'heart',
  home: 'house',
  hourglass: 'hourglass',
  images: 'photo.on.rectangle',
  key: 'key',
  laptop: 'laptopcomputer',
  leaf: 'leaf',
  library: 'books.vertical',
  location: 'mappin.and.ellipse',
  mail: 'envelope',
  man: 'person',
  map: 'map',
  medal: 'medal',
  medical: 'staroflife',
  medkit: 'cross.case',
  mic: 'mic',
  moon: 'moon',
  'musical-notes': 'music.note',
  navigate: 'location',
  notifications: 'bell',
  'partly-sunny': 'cloud.sun',
  paw: 'pawprint',
  pencil: 'pencil',
  people: 'person.2',
  person: 'person',
  'pie-chart': 'chart.pie',
  podium: 'trophy',
  pulse: 'waveform.path.ecg',
  restaurant: 'fork.knife',
  ribbon: 'rosette',
  school: 'graduationcap',
  shirt: 'tshirt',
  snow: 'snowflake',
  sparkles: 'sparkles',
  star: 'star',
  stopwatch: 'stopwatch',
  subway: 'tram',
  sunny: 'sun.max',
  tennisball: 'tennisball',
  thermometer: 'thermometer',
  ticket: 'ticket',
  time: 'clock',
  timer: 'timer',
  'trail-sign': 'signpost.right',
  train: 'train.side.front.car',
  trophy: 'trophy',
  tv: 'tv',
  umbrella: 'umbrella',
  walk: 'figure.walk',
  wallet: 'creditcard',
  water: 'drop',
  wine: 'wineglass',
  woman: 'person',
};

/** Line icons Apple has no matching symbol for: the emoji of the same thing. */
const EMOJI: Record<string, string> = {
  diamond: '💎',
  egg: '🥚',
  'ice-cream': '🍦',
  nutrition: '🍎',
  pizza: '🍕',
  planet: '🪐',
  rocket: '🚀',
  rose: '🌹',
  storefront: '🏪',
};

/** A picture for each glossy icon, as a file the widgets can read (see glossyArt.ios.ts). */
export type WidgetArt = Record<string, string>;

/**
 * How a saved icon is drawn on a widget: an emoji as text, or one of Apple's
 * symbols (one of the two is always ''). A glossy icon also has its picture in
 * `art`, and its emoji for when the picture isn't there.
 */
export function widgetIcon(value: string | undefined, art: WidgetArt = {}): { icon: string; symbol: string; art: string } {
  const v = value || '';
  if (isGlossy(v)) return { icon: plainIcon(v), symbol: '', art: art[v] || '' };
  return { ...lineOrEmoji(v), art: '' };
}

function lineOrEmoji(v: string): { icon: string; symbol: string } {
  // Only line icons are saved by name; anything else is already an emoji.
  if (!/^[a-z0-9-]+$/.test(v)) return { icon: v, symbol: '' };
  const name = v.replace(/-(outline|sharp)$/, '');
  if (EMOJI[name]) return { icon: EMOJI[name], symbol: '' };
  return { icon: '', symbol: SYMBOLS[name] ?? 'hourglass' };
}

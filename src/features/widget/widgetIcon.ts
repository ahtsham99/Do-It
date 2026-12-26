import type { ImageProps } from '@expo/ui/swift-ui';

import { isGlossy, plainIcon } from '@/lib/glossyIcons';
import { own } from '@/lib/own';

type SymbolName = NonNullable<ImageProps['systemName']>;

/**
 * Apple's own symbol for each white line icon the icon page offers.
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
  'battery-charging': 'battery.100.bolt',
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
  call: 'phone',
  camera: 'camera',
  car: 'car',
  'car-sport': 'car.side',
  card: 'creditcard',
  cart: 'cart',
  cash: 'banknote',
  chatbubbles: 'bubble.left.and.bubble.right',
  'checkmark-circle': 'checkmark.circle',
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
  footsteps: 'shoeprints.fill',
  'game-controller': 'gamecontroller',
  gift: 'gift',
  glasses: 'eyeglasses',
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
  language: 'character.bubble',
  laptop: 'laptopcomputer',
  leaf: 'leaf',
  library: 'books.vertical',
  list: 'list.bullet',
  location: 'mappin.and.ellipse',
  mail: 'envelope',
  man: 'person',
  map: 'map',
  medal: 'medal',
  medical: 'staroflife',
  medkit: 'cross.case',
  megaphone: 'megaphone',
  mic: 'mic',
  moon: 'moon',
  'musical-notes': 'music.note',
  navigate: 'location',
  newspaper: 'newspaper',
  notifications: 'bell',
  'partly-sunny': 'cloud.sun',
  paw: 'pawprint',
  pencil: 'pencil',
  people: 'person.2',
  person: 'person',
  'phone-portrait': 'iphone',
  'pie-chart': 'chart.pie',
  podium: 'trophy',
  print: 'printer',
  pulse: 'waveform.path.ecg',
  receipt: 'scroll',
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
  today: 'calendar',
  'trail-sign': 'signpost.right',
  train: 'train.side.front.car',
  trash: 'trash',
  'trending-up': 'chart.line.uptrend.xyaxis',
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
export function widgetIcon(value: string | null | undefined, art: WidgetArt = {}): { icon: string; symbol: string; art: string } {
  const v = value || '';
  if (isGlossy(v)) return { icon: plainIcon(v), symbol: '', art: own(art, v) || '' };
  return { ...lineOrEmoji(v), art: '' };
}

function lineOrEmoji(v: string): { icon: string; symbol: string } {
  // Only line icons are saved by name; anything else is already an emoji.
  if (!/^[a-z0-9-]+$/.test(v)) return { icon: v, symbol: '' };
  const name = v.replace(/-(outline|sharp)$/, '');
  const emoji = own(EMOJI, name);
  if (emoji) return { icon: emoji, symbol: '' };
  return { icon: '', symbol: own(SYMBOLS, name) ?? 'hourglass' };
}

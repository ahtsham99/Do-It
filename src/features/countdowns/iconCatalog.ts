import type { IconName } from '@/components/ui';

export interface IconItem {
  /** What gets saved on the countdown: an emoji, or an Ionicons name for a line icon. */
  value: string;
  /** Words the search box matches, in English. */
  words: string;
  premium: boolean;
}

export interface IconGroup {
  id: string;
  label: string;
  icon: IconName;
  items: IconItem[];
}

/**
 * Line icons (white outline, Ionicons, MIT licence) are all free.
 * Emoji come in two lists: free ones, and colourful extras that come with Premium.
 * Emoji are written "🎉 party confetti, 🎂 birthday cake" and line icons by their
 * Ionicons name without "-outline". Never move an emoji from free to premium:
 * people may already use it.
 */
interface GroupSource {
  id: string;
  label: string;
  icon: IconName;
  line: string;
  free: string;
  premium: string;
}

const SOURCES: GroupSource[] = [
  {
    id: 'celebration',
    label: 'Celebration',
    icon: 'sparkles-outline',
    line: 'gift balloon sparkles trophy medal ribbon wine beer cafe pizza star heart rose flower diamond happy musical-notes mic camera images color-wand',
    free: '🎉 party confetti, 🎂 birthday cake, 🎁 gift present, 🎈 balloon, 🥳 party face, ✨ sparkles',
    premium:
      '🎊 confetti ball, 🍾 champagne bottle, 🥂 cheers toast, 🪅 pinata, 🎆 fireworks, 🎇 sparkler, 🪩 disco ball, 🎀 ribbon bow, 🧁 cupcake, 🍰 cake slice, 🕯️ candle, 🎗️ ribbon, 🏅 medal, 🥇 gold medal first, 🎖️ medal, 🪄 magic wand, 🎶 music notes, 🎤 microphone karaoke, 💃 dance, 🕺 dance, 🎭 theatre, 🎠 carousel, 🧨 firecracker, 🏮 lantern',
  },
  {
    id: 'travel',
    label: 'Travel',
    icon: 'airplane-outline',
    line: 'airplane car car-sport bus train subway boat bicycle walk compass map navigate earth globe location flag briefcase bed umbrella sunny partly-sunny cloudy snow ticket camera trail-sign',
    free: '✈️ plane flight, 🚗 car road trip, 🏖️ beach, 🏔️ mountain, 🗺️ map',
    premium:
      '🧳 luggage suitcase, 🏝️ island, 🗼 tower paris, 🎡 ferris wheel, 🗽 new york statue, 🚆 train, 🛳️ cruise ship, 🏕️ camping, 🏰 castle, 🌋 volcano, 🌴 palm tree, ⛱️ beach umbrella, 🏜️ desert, 🏞️ park nature, 🗻 fuji mountain, 🛫 departure, 🛬 arrival, 🚁 helicopter, 🎈 hot air balloon, ⛵ sailboat, 🚤 speedboat, 🛶 canoe kayak, 🚲 bike, 🛵 scooter, 🚌 bus, 🚐 van, 🚀 rocket space, 🏨 hotel, 🗿 statue, 🧭 compass, 🪂 parachute, 🌅 sunrise, 🌄 sunset mountain, 🌉 bridge, 🕌 mosque, 🕋 kaaba makkah, 🏯 japan castle, ⛩️ shrine, 🎢 rollercoaster, 🛂 passport',
  },
  {
    id: 'food',
    label: 'Food and Drink',
    icon: 'restaurant-outline',
    line: 'restaurant fast-food pizza cafe beer wine ice-cream nutrition fish egg leaf basket cart storefront',
    free: '🍽️ dinner meal, ☕ coffee, 🍕 pizza, 🍰 cake',
    premium:
      '🍣 sushi, 🍷 wine, 🍔 burger, 🥐 croissant, 🍜 ramen noodles, 🧁 cupcake, 🍩 donut, 🍹 cocktail, 🌮 taco, 🌯 burrito wrap, 🥗 salad, 🍝 pasta, 🍛 curry, 🥘 paella, 🍲 stew pot, 🥟 dumpling, 🍤 shrimp, 🥩 steak meat, 🍗 chicken, 🥞 pancakes, 🧇 waffle, 🍳 breakfast egg, 🥯 bagel, 🍞 bread, 🧀 cheese, 🍦 ice cream, 🍫 chocolate, 🍪 cookie, 🍓 strawberry, 🍉 watermelon, 🍎 apple, 🥑 avocado, 🍿 popcorn, 🧃 juice, 🧋 bubble tea, 🍵 tea, 🍺 beer, 🥤 drink soda, 🍸 martini, 🥡 takeaway, 🍱 bento, 🥙 kebab, 🍯 honey, 🛒 shopping groceries',
  },
  {
    id: 'love',
    label: 'Love and Family',
    icon: 'heart-outline',
    line: 'heart heart-circle rose flower diamond people person woman man happy home gift mail chatbubbles',
    free: '❤️ heart love, 💍 ring engagement, 💐 bouquet flowers',
    premium:
      '💒 wedding chapel, 💕 hearts, 💌 love letter, 🌹 rose, 💎 diamond, 👰 bride, 🤵 groom, 🫶 heart hands, 💖 sparkling heart, 💝 heart gift, 💘 cupid, 💞 hearts, 🥰 love face, 😍 heart eyes, 💏 kiss couple, 💑 couple, 👨‍👩‍👧 family, 👪 family, 👵 grandma, 👴 grandpa, 🧸 teddy bear, 🍼 baby bottle, 👶 baby, 🎎 dolls, 🕊️ dove peace, 🌷 tulip, 🌻 sunflower, 🤍 white heart, 🧡 orange heart, 💚 green heart, 💙 blue heart',
  },
  {
    id: 'study',
    label: 'Study and Work',
    icon: 'school-outline',
    line: 'school book library pencil create document-text clipboard briefcase laptop desktop calculator flask bulb analytics bar-chart pie-chart calendar time alarm hourglass easel code-slash mic people business construct hammer rocket',
    free: '🎓 graduation, 📚 books study, 🧪 science lab, 📝 exam notes, 💼 work briefcase, 🚩 deadline flag',
    premium:
      '📖 book reading, 🖊️ pen, 💻 laptop, 📊 chart, 🏛️ university, 🎤 presentation, 🗂️ files, 🎨 art, ✏️ pencil, 📐 maths, 🔬 microscope, 🧮 abacus maths, 🗓️ calendar, ⏰ alarm deadline, ⌛ hourglass, 📈 growth, 💡 idea, 🧠 brain, 🏢 office, 🤝 deal handshake, 📣 launch, 🖥️ computer, 📱 phone app, 🧑‍💻 coding, 🏗️ building, 🔧 tools, 📦 package delivery, 💰 money, 💵 payday cash, 🏦 bank',
  },
  {
    id: 'health',
    label: 'Health',
    icon: 'medkit-outline',
    line: 'medkit medical bandage fitness pulse heart-half body eye ear water bed moon leaf nutrition barbell walk accessibility thermometer',
    free: '🩺 doctor, 🦷 dentist tooth, 💊 medicine pills, 🏥 hospital',
    premium:
      '🧘 yoga meditation, 💉 vaccine injection, 🩻 x-ray scan, 👶 baby due, 🤰 pregnant due date, 🫀 heart, 🩹 plaster, 🧬 dna, 🧴 lotion, 💆 massage spa, 🛌 sleep rest, 🥦 broccoli healthy, 🍏 green apple, 💧 water, 🚭 quit smoking, 🫁 lungs, 🦴 bone, 👓 glasses optician, 🧖 sauna spa, 🌿 herbal',
  },
  {
    id: 'sport',
    label: 'Sport',
    icon: 'football-outline',
    line: 'football basketball baseball tennisball american-football golf bicycle walk barbell fitness trophy medal stopwatch timer flag podium boat snow water',
    free: '🏆 trophy, ⚽ football soccer, 🏀 basketball, 🚴 cycling, 🏃 running marathon',
    premium:
      '🎾 tennis, 🏊 swimming, 🥊 boxing, ⛳ golf, 🏁 race finish, 🏋️ weights gym, 🎿 skiing, 🏈 american football, 🏏 cricket, 🏐 volleyball, 🏓 ping pong, 🏸 badminton, 🥋 martial arts, 🤸 gymnastics, 🧗 climbing, 🏄 surfing, 🚣 rowing, 🏂 snowboard, ⛸️ ice skating, 🤿 diving, 🥅 goal, 🎳 bowling, 🎯 darts target, 🛹 skateboard, 🏇 horse racing, 🤾 handball, ⛹️ basketball, 🏒 hockey, 🥇 gold medal, 🏎️ racing car',
  },
  {
    id: 'holidays',
    label: 'Holidays and Faith',
    icon: 'moon-outline',
    line: 'moon star sunny snow gift sparkles flame bonfire leaf flower rose egg balloon heart globe notifications',
    free: '☀️ summer sun, ❄️ winter snow',
    premium:
      '🕌 mosque eid ramadan, 🌙 moon ramadan eid, 🕯️ candle, 🪔 diya diwali, 🎄 christmas tree, 🎅 santa christmas, 🎃 halloween pumpkin, 🐣 easter chick, 🕎 menorah hanukkah, 🧧 lunar new year, ☪️ islam, 🕋 hajj umrah, 📿 prayer beads, 🤲 dua prayer, 🐑 eid al adha sheep, ⛄ snowman, 🦌 reindeer, 🔔 bell, ☃️ snowman, 🧦 stocking, 🍪 cookies, 🎆 new year fireworks, 🐰 easter bunny, 🥚 egg, 👻 ghost, 🦇 bat, 🕷️ spider, 🦃 thanksgiving turkey, 🍁 autumn leaf, 🌸 spring blossom, ☘️ shamrock st patrick, 🍀 four leaf clover, 🐉 dragon, 🎏 carp streamer, 🪷 lotus, ⛪ church, 🛕 temple, ✝️ cross, 🕉️ om, ☸️ dharma',
  },
  {
    id: 'life',
    label: 'Home and Life',
    icon: 'home-outline',
    line: 'home key bed tv game-controller musical-notes headset film ticket paw leaf flower planet rocket star flame flash sparkles car construct hammer color-palette brush camera cut shirt bag cart wallet card cash',
    free: '🏠 home house, 🐾 pet paws, 🚀 launch rocket, ⭐ star, 🎵 music, 🎟️ ticket event, 🎬 movie film',
    premium:
      '🐶 dog, 🐱 cat, 🌸 blossom, 🦋 butterfly, 🌍 world, 🔥 fire, ⚡ lightning, 👑 crown, 🎮 games, 🪴 plant, 🔑 keys new home, 🏡 house garden, 🛋️ sofa move, 📦 moving box, 🚚 moving van, 🐰 bunny, 🐠 fish, 🐦 bird, 🐴 horse, 🐢 turtle, 🌳 tree, 🌵 cactus, 🌈 rainbow, 🌕 full moon, 🌟 glowing star, 🎸 guitar, 🎹 piano, 🥁 drums, 🎧 headphones, 📺 tv show, 📷 camera, 🎲 board game, 🧩 puzzle, ♟️ chess, 🎪 circus festival, 🎨 art paint, 🧶 knitting, 🪡 sewing, 👗 dress, 👟 trainers, 💇 haircut, 💅 nails, 🛍️ shopping, 💳 card, 🚘 new car, 🔨 diy',
  },
];

function parseEmoji(list: string, premium: boolean): IconItem[] {
  return list
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const space = s.indexOf(' ');
      return { value: space < 0 ? s : s.slice(0, space), words: space < 0 ? '' : s.slice(space + 1), premium };
    });
}

/** Extra search words for line icons whose name doesn't say what they're for. */
const LINE_WORDS: Record<string, string> = {
  airplane: 'plane flight trip holiday travel',
  umbrella: 'beach holiday rain',
  sunny: 'summer sun beach holiday',
  'partly-sunny': 'weather',
  boat: 'cruise ship sailing',
  bed: 'hotel sleep rest',
  earth: 'world trip',
  globe: 'world trip',
  briefcase: 'work job business trip',
  ticket: 'event concert show',
  'trail-sign': 'hike hiking',
  walk: 'hike walking steps',
  gift: 'present birthday',
  balloon: 'party birthday',
  sparkles: 'celebration magic',
  wine: 'drinks dinner party',
  cafe: 'coffee',
  rose: 'love valentine',
  diamond: 'ring engagement wedding',
  happy: 'smile',
  'color-wand': 'magic',
  school: 'graduation exam',
  book: 'study reading exam',
  library: 'study university',
  create: 'write pencil',
  'document-text': 'exam notes essay',
  flask: 'science lab',
  bulb: 'idea',
  calendar: 'deadline date',
  alarm: 'deadline',
  hourglass: 'deadline wait',
  easel: 'presentation',
  'code-slash': 'coding launch',
  construct: 'build tools diy',
  medkit: 'doctor hospital',
  medical: 'doctor hospital',
  pulse: 'heart health',
  'heart-half': 'health',
  fitness: 'gym workout',
  barbell: 'gym weights',
  eye: 'optician',
  thermometer: 'sick',
  accessibility: 'body',
  stopwatch: 'race time',
  podium: 'winner race',
  snow: 'winter ski christmas',
  water: 'swim',
  moon: 'eid ramadan night',
  star: 'favourite',
  flame: 'fire diwali',
  bonfire: 'camping fire',
  leaf: 'nature autumn',
  egg: 'easter breakfast',
  notifications: 'bell reminder',
  key: 'new home keys',
  tv: 'show series',
  'game-controller': 'games gaming',
  headset: 'music',
  film: 'movie cinema',
  paw: 'pet dog cat',
  planet: 'space',
  flash: 'lightning',
  'color-palette': 'art paint',
  brush: 'art paint',
  cut: 'haircut',
  shirt: 'clothes',
  bag: 'shopping',
  cart: 'shopping groceries',
  wallet: 'money payday',
  card: 'money payday',
  cash: 'money payday',
  restaurant: 'dinner meal',
  'fast-food': 'burger',
  nutrition: 'apple healthy',
  storefront: 'shop',
  people: 'family friends',
  person: 'me',
  mail: 'letter',
  chatbubbles: 'chat',
  'heart-circle': 'love',
  laptop: 'computer work',
  desktop: 'computer',
  rocket: 'launch space',
  business: 'office',
};

/** Ionicons names that have no "-outline" twin, so they are used as they are. */
const NO_OUTLINE = new Set(['trail-sign']);

function parseLine(list: string): IconItem[] {
  return list
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => ({ value: NO_OUTLINE.has(n) ? n : `${n}-outline`, words: `${n.replace(/-/g, ' ')} ${LINE_WORDS[n] ?? ''}`.trim(), premium: false }));
}

/** Countdown icons by theme: free line icons, free emoji, then Premium emoji. */
export const ICON_GROUPS: IconGroup[] = SOURCES.map((g) => {
  const seen = new Set<string>();
  const items = [...parseLine(g.line), ...parseEmoji(g.free, false), ...parseEmoji(g.premium, true)].filter((i) => {
    if (seen.has(i.value)) return false;
    seen.add(i.value);
    return true;
  });
  return { id: g.id, label: g.label, icon: g.icon, items };
});

/**
 * An icon is Premium only if it's Premium in every group it's in, so an emoji that's
 * free anywhere stays free everywhere.
 */
const FREE_ANYWHERE = new Set(ICON_GROUPS.flatMap((g) => g.items.filter((i) => !i.premium).map((i) => i.value)));
export const PREMIUM_COUNTDOWN_ICONS = new Set(
  ICON_GROUPS.flatMap((g) => g.items.filter((i) => i.premium && !FREE_ANYWHERE.has(i.value)).map((i) => i.value)),
);

/** Icons whose name or words contain every word typed, without repeats. */
export function searchIcons(query: string): IconItem[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const seen = new Set<string>();
  const out: IconItem[] = [];
  for (const g of ICON_GROUPS) {
    const label = g.label.toLowerCase();
    for (const i of g.items) {
      const hay = `${i.words} ${label}`.toLowerCase();
      if (seen.has(i.value) || !terms.every((t) => hay.includes(t) || i.value === t)) continue;
      seen.add(i.value);
      out.push({ ...i, premium: PREMIUM_COUNTDOWN_ICONS.has(i.value) });
    }
  }
  return out;
}

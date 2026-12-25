import type { IconName } from '@/components/ui';
import { glossy, hasGlossy, plainIcon } from '@/lib/glossyIcons';

/** The things that can have an icon. All of them choose from the same set. */
export type IconKind = 'plan' | 'habit' | 'goal' | 'countdown' | 'list';

export interface IconItem {
  /** What gets saved on the item: an emoji, an Ionicons name for a line icon, or "3d:" and an emoji for a glossy one. */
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
 * Line icons (white outline, Ionicons, MIT licence) and the emoji in `free` are
 * free. `premium` lists the glossy 3D pictures that come with Premium, by the
 * emoji of the same thing; each needs its picture in lib/glossyIcons.
 * Emoji are written "🎉 party confetti, 🎂 birthday cake" and line icons by their
 * Ionicons name without "-outline". Never take a free icon away: people may
 * already use it. Every icon the app gives out itself (suggested habits, goal
 * ideas, the first lists) is free too.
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
      '🎂 birthday cake, 🎉 party popper confetti, 🎁 gift present birthday, 🎈 balloon birthday party, 🥳 party face birthday, 🍾 champagne bottle, 🥂 cheers toast, 🪩 disco ball party, 🎊 confetti ball new year, 🎆 fireworks new year, 🧁 cupcake birthday, 🍰 cake slice birthday, 🕯️ candle birthday, 🪅 pinata party, 👑 crown king queen, 🥇 gold medal first winner, 🎖️ medal award, ✨ sparkles, 🎤 microphone karaoke concert, 🪄 magic wand show, 💃 dance party, 🕺 dance disco party, 🎭 theatre drama play, 🎠 carousel fair, 🎀 ribbon bow, 🎷 saxophone jazz music, 🎺 trumpet band music, 🧨 firecracker new year, 🏮 lantern festival, 🤩 star eyes excited, 😎 cool sunglasses, 💯 hundred days, 🎟️ ticket event show',
  },
  {
    id: 'travel',
    label: 'Travel',
    icon: 'airplane-outline',
    line: 'airplane car car-sport bus train subway boat bicycle walk compass map navigate earth globe location flag briefcase bed umbrella sunny partly-sunny cloudy snow ticket camera trail-sign',
    free: '✈️ plane flight, 🚗 car road trip, 🏖️ beach, 🏔️ mountain, 🗺️ map',
    premium:
      '✈️ plane flight trip holiday, 🧳 luggage suitcase packing trip, 🏖️ beach holiday summer, 🏝️ island holiday, 🗺️ map trip, 🌍 world earth trip, 🧭 compass adventure, 🚗 car road trip, 🏔️ mountain hiking, 🏕️ camping tent, 🌴 palm tree tropical, 🌊 wave sea ocean, 🛳️ cruise ship, ⛵ sailboat sailing, 🚁 helicopter, 🎡 ferris wheel fair, 🎢 rollercoaster theme park, 🏰 castle theme park, 🗽 new york statue liberty, 🗼 tower paris tokyo, 🌉 bridge san francisco, 🏯 japan castle, ⛩️ japan shrine, 🗿 easter island statue, 🌋 volcano, 🏨 hotel, 🛂 passport, 🛫 departure airport take off, 🛩️ small plane, 🚄 fast train, 🚂 steam train, 🚌 bus, 🚐 camper van, 🚙 jeep road trip, 🚕 taxi, 🏍️ motorbike, 🛵 scooter, 🚲 bike cycling, 🚠 cable car ski, 🛶 canoe kayak, 🪂 parachute skydive, ⛺ tent camping night, 🏜️ desert, 🏞️ national park nature lake, 🌅 sunrise sea, 🌄 sunrise mountains, 🏙️ city break, 🛟 rubber ring pool swim, 👙 bikini swim beach, 🩴 flip flops beach, 👒 sun hat summer, 📸 camera photos, 🐪 camel desert, 🐬 dolphin, 🦩 flamingo, 🥥 coconut tropical, 🍍 pineapple tropical, 🐚 shell beach, ⚓ anchor boat',
  },
  {
    id: 'food',
    label: 'Food and Drink',
    icon: 'restaurant-outline',
    line: 'restaurant fast-food pizza cafe beer wine ice-cream nutrition fish egg leaf basket cart storefront',
    free: '🍽️ dinner meal, ☕ coffee, 🍕 pizza, 🍰 cake, 🥗 salad healthy, 🍎 apple fruit healthy, 🥦 vegetables broccoli healthy, 🍳 cook cooking breakfast egg, 🍬 sweets candy sugar',
    premium:
      '🍽️ dinner meal restaurant, 🍕 pizza, 🍔 burger, 🍣 sushi, 🍜 ramen noodles, ☕ coffee, 🍷 wine, 🍹 cocktail tropical drink, 🍩 donut, 🍦 ice cream, 🌮 taco, 🌯 burrito wrap, 🍝 pasta spaghetti, 🥗 salad healthy, 🍛 curry rice, 🥘 paella, 🍲 stew soup pot, 🥟 dumpling, 🥩 steak meat bbq, 🍗 chicken, 🍟 fries chips, 🌭 hot dog, 🥪 sandwich, 🥙 kebab pitta, 🥡 takeaway, 🍱 bento, 🦞 lobster seafood, 🦀 crab seafood, 🦐 shrimp prawn seafood, 🥐 croissant breakfast, 🥞 pancakes breakfast, 🧇 waffle breakfast, 🍳 egg breakfast, 🍞 bread baking, 🥨 pretzel, 🧀 cheese, 🍪 cookie baking, 🧁 cupcake baking, 🍫 chocolate, 🍨 ice cream sundae, 🍭 lollipop sweets candy, 🍬 sweets candy, 🥧 pie, 🍿 popcorn cinema, 🍯 honey, 🍓 strawberry, 🍉 watermelon summer, 🍎 apple, 🍒 cherries, 🍑 peach, 🍇 grapes, 🍋 lemon, 🍊 orange, 🥭 mango, 🍌 banana, 🥝 kiwi, 🥑 avocado, 🥕 carrot, 🌽 corn, 🌶️ chilli spicy, 🧋 bubble tea, 🍵 tea, 🫖 teapot afternoon tea, 🧃 juice, 🥤 soda drink, 🍺 beer, 🍻 beers cheers pub, 🍸 martini cocktail, 🥃 whisky, 🧑‍🍳 chef cooking, 🧺 picnic basket, 🛒 shopping groceries',
  },
  {
    id: 'love',
    label: 'Love and Family',
    icon: 'heart-outline',
    line: 'heart heart-circle rose flower diamond people person woman man happy home gift mail chatbubbles',
    free: '❤️ heart love, 💍 ring engagement, 💐 bouquet flowers, 🏡 home family garden, 💬 message text reply chat',
    premium:
      '❤️ heart love, 💍 ring engagement proposal, 💒 wedding chapel, 👰 bride wedding, 🤵 groom wedding, 💐 bouquet flowers, 🌹 rose valentine, 💌 love letter, 💘 cupid valentine, 💝 heart gift valentine, 💕 hearts love, 💖 sparkling heart, 💗 growing heart, 💓 beating heart, 🫶 heart hands, 💋 kiss, 😍 heart eyes love, 🥰 love face, 🤗 hug, 🧡 orange heart, 💚 green heart, 💙 blue heart, 🤍 white heart, 💎 diamond, 👶 baby, 🍼 baby bottle, 🤰 pregnant due date, 🤱 baby feeding mum, 🧸 teddy bear, 👵 grandma, 👴 grandpa, 👸 princess, 🤴 prince, 🏡 home family house garden, 🕊️ dove peace, 🌷 tulip, 🌻 sunflower, 🌺 hibiscus flower',
  },
  {
    id: 'study',
    label: 'Study and Work',
    icon: 'school-outline',
    line: 'school book library pencil create document-text clipboard briefcase laptop desktop calculator flask bulb analytics bar-chart pie-chart calendar time alarm hourglass easel code-slash mic people business construct hammer rocket',
    free: '🎓 graduation, 📚 books study, 🧪 science lab, 📝 exam notes, 💼 work briefcase, 🚩 deadline flag, 💻 laptop computer work, 🧠 brain learn memory, 💰 money savings budget, 🔎 search research job hunt, 🗓️ calendar plan date week, 🗒️ notes notepad review, 📓 journal notebook diary, 📨 send email application apply, ⏳ hourglass deadline wait, 🪙 coin savings',
    premium:
      '🎓 graduation, 🎒 backpack school, 🏫 school, 📚 books study, 📝 exam notes, ✏️ pencil, 📖 book reading, 🧪 science lab chemistry, 🔬 microscope biology, 💻 laptop, 💼 work briefcase job, 🚩 deadline flag, ⏰ alarm deadline, ⏳ hourglass deadline, 🗓️ calendar date, 💡 idea, 🧠 brain psychology, 📐 maths geometry, 🧮 abacus maths, 🔭 telescope astronomy, 🖊️ pen, 🔍 search research, 🧑‍🎓 graduate student, 🧑‍🏫 teacher class, 🧑‍🔬 scientist, 🧑‍💻 coding developer, 🖥️ computer, 📱 phone app, 📊 chart report, 📈 growth, 🤝 deal handshake, 🏢 office, 🏛️ university museum, 🏦 bank, 📣 launch announcement, 🎙️ podcast microphone, 🎯 target goal, 📌 pin, 🗂️ files, 📬 post letter mailbox, 📨 send email application apply, 📦 package delivery, 💰 money savings, 💵 payday cash, 💸 money bills, 🪙 coin savings, 💳 card bill, ⚖️ law court scales, 🏗️ building site crane, 🛠️ tools repair, ⚙️ gear engineering, 🎨 art design',
  },
  {
    id: 'health',
    label: 'Health',
    icon: 'medkit-outline',
    line: 'medkit medical bandage fitness pulse heart-half body eye ear water bed moon leaf nutrition barbell walk accessibility thermometer',
    free: '🩺 doctor, 🦷 dentist tooth, 💊 medicine pills, 🏥 hospital, 💪 strength gym muscle, 🚭 quit smoking, ⚖️ weigh weight scales, 🌿 calm herbal nature, 🧴 skincare lotion',
    premium:
      '🩺 doctor checkup, 🦷 dentist tooth, 💊 medicine pills, 🏥 hospital, 🚑 ambulance, 🧑‍⚕️ nurse doctor, 💉 vaccine injection, 🩹 plaster, 🫀 heart, 🫁 lungs, 🧠 brain, 🦴 bone, 🧬 dna, 🩻 x-ray scan, 🩸 blood donation, 👓 glasses optician, 🧘 yoga meditation, 💪 strength gym, 💆 massage spa, 🧖 sauna spa, 🛁 bath relax, 🧴 lotion skincare, 🧼 soap, 🪥 toothbrush dentist, 🛌 sleep rest, 😴 sleep tired, 💧 water drink, 🥦 broccoli healthy, 🍏 green apple healthy, 🌿 herbal, 🚭 quit smoking, ❤️‍🩹 recovery healing heart, 🎗️ charity awareness ribbon',
  },
  {
    id: 'sport',
    label: 'Sport',
    icon: 'football-outline',
    line: 'football basketball baseball tennisball american-football golf bicycle walk barbell fitness trophy medal stopwatch timer flag podium boat snow water',
    free: '🏆 trophy, ⚽ football soccer, 🏀 basketball, 🚴 cycling, 🏃 running marathon, 🏋️ gym weights workout, 🚶 walk walking steps, 🤸 gymnastics stretch move, ⏱️ stopwatch time minutes',
    premium:
      '🏆 trophy cup winner, ⚽ football soccer, 🏀 basketball, 🎾 tennis, 🏈 american football, ⚾ baseball, 🏉 rugby, 🏐 volleyball, 🏏 cricket, 🏓 ping pong table tennis, 🏃 running marathon race, 👟 trainers running shoes, 🚴 cycling, 🏊 swimming, 🏋️ weights gym, 🥊 boxing, 🥋 martial arts karate judo, ⛳ golf, 🎳 bowling, 🎯 darts target, 🏸 badminton, 🏒 ice hockey, 🏹 archery, 🏄 surfing, 🤿 diving snorkelling, 🚣 rowing, 🧗 climbing, 🥾 hiking boots, 🚶 walk steps, 🚵 mountain biking, 🎿 skiing, ⛷️ skiing, 🏂 snowboard, ⛸️ ice skating, 🛷 sledging, 🥌 curling, 🛹 skateboard, 🛼 roller skating, 🤸 gymnastics, 🩰 ballet dance, 🤾 handball, ⛹️ basketball, 🤺 fencing, 🏇 horse racing, 🎣 fishing, 🥏 frisbee, 🪁 kite, 🏎️ racing car formula, 🏁 race finish, 🥅 goal net, 🏟️ stadium match, 🎽 running shirt, 🏅 medal, 🥇 gold medal first, 🥈 silver medal second, 🥉 bronze medal third',
  },
  {
    id: 'holidays',
    label: 'Holidays and Faith',
    icon: 'moon-outline',
    line: 'moon star sunny snow gift sparkles flame bonfire leaf flower rose egg balloon heart globe notifications',
    free: '☀️ summer sun, ❄️ winter snow, 🤲 prayer dua pray',
    premium:
      '🎄 christmas tree, 🎅 santa christmas, 🤶 mrs claus christmas, 🦌 reindeer christmas, ☃️ snowman winter christmas, ❄️ winter snow, 🔔 bell christmas, 🧦 stocking socks christmas, 🎁 gift present christmas, ☀️ summer sun, 🌞 sun summer, 🌙 moon ramadan eid, 🕌 mosque eid ramadan, 🕋 kaaba hajj umrah, 📿 prayer beads, 🤲 dua prayer, 🐑 eid al adha sheep, 🪔 diya diwali, 🛕 hindu temple, 🪷 lotus, ⛪ church easter baptism, 🕍 synagogue hanukkah, 🕯️ candle, 🐣 easter chick, 🐰 easter bunny, 🪺 easter eggs nest, 🎃 halloween pumpkin, 👻 ghost halloween, 🦇 bat halloween, 💀 skull halloween, 🧙 wizard halloween, 🦃 thanksgiving turkey, 🥧 thanksgiving pie, 🍂 autumn leaves, 🍁 autumn leaf canada, 🌸 spring blossom cherry, 🌷 spring tulip, 🍀 four leaf clover lucky, ☘️ shamrock st patrick, 🧧 lunar new year red envelope, 🐉 dragon lunar new year, 🐲 dragon face, 🥮 moon cake mid autumn, 🎏 carp streamer, 🎍 new year japan, 🎆 new year fireworks, 🏮 lantern festival',
  },
  {
    id: 'life',
    label: 'Home and Life',
    icon: 'home-outline',
    line: 'home key bed tv game-controller musical-notes headset film ticket paw leaf flower planet rocket star flame flash sparkles car construct hammer color-palette brush camera cut shirt bag cart wallet card cash',
    free: '🏠 home house, 🐾 pet paws, 🚀 launch rocket, ⭐ star, 🎵 music, 🎟️ ticket event, 🎬 movie film, 🎨 art paint draw, 🎸 guitar music practice, 📸 photos camera, 🌱 seedling plant growth, 🌳 tree nature outside, ⚡ energy fast lightning, 🐸 frog hardest thing first, 🛏️ bed sleep',
    premium:
      '🏠 home house, 🔑 keys new home, 📦 moving box, 🚚 moving van, 🛋️ sofa furniture, 🚀 rocket launch, ⭐ star, 🔥 fire streak, 🎟️ ticket event, 🎬 movie film cinema, 🐶 dog, 🐱 cat, 🐰 bunny, 🐹 hamster, 🐴 horse, 🎮 games gaming, 🎸 guitar, 🎹 piano, 🥁 drums, 🎧 headphones music, 🦊 fox, 🐼 panda, 🐨 koala, 🦁 lion safari, 🐯 tiger, 🐘 elephant, 🦒 giraffe, 🐵 monkey, 🐧 penguin, 🦉 owl, 🦄 unicorn, 🦖 dinosaur, 🐙 octopus, 🐳 whale, 🦈 shark, 🐠 fish, 🐢 turtle, 🐸 frog hardest thing first, 🦜 parrot, 🐦 bird, 🦋 butterfly, 🐝 bee, 🐞 ladybird, 🌈 rainbow pride, 🌟 glowing star, 🌠 shooting star wish, 🌕 full moon, 🪐 planet saturn space, 🧑‍🚀 astronaut space, 🛸 ufo alien, ☄️ comet space, ⚡ lightning, 🌳 tree, 🌵 cactus, 🌱 seedling plant growth, 🪴 plant, 🍄 mushroom, 🕹️ arcade games, 🎲 board game dice, 🧩 puzzle, 🎫 ticket concert, 🎪 circus festival, 📺 tv show series, 📷 camera photos, 🎻 violin, 🎨 art paint, 🧶 knitting, 🧵 sewing, 🛍️ shopping, 👗 dress, 👕 t-shirt clothes, 👠 heels shoes, 👜 handbag, 💄 lipstick make-up, 💅 nails, 💇 haircut, 💈 barber haircut, ⌚ watch, 🚘 new car, 🛏️ bed, 🖼️ picture decorating, 🧹 cleaning, 🔨 diy hammer, 🧰 toolbox diy, 🔮 crystal ball future, 🦸 superhero, 🧜‍♀️ mermaid, 🧚 fairy',
  },
  {
    id: 'everyday',
    label: 'Everyday',
    icon: 'checkmark-circle-outline',
    line: 'checkmark-circle call mail chatbubbles cart home bed alarm time today cafe restaurant water book pencil document-text list laptop phone-portrait briefcase school car bus walk footsteps bicycle barbell paw leaf shirt trash construct wallet card receipt key people person medkit cut headset musical-notes tv newspaper language glasses sunny moon star heart battery-charging print megaphone trending-up',
    free: '✅ done to do check tick, 📞 phone call ring, 📧 email inbox reply, 🛒 groceries shopping, 🧺 laundry washing clothes, 🧹 cleaning tidy chores, 💧 water drink hydrate, 📖 read reading book, 😴 sleep bedtime early night, 🧘 meditate yoga stretch, ⏰ wake up alarm, ✍️ write writing journal diary, 🗣️ speak language practice, 📵 no phone screen free detox, 🙂 mood smile feel, 🌅 morning sunrise early, 🌙 evening night, 🪴 water plants garden, 🤝 meeting deal, 🎯 focus goal target, 🔔 reminder bell, 🛏️ make the bed sleep, 🧴 skincare lotion, 🗒️ notes notepad review, 📓 journal notebook diary, 💬 message text reply chat, 🧾 bills receipt spending budget, ⏱️ timer minutes stopwatch, 🗓️ plan calendar week',
    premium:
      '✅ done to do check tick, 📞 phone call ring, 📧 email inbox reply, 🛒 groceries shopping, 🧺 laundry washing clothes, 🧹 cleaning tidy chores, 🍳 cook breakfast, ☕ coffee break morning, 💧 water drink hydrate, 😴 sleep bedtime early night, 📖 read reading book, ✍️ write writing journal diary, 📓 journal notebook diary, 🧘 meditate yoga stretch, 🏋️ gym workout, 🚶 walk steps, 🚿 shower wash, 🪥 brush teeth, 💊 vitamins medicine pills, 🐕 walk the dog pet, 🪴 water plants garden, ⏰ wake up alarm, 🛏️ make the bed, 🍽️ dinner lunch meal, 🧽 washing up dishes, 🗑️ bins rubbish trash, 💻 laptop work computer, 📚 study homework, 💼 work job office, 🤝 meeting, 💬 message text reply chat, 💳 pay bills card, 🧾 bills receipt budget, 💰 save money budget, 📦 parcel package return, 📮 post letter send, 🚗 drive car, 🚌 bus commute, 🚇 metro underground subway commute, ⛽ petrol fuel gas, 🔧 fix repair, 🙏 pray prayer gratitude thanks, 📵 no phone screen free detox, 🎧 listen podcast music, 🙂 mood smile feel, 🎯 focus goal target, 🌅 morning sunrise early, 🌙 evening night, 👶 baby kids, 🧒 child children kids, 🎒 school run kids, 🧴 skincare lotion, 🪒 shave razor, 🪣 mop floor bucket, 🪟 windows cleaning, 🧑‍🌾 gardening garden, 🧑‍🔧 car service mechanic, 🖨️ print, 🪪 id card licence documents, 📋 checklist form list, 📰 news newspaper, 🗒️ notes notepad review, 🔋 recharge rest break, ⏱️ timer minutes stopwatch, 🥛 milk, 🔎 look for search find, 🤔 think decide reflect, 👋 meet friends hello, 🫂 family time hug support, 🙌 celebrate proud, 👏 praise well done, 🤒 sick ill day off, 🥱 tired yawn, 📅 plan calendar date, 📌 remember pin, 🔔 reminder bell, 🔥 streak fire',
  },
];

function parseEmoji(list: string, premium: boolean): IconItem[] {
  return list
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const space = s.indexOf(' ');
      const emoji = space < 0 ? s : s.slice(0, space);
      return { value: premium ? glossy(emoji) : emoji, words: space < 0 ? '' : s.slice(space + 1), premium };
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
  'checkmark-circle': 'done to do tick task',
  call: 'phone ring',
  'phone-portrait': 'mobile screen',
  trash: 'bins rubbish',
  receipt: 'bills budget',
  newspaper: 'news read',
  language: 'speak practice translate',
  footsteps: 'steps walk',
  glasses: 'read optician',
  'battery-charging': 'recharge rest break',
  'trending-up': 'progress growth',
  megaphone: 'announcement',
  today: 'calendar date plan',
  list: 'to do checklist',
};

/** Ionicons names that have no "-outline" twin, so they are used as they are. */
const NO_OUTLINE = new Set(['trail-sign']);

function parseLine(list: string): IconItem[] {
  return list
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => ({ value: NO_OUTLINE.has(n) ? n : `${n}-outline`, words: `${n.replace(/-/g, ' ')} ${LINE_WORDS[n] ?? ''}`.trim(), premium: false }));
}

/** Every icon by theme: free line icons, free emoji, then Premium's glossy ones. */
export const ICON_GROUPS: IconGroup[] = SOURCES.map((g) => {
  const seen = new Set<string>();
  const items = [...parseLine(g.line), ...parseEmoji(g.free, false), ...parseEmoji(g.premium, true)].filter((i) => {
    if (seen.has(i.value)) return false;
    seen.add(i.value);
    return true;
  });
  return { id: g.id, label: g.label, icon: g.icon, items };
});

const EVERYDAY = ICON_GROUPS.filter((g) => g.id === 'everyday');

/** The groups in the order they're shown: everyday things come first, except on a countdown, which is about the big days. */
export function groupsFor(kind: IconKind): IconGroup[] {
  return kind === 'countdown' ? ICON_GROUPS : [...EVERYDAY, ...ICON_GROUPS.filter((g) => g.id !== 'everyday')];
}

/** The nicest version of an emoji someone can pick: glossy with Premium, else the emoji. */
export const nicest = (emoji: string, premium: boolean) => (premium && hasGlossy(emoji) ? glossy(emoji) : emoji);

/**
 * The order a group is shown in: a row of free icons, a row of Premium ones,
 * and so on, so both are there from the top. When one kind runs out, the other
 * carries on in the same row and leaves no holes.
 */
export function inTurns(items: IconItem[], cols: number): IconItem[] {
  const free = items.filter((i) => !i.premium);
  const premium = items.filter((i) => i.premium);
  const out: IconItem[] = [];
  while (free.length || premium.length) {
    out.push(...free.splice(0, cols));
    const short = (cols - (out.length % cols)) % cols;
    out.push(...premium.splice(0, short + cols));
  }
  return out;
}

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
      if (seen.has(i.value) || !terms.every((t) => hay.includes(t) || plainIcon(i.value) === t)) continue;
      seen.add(i.value);
      out.push(i);
    }
  }
  return out;
}

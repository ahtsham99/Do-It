import { tk } from '@/lib/i18n';

/**
 * Grocery aisles, and the words that put an item in each, in all of the app's
 * languages at once (people often shop in more than one). Matching happens on
 * the phone: no internet. Draft word lists: please extend with native speakers.
 */
export type AisleId = 'produce' | 'bakery' | 'dairy' | 'meat' | 'frozen' | 'pantry' | 'drinks' | 'household' | 'personal' | 'other';

export const AISLES: { id: AisleId; label: string; icon: string }[] = [
  { id: 'produce', label: tk('Fruit & veg'), icon: '🥬' },
  { id: 'bakery', label: tk('Bakery'), icon: '🥖' },
  { id: 'dairy', label: tk('Dairy & eggs'), icon: '🥛' },
  { id: 'meat', label: tk('Meat & fish'), icon: '🍗' },
  { id: 'frozen', label: tk('Frozen'), icon: '🧊' },
  { id: 'pantry', label: tk('Cupboard'), icon: '🥫' },
  { id: 'drinks', label: tk('Drinks'), icon: '🧃' },
  { id: 'household', label: tk('Household'), icon: '🧽' },
  { id: 'personal', label: tk('Toiletries'), icon: '🧴' },
  { id: 'other', label: tk('Other'), icon: '🛒' },
];

const W: Record<Exclude<AisleId, 'other'>, string> = {
  produce:
    // en
    'apple|banana|orange|lemon|lime|grape|berry|berries|strawberr|blueberr|raspberr|pear|peach|plum|mango|pineapple|melon|watermelon|kiwi|avocado|tomato|potato|onion|garlic|ginger|carrot|cucumber|lettuce|salad|spinach|kale|broccoli|cauliflower|cabbage|pepper|chilli|chili|courgette|zucchini|aubergine|eggplant|mushroom|celery|leek|pea|peas|bean sprout|sweetcorn|corn|herbs|coriander|cilantro|parsley|basil|mint|beetroot|sweet potato|squash|pumpkin|fruit|veg|vegetable|' +
    // es/it/fr/de/tr/id/ms
    'manzana|plátano|platano|naranja|limón|uva|fresa|tomate|patata|papa|cebolla|ajo|zanahoria|pepino|lechuga|espinaca|pimiento|fruta|verdura|mela|banana|arancia|limone|fragola|pomodoro|patata|cipolla|aglio|carota|insalata|frutta|verdura|pomme|banane|citron|fraise|pomme de terre|oignon|ail|carotte|salade|épinard|poivron|légume|fruits|apfel|banane|zitrone|erdbeere|kartoffel|zwiebel|knoblauch|karotte|möhre|gurke|salat|spinat|paprika|obst|gemüse|elma|muz|portakal|limon|domates|patates|soğan|sarımsak|havuç|salatalık|marul|ıspanak|biber|meyve|sebze|apel|pisang|jeruk|tomat|kentang|bawang|wortel|timun|sayur|buah|epal|oren|lobak|' +
    // ru/ja/ko/zh/hi/ur/ar
    'яблок|банан|апельсин|лимон|помидор|томат|картош|картоф|лук|чеснок|морков|огур|салат|шпинат|перец|фрукт|овощ|りんご|リンゴ|バナナ|みかん|レモン|トマト|じゃがいも|玉ねぎ|たまねぎ|にんにく|人参|にんじん|きゅうり|レタス|キャベツ|野菜|果物|사과|바나나|오렌지|레몬|토마토|감자|양파|마늘|당근|오이|상추|양배추|시금치|채소|야채|과일|苹果|蘋果|香蕉|橙|柠檬|檸檬|番茄|西红柿|土豆|马铃薯|洋葱|洋蔥|大蒜|胡萝卜|紅蘿蔔|黄瓜|黃瓜|生菜|菠菜|蔬菜|水果|सेब|केला|संतरा|नींबू|टमाटर|आलू|प्याज|प्याज़|लहसुन|गाजर|खीरा|पालक|सब्ज़ी|सब्जी|फल|سیب|کیلا|مالٹا|لیموں|ٹماٹر|آلو|پیاز|لہسن|گاجر|کھیرا|پالک|سبزی|پھل|تفاح|موز|برتقال|ليمون|طماطم|بطاطس|بصل|ثوم|جزر|خيار|خس|سبانخ|خضار|فواكه|فاكهة',
  bakery:
    'bread|loaf|sourdough|baguette|roll|bun|bagel|croissant|muffin|cake|wrap|tortilla|pitta|pita|naan|crumpet|pan|barra|bollo|pane|cornetto|pain|brioche|brot|brötchen|semmel|kuchen|ekmek|simit|poğaça|roti|kue|напиток_x|хлеб|батон|булоч|パン|食パン|빵|베이글|面包|麵包|馒头|饅頭|ब्रेड|पाव|नान|روٹی|ڈبل روٹی|نان|خبز|كعك',
  dairy:
    'milk|cheese|butter|yoghurt|yogurt|cream|egg|eggs|cheddar|mozzarella|parmesan|feta|leche|queso|mantequilla|yogur|nata|huevo|latte|formaggio|burro|yogurt|panna|uova|uovo|lait|fromage|beurre|yaourt|crème|œuf|oeuf|milch|käse|butter|joghurt|sahne|quark|ei|eier|süt|peynir|tereyağı|yoğurt|kaymak|yumurta|susu|keju|mentega|telur|молок|сыр|масло слив|йогурт|сметан|творог|яйц|牛乳|チーズ|バター|ヨーグルト|卵|たまご|우유|치즈|버터|요거트|요구르트|계란|달걀|牛奶|奶酪|芝士|黄油|奶油|酸奶|鸡蛋|雞蛋|दूध|पनीर|मक्खन|दही|अंडा|अंडे|چیز|دودھ|پنیر|مکھن|دہی|انڈے|انڈا|حليب|جبن|جبنة|زبدة|زبادي|لبن|بيض',
  meat:
    'chicken|beef|pork|lamb|mince|steak|bacon|ham|sausage|turkey|fish|salmon|tuna|cod|prawn|shrimp|meat|pollo|carne|cerdo|jamón|salchicha|pescado|salmón|atún|gamba|pollo|manzo|maiale|prosciutto|salsiccia|pesce|salmone|tonno|poulet|bœuf|boeuf|porc|jambon|saucisse|poisson|saumon|thon|viande|hähnchen|huhn|rind|schwein|hack|schinken|wurst|fisch|lachs|thunfisch|fleisch|tavuk|dana|kıyma|sucuk|balık|somon|ton balığı|ayam|daging|sapi|ikan|udang|курица|куриц|говядин|свинин|фарш|колбас|сосиск|рыб|лосос|мяс|鶏肉|鶏|豚肉|牛肉|ひき肉|ハム|ソーセージ|魚|鮭|サーモン|肉|닭|소고기|돼지고기|햄|소시지|생선|연어|고기|鸡肉|雞肉|猪肉|豬肉|牛肉|火腿|香肠|鱼|魚|三文鱼|虾|肉|चिकन|मटन|मछली|गोश्त|मांस|अंडे_x|مرغی|گوشت|قیمہ|مچھلی|دجاج|لحم|لحمة|سمك|سلمون|تونة|روبيان',
  frozen: 'frozen|ice cream|ice|peas frozen|fish fingers|chips|congelad|helado|surgelat|gelato|surgelé|glace|tiefkühl|eis|dondurma|es krim|beku|мороженое|заморож|冷凍|アイス|냉동|아이스크림|冷冻|冷凍|冰淇淋|雪糕|आइसक्रीम|आइस क्रीम|آئس کریم|مثلج|مجمد|آيس كريم',
  pantry:
    'pasta|spaghetti|rice|flour|sugar|salt|oil|olive oil|vinegar|cereal|oats|porridge|beans|tin|tinned|canned|soup|sauce|ketchup|mayo|mayonnaise|mustard|honey|jam|peanut butter|nutella|tea|coffee|biscuit|cookie|crisps|chocolate|nuts|lentils|chickpeas|spice|stock|noodles|arroz|harina|azúcar|aceite|sal|vinagre|cereales|avena|lentejas|garbanzos|salsa|miel|café|galleta|chocolate|riso|farina|zucchero|olio|aceto|biscotti|cioccolato|tè|caffè|pâtes|riz|farine|sucre|huile|sel|vinaigre|confiture|miel|thé|biscuit|nudeln|reis|mehl|zucker|öl|salz|essig|müsli|haferflocken|honig|marmelade|kaffee|tee|kekse|schokolade|makarna|pirinç|un|şeker|yağ|tuz|bal|reçel|çay|kahve|bisküvi|çikolata|mercimek|nasi|beras|tepung|gula|minyak|garam|kecap|kopi|teh|mie|mi|biskut|макарон|рис|мука|сахар|масло раст|соль|крупа|гречк|овсян|чай|кофе|печень|шоколад|米|パスタ|小麦粉|砂糖|塩|油|醤油|味噌|お茶|コーヒー|チョコ|麺|쌀|파스타|밀가루|설탕|소금|기름|간장|고추장|라면|커피|녹차|초콜릿|面条|麵|米饭|大米|面粉|糖|盐|鹽|油|酱油|醬油|醋|茶|咖啡|巧克力|饼干|चावल|आटा|चीनी|नमक|तेल|दाल|मसाला|चाय|कॉफी|बिस्कुट|چاول|آٹا|چینی|نمک|تیل|دال|مصالحہ|چائے|کافی|بسکٹ|أرز|رز|طحين|دقيق|سكر|ملح|زيت|معكرونة|عدس|حمص|شاي|قهوة|بسكويت|شوكولاتة|عسل',
  drinks: 'orange juice|apple juice|fruit juice|water|juice|cola|coke|lemonade|soda|beer|wine|squash|agua|zumo|jugo|refresco|cerveza|vino|acqua|succo|birra|eau|jus|bière|vin|wasser|saft|bier|wein|limo|su|meyve suyu|bira|şarap|air|jus|вода|сок|пиво|вино|水|ジュース|ビール|ワイン|생수|주스|맥주|와인|矿泉水|果汁|啤酒|葡萄酒|पानी|जूस|پانی|جوس|ماء|مياه|عصير',
  household:
    'washing-up|washing up|dish soap|detergent|bleach|bin bags|bin bag|kitchen roll|paper towel|toilet roll|toilet paper|sponge|foil|cling film|batteries|light bulb|cleaner|laundry|fabric softener|lavavajillas|detergente|lejía|papel higiénico|esponja|detersivo|carta igienica|spugna|liquide vaisselle|lessive|papier toilette|éponge|spülmittel|waschmittel|toilettenpapier|klopapier|schwamm|müllbeutel|deterjan|çamaşır suyu|tuvalet kağıdı|sünger|sabun cuci|deterjen|tisu|моющ|порошок|туалетная бумага|губк|洗剤|トイレットペーパー|スポンジ|세제|휴지|화장지|스펀지|洗洁精|洗衣液|卫生纸|衛生紙|纸巾|डिटर्जेंट|साबुन|ٹشو|صابن|منظف|مناديل|ورق تواليت',
  personal:
    'shampoo|conditioner|soap|toothpaste|toothbrush|deodorant|razor|shaving|tampons|pads|plasters|paracetamol|ibuprofen|vitamins|lotion|sunscreen|nappies|diapers|wipes|champú|jabón|pasta de dientes|cepillo|desodorante|bagnoschiuma|sapone|dentifricio|spazzolino|shampooing|savon|dentifrice|brosse à dents|zahnpasta|zahnbürste|seife|deo|şampuan|sabun|diş macunu|diş fırçası|sampo|pasta gigi|sikat gigi|шампун|мыло|зубная паста|зубная щетка|дезодорант|シャンプー|石鹸|歯磨き粉|歯ブラシ|샴푸|비누|치약|칫솔|洗发水|洗髮精|香皂|牙膏|牙刷|शैम्पू|टूथपेस्ट|ब्रश|شیمپو|ٹوتھ پیسٹ|شامبو|معجون أسنان|فرشاة أسنان',
};

const SPACELESS = /[぀-ヿ一-鿿가-힯؀-ۿऀ-ॿ]/;

// Built once. Latin and Cyrillic words match at a word start (so plurals work); short
// ones must be the whole word ("tea" but not "teaspoon"). Other scripts match anywhere.
const LISTS = Object.entries(W).map(([id, words]) => ({
  id: id as AisleId,
  words: words
    .split('|')
    .filter((x) => x && !x.endsWith('_x'))
    .map((w) => {
      if (SPACELESS.test(w)) return { w, test: (t: string) => t.includes(w) };
      const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`[\\s(,/-]${esc}${w.length <= 3 ? '(?=[\\s,.)/-])' : ''}`, 'i');
      return { w, test: (t: string) => re.test(t) };
    }),
}));
const fold = (s: string) => s.toLowerCase().normalize('NFKC');

// A guess tries every word in the lists, and a shopping list asks again on every redraw: each name is looked up once.
const guesses = new Map<string, AisleId>();
/** The start of a name says what it is. Searching a whole pasted page would freeze the list. */
const NAME_LENGTH = 200;

/** Which aisle an item goes in, from its name. Unknown things go under Other. */
export function guessAisle(title: string): AisleId {
  const name = title.slice(0, NAME_LENGTH);
  const known = guesses.get(name);
  if (known) return known;
  const t = ` ${fold(name)} `;
  let best: { id: AisleId; len: number } | null = null;
  for (const { id, words } of LISTS) {
    for (const { w, test } of words) {
      // The longest match wins: "peanut butter" is the cupboard, not dairy.
      if ((!best || w.length > best.len) && test(t)) best = { id, len: w.length };
    }
  }
  const aisle = best?.id ?? 'other';
  if (guesses.size >= 1000) guesses.clear();
  guesses.set(name, aisle);
  return aisle;
}

export const isAisle = (x: unknown): x is AisleId => AISLES.some((a) => a.id === x);

/** The aisle for an item: your choice, then what you chose for the same name before, then a guess. */
export function aisleFor(item: { title: string; aisle?: string | null }, memory: Record<string, string> = {}): AisleId {
  if (isAisle(item.aisle)) return item.aisle;
  const remembered = memory[item.title.trim().toLowerCase()];
  return isAisle(remembered) ? remembered : guessAisle(item.title);
}

import { Category, FoodItem } from '../types';

/**
 * Bidirectional synonym groups covering Hinglish, Hindi (Devanagari),
 * and common Indian grocery spellings/terms.
 */
const SYNONYM_GROUPS: string[][] = [
  ['milk', 'dudh', 'doodh', 'duudh', 'dud', 'dood', 'dairy', 'दूध'],
  ['curd', 'dahi', 'yogurt', 'yoghurt', 'दही'],
  ['buttermilk', 'chaas', 'chaach', 'chach', 'mattha', 'lassi', 'छाछ', 'लस्सी'],
  ['paneer', 'panir', 'cottage cheese', 'पनीर'],
  ['butter', 'makkhan', 'makhan', 'amul butter', 'मक्खन'],
  ['ghee', 'ghi', 'clarified butter', 'घी'],
  ['cream', 'malai', 'मलाई'],
  ['cheese', 'chees', 'cheez', 'चीज'],

  ['flour', 'atta', 'aata', 'aatta', 'wheat', 'gehu', 'gehun', 'chakki', 'आटा', 'गेहूं'],
  ['maida', 'refined flour', 'मैदा'],
  ['besan', 'gram flour', 'बेसन'],
  ['suji', 'sooji', 'rava', 'semolina', 'सूजी', 'रवा'],
  ['rice', 'chawal', 'chaawal', 'chaval', 'basmati', 'चावल'],
  ['poha', 'chura', 'chivda', 'flattened rice', 'पोहा', 'चूड़ा'],
  ['sabudana', 'sago', 'साबूदाना'],
  ['daliya', 'dalia', 'broken wheat', 'दलिया'],
  ['oats', 'otmeal', 'ओट्स'],

  ['dal', 'daal', 'lentil', 'lentils', 'pulse', 'pulses', 'arhar', 'toor', 'tur', 'moong', 'mung', 'masoor', 'urad', 'chana', 'rajma', 'दाल', 'राजमा'],
  ['sugar', 'chini', 'cheeni', 'shakkar', 'sakar', 'चीनी', 'शक्कर'],
  ['jaggery', 'gud', 'gur', 'गुड़'],
  ['honey', 'shahad', 'shehad', 'madhu', 'शहद'],
  ['salt', 'namak', 'sendha', 'नमक'],
  ['oil', 'tel', 'mustard', 'sarson', 'sarso', 'refined', 'sunflower', 'soybean', 'fortune', 'तेल', 'सरसों'],

  ['tea', 'chai', 'chay', 'patti', 'chai patti', 'चाय'],
  ['coffee', 'kofi', 'nescafe', 'bru', 'कॉफी'],
  ['water', 'pani', 'paani', 'mineral water', 'bisleri', 'पानी'],
  ['juice', 'jus', 'ras', 'frooti', 'real', 'tropicana', 'जूस'],
  ['cold drink', 'colddrink', 'soft drink', 'soda', 'coke', 'coca cola', 'pepsi', 'sprite', 'thums up', 'fanta', 'limca', 'mountain dew', 'कोल्ड ड्रिंक'],

  ['biscuit', 'biskut', 'biscut', 'cookie', 'cookies', 'parle', 'oreo', 'good day', 'marie', 'बिस्कुट'],
  ['bread', 'bred', 'roti', 'pav', 'bun', 'toast', 'rusk', 'ब्रेड', 'पाव', 'रस्क'],
  ['cake', 'kek', 'pastry', 'केक'],
  ['chips', 'chip', 'wafer', 'lays', 'kurkure', 'bingo', 'namkeen', 'bhujia', 'mixture', 'snack', 'snacks', 'चिप्स', 'नमकीन', 'भुजिया'],
  ['noodles', 'noodle', 'maggi', 'maggie', 'megi', 'yippee', 'pasta', 'macaroni', 'मैगी', 'नूडल्स', 'पास्ता'],
  ['chocolate', 'choklet', 'choco', 'cadbury', 'dairy milk', 'kitkat', 'munch', 'perk', '5 star', 'चॉकलेट'],
  ['ice cream', 'icecream', 'kulfi', 'cone', 'आइसक्रीम', 'कुल्फी'],
  ['sauce', 'ketchup', 'sos', 'jam', 'pickle', 'achar', 'achaar', 'अचार', 'सॉस'],

  ['egg', 'eggs', 'anda', 'ande', 'andaa', 'अंडा', 'अंडे'],
  ['chicken', 'murga', 'murgi', 'meat', 'चिकन'],
  ['fish', 'machli', 'machhli', 'मछली'],

  ['onion', 'onions', 'pyaz', 'pyaaz', 'piyaz', 'kanda', 'प्याज', 'कांदा'],
  ['potato', 'potatoes', 'aloo', 'alu', 'aalu', 'aaloo', 'आलू'],
  ['tomato', 'tomatoes', 'tamatar', 'tamater', 'टमाटर'],
  ['garlic', 'lahsun', 'lehsun', 'lasan', 'लहसुन'],
  ['ginger', 'adrak', 'अदरक'],
  ['chilli', 'chili', 'mirch', 'mirchi', 'hari mirch', 'lal mirch', 'मिर्च'],
  ['coriander', 'dhaniya', 'dhania', 'dhanya', 'धनिया'],
  ['turmeric', 'haldi', 'हल्दी'],
  ['cumin', 'jeera', 'zira', 'जीरा'],
  ['spice', 'spices', 'masala', 'garam masala', 'sabji masala', 'मसाला'],
  ['lemon', 'lime', 'nimbu', 'nibu', 'नींबू'],
  ['peas', 'matar', 'mutter', 'मटर'],
  ['cauliflower', 'cabbage', 'gobhi', 'gobi', 'patta gobhi', 'phool gobhi', 'गोभी'],
  ['spinach', 'palak', 'पालक'],
  ['brinjal', 'eggplant', 'baingan', 'baigan', 'बैंगन'],
  ['okra', 'ladyfinger', 'bhindi', 'भिंडी'],
  ['carrot', 'gajar', 'गाजर'],
  ['cucumber', 'kheera', 'khira', 'खीरा'],
  ['radish', 'mooli', 'muli', 'मूली'],
  ['capsicum', 'shimla', 'shimla mirch', 'शिमला मिर्च'],
  ['vegetable', 'vegetables', 'sabji', 'sabzi', 'bhaji', 'सब्जी'],

  ['fruit', 'fruits', 'phal', 'fal', 'फल'],
  ['banana', 'kela', 'kele', 'केला'],
  ['apple', 'seb', 'sev', 'सेब'],
  ['mango', 'aam', 'आम'],
  ['orange', 'santara', 'narangi', 'संतरा'],
  ['grapes', 'angoor', 'angur', 'अंगूर'],
  ['pomegranate', 'anar', 'anaar', 'अनार'],
  ['papaya', 'papita', 'पपीता'],
  ['guava', 'amrood', 'amrud', 'अमरूद'],
  ['coconut', 'nariyal', 'narial', 'नारियल'],

  ['dry fruit', 'dryfruit', 'kaju', 'cashew', 'badam', 'almond', 'kishmish', 'raisin', 'pista', 'akhrot', 'walnut', 'makhana', 'काजू', 'बादाम', 'किशमिश', 'मखाना'],

  ['soap', 'sabun', 'saabun', 'detergent', 'surf', 'washing powder', 'tide', 'rin', 'wheel', 'vim', 'साबुन', 'सर्फ'],
  ['shampoo', 'sampu', 'shampu', 'conditioner', 'शैम्पू'],
  ['toothpaste', 'paste', 'manjan', 'colgate', 'pepsodent', 'brush', 'toothbrush', 'मंजन', 'पेस्ट'],
  ['hair oil', 'coconut oil', 'parachute', 'jasmine'],
  ['diaper', 'pampers', 'baby wipes', 'pad', 'sanitary', 'whisper', 'stayfree'],
  ['incense', 'agarbatti', 'agarbati', 'dhoop', 'puja', 'pooja', 'camphor', 'kapoor', 'अगरबत्ती', 'कपूर'],
  ['matchbox', 'matches', 'machis', 'candle', 'mombatti', 'माचिस', 'मोमबत्ती'],
];

/** Lowercase, strip punctuation, normalize whitespace (keeps Devanagari intact). */
export function cleanText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fold common Hinglish / English phonetic spelling variants so e.g.
 * "doodh", "duudh", "dudh" -> "dud" and "cheeni", "chini" -> "cini".
 */
function phoneticKey(word: string): string {
  let w = cleanText(word);
  if (!w) return '';
  // Skip phonetic folding for non-Latin scripts (e.g. Hindi Devanagari)
  if (!/[a-z]/.test(w)) return w;

  w = w
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/oo/g, 'u')
    .replace(/ee/g, 'i')
    .replace(/aa/g, 'a')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/th/g, 't')
    .replace(/zh/g, 'j')
    .replace(/z/g, 'j')
    .replace(/w/g, 'v')
    .replace(/q/g, 'k');

  // Collapse repeated letters: "duuud" -> "dud"
  w = w.replace(/(.)\1+/g, '$1');
  return w;
}

/** Lightweight Levenshtein distance for short typo tolerance. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 2) return 3;

  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

// Pre-build lookup map: normalized term & phonetic key -> all terms in its synonym group
const TERM_TO_GROUP = new Map<string, Set<string>>();
const PHONETIC_TO_GROUP = new Map<string, Set<string>>();

for (const group of SYNONYM_GROUPS) {
  const normalizedSet = new Set(group.map(cleanText).filter(Boolean));
  for (const term of normalizedSet) {
    const existing = TERM_TO_GROUP.get(term);
    if (existing) {
      normalizedSet.forEach((t) => existing.add(t));
    } else {
      TERM_TO_GROUP.set(term, new Set(normalizedSet));
    }

    const pKey = phoneticKey(term);
    if (pKey) {
      const existingP = PHONETIC_TO_GROUP.get(pKey);
      if (existingP) {
        normalizedSet.forEach((t) => existingP.add(t));
      } else {
        PHONETIC_TO_GROUP.set(pKey, new Set(normalizedSet));
      }
    }
  }
}

/**
 * Expand a user query into related search terms (exact + phonetic + Hinglish/Hindi synonyms).
 * Also returns the primary canonical English term if matched via synonym (for UI hint).
 */
export function expandSearchQuery(rawQuery: string): {
  terms: string[];
  phoneticTerms: string[];
  canonicalHint: string | null;
} {
  const cleaned = cleanText(rawQuery);
  if (!cleaned) return { terms: [], phoneticTerms: [], canonicalHint: null };

  const expanded = new Set<string>([cleaned]);
  let canonicalHint: string | null = null;

  const checkPhrase = (phrase: string) => {
    const direct = TERM_TO_GROUP.get(phrase);
    if (direct) {
      direct.forEach((t) => expanded.add(t));
      const first = direct.values().next().value;
      if (first && first !== phrase && !canonicalHint) {
        canonicalHint = first;
      }
      return true;
    }

    const pKey = phoneticKey(phrase);
    const byPhonetic = pKey ? PHONETIC_TO_GROUP.get(pKey) : undefined;
    if (byPhonetic) {
      byPhonetic.forEach((t) => expanded.add(t));
      const first = byPhonetic.values().next().value;
      if (first && first !== phrase && !canonicalHint) {
        canonicalHint = first;
      }
      return true;
    }
    return false;
  };

  // Try whole query first (handles multi-word terms like "cold drink", "chai patti")
  const matchedWhole = checkPhrase(cleaned);

  // Also check individual words so "amul dudh" expands "dudh" -> "milk"
  const words = cleaned.split(' ').filter(Boolean);
  for (const word of words) {
    expanded.add(word);
    if (!matchedWhole || words.length > 1) {
      checkPhrase(word);
    }
  }

  // Fuzzy match against known synonym dictionary keys for typos like "doudh" or "dduuh"
  if (cleaned.length >= 3 && !canonicalHint) {
    const qPhonetic = phoneticKey(cleaned);
    for (const [key, group] of TERM_TO_GROUP.entries()) {
      if (key.includes(' ') || !/[a-z]/.test(key)) continue;
      if (editDistance(qPhonetic, phoneticKey(key)) <= 1 && Math.abs(key.length - cleaned.length) <= 2) {
        group.forEach((t) => expanded.add(t));
        const first = group.values().next().value;
        if (first && first !== cleaned) {
          canonicalHint = first;
        }
        break;
      }
    }
  }

  const terms = Array.from(expanded);
  const phoneticTerms = Array.from(new Set(terms.map(phoneticKey).filter((k) => k.length >= 2)));

  return { terms, phoneticTerms, canonicalHint };
}

function scoreMatch(haystackRaw: string, rawQuery: string, terms: string[], phoneticTerms: string[]): number {
  const haystack = cleanText(haystackRaw);
  if (!haystack) return 0;

  const cleanedQuery = cleanText(rawQuery);
  const words = haystack.split(' ').filter(Boolean);

  // Strongest: direct exact or substring match on user's original query
  if (haystack === cleanedQuery) return 100;
  if (haystack.startsWith(cleanedQuery)) return 90;
  if (haystack.includes(cleanedQuery)) return 80;

  // Next: expanded synonym match (e.g. "dudh" / "doodh" -> "milk")
  let best = 0;
  for (const term of terms) {
    if (!term || term === cleanedQuery) continue;
    if (words.includes(term)) {
      best = Math.max(best, 72);
    } else if (haystack.includes(term)) {
      best = Math.max(best, 62);
    }
  }
  if (best > 0) return best;

  // Next: phonetic / typo match on individual words
  for (const word of words) {
    const wKey = phoneticKey(word);
    if (!wKey) continue;
    for (const pTerm of phoneticTerms) {
      if (wKey === pTerm) {
        best = Math.max(best, 55);
      } else if (pTerm.length >= 3 && wKey.startsWith(pTerm)) {
        best = Math.max(best, 48);
      } else if (pTerm.length >= 4 && editDistance(wKey, pTerm) <= 1) {
        best = Math.max(best, 38);
      }
    }
  }

  return best;
}

export function smartSearchItems(
  items: FoodItem[],
  categories: Category[],
  rawQuery: string
): { results: FoodItem[]; canonicalHint: string | null } {
  const cleaned = cleanText(rawQuery);
  if (!cleaned) return { results: [], canonicalHint: null };

  const { terms, phoneticTerms, canonicalHint } = expandSearchQuery(rawQuery);

  const catNameById = new Map<string, string>();
  const subCatNameById = new Map<string, string>();
  for (const c of categories) {
    catNameById.set(c.id, c.name || '');
    for (const sc of c.subCategories || []) {
      subCatNameById.set(sc.id, sc.name || '');
    }
  }

  const scored: Array<{ item: FoodItem; score: number }> = [];

  for (const item of items) {
    const nameScore = scoreMatch(item.name || '', rawQuery, terms, phoneticTerms) * 1.4;
    const catScore = scoreMatch(catNameById.get(item.categoryId) || '', rawQuery, terms, phoneticTerms) * 0.9;
    const subCatScore = item.subCategoryId
      ? scoreMatch(subCatNameById.get(item.subCategoryId) || '', rawQuery, terms, phoneticTerms) * 0.9
      : 0;
    const descScore = scoreMatch(item.description || '', rawQuery, terms, phoneticTerms) * 0.6;

    const topScore = Math.max(nameScore, catScore, subCatScore, descScore);
    if (topScore > 0) {
      scored.push({ item, score: topScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return { results: scored.map((s) => s.item), canonicalHint };
}

export function smartSearchCategories(categories: Category[], rawQuery: string): Category[] {
  const cleaned = cleanText(rawQuery);
  if (!cleaned) return [];

  const { terms, phoneticTerms } = expandSearchQuery(rawQuery);
  const scored: Array<{ cat: Category; score: number }> = [];

  for (const cat of categories) {
    const s = scoreMatch(cat.name || '', rawQuery, terms, phoneticTerms);
    if (s > 0) {
      scored.push({ cat, score: s });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.cat);
}

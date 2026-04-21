// 30 crops with multi-language names + search aliases
export type Crop = { id: string; en: string; hi: string; pa: string; aliases: string[]; emoji: string };

export const CROPS: Crop[] = [
  { id: 'wheat', en: 'Wheat', hi: 'गेहूं', pa: 'ਕਣਕ', aliases: ['kanak', 'gehu', 'gehun'], emoji: '🌾' },
  { id: 'paddy', en: 'Paddy / Rice', hi: 'धान', pa: 'ਝੋਨਾ', aliases: ['dhan', 'rice', 'jhona'], emoji: '🌾' },
  { id: 'cotton', en: 'Cotton', hi: 'कपास', pa: 'ਕਪਾਹ', aliases: ['narma', 'kapas'], emoji: '🤍' },
  { id: 'sugarcane', en: 'Sugarcane', hi: 'गन्ना', pa: 'ਗੰਨਾ', aliases: ['ganna'], emoji: '🎋' },
  { id: 'maize', en: 'Maize', hi: 'मक्का', pa: 'ਮੱਕੀ', aliases: ['makka', 'corn'], emoji: '🌽' },
  { id: 'mustard', en: 'Mustard', hi: 'सरसों', pa: 'ਸਰੋਂ', aliases: ['sarson', 'rai'], emoji: '🌼' },
  { id: 'moong', en: 'Moong Dal', hi: 'मूंग', pa: 'ਮੂੰਗ', aliases: ['green gram'], emoji: '🫘' },
  { id: 'chana', en: 'Chana / Chickpea', hi: 'चना', pa: 'ਛੋਲੇ', aliases: ['gram', 'chole'], emoji: '🫘' },
  { id: 'arhar', en: 'Arhar / Tur', hi: 'अरहर', pa: 'ਅਰਹਰ', aliases: ['tur', 'pigeon pea'], emoji: '🫘' },
  { id: 'masoor', en: 'Masoor', hi: 'मसूर', pa: 'ਮਸਰ', aliases: ['lentil'], emoji: '🫘' },
  { id: 'urad', en: 'Urad', hi: 'उड़द', pa: 'ਮਾਂਹ', aliases: ['black gram'], emoji: '🫘' },
  { id: 'soybean', en: 'Soybean', hi: 'सोयाबीन', pa: 'ਸੋਇਆਬੀਨ', aliases: ['soya'], emoji: '🫛' },
  { id: 'groundnut', en: 'Groundnut', hi: 'मूंगफली', pa: 'ਮੂੰਗਫਲੀ', aliases: ['peanut'], emoji: '🥜' },
  { id: 'sunflower', en: 'Sunflower', hi: 'सूरजमुखी', pa: 'ਸੂਰਜਮੁਖੀ', aliases: [], emoji: '🌻' },
  { id: 'onion', en: 'Onion', hi: 'प्याज', pa: 'ਪਿਆਜ਼', aliases: ['pyaz', 'kanda'], emoji: '🧅' },
  { id: 'potato', en: 'Potato', hi: 'आलू', pa: 'ਆਲੂ', aliases: ['aloo'], emoji: '🥔' },
  { id: 'tomato', en: 'Tomato', hi: 'टमाटर', pa: 'ਟਮਾਟਰ', aliases: ['tamatar'], emoji: '🍅' },
  { id: 'garlic', en: 'Garlic', hi: 'लहसुन', pa: 'ਲਸਣ', aliases: ['lahsun'], emoji: '🧄' },
  { id: 'cauliflower', en: 'Cauliflower', hi: 'फूलगोभी', pa: 'ਫੁੱਲ ਗੋਭੀ', aliases: ['gobi'], emoji: '🥦' },
  { id: 'mango', en: 'Mango', hi: 'आम', pa: 'ਅੰਬ', aliases: ['aam'], emoji: '🥭' },
  { id: 'banana', en: 'Banana', hi: 'केला', pa: 'ਕੇਲਾ', aliases: ['kela'], emoji: '🍌' },
  { id: 'guava', en: 'Guava', hi: 'अमरूद', pa: 'ਅਮਰੂਦ', aliases: ['amrud'], emoji: '🟢' },
  { id: 'pomegranate', en: 'Pomegranate', hi: 'अनार', pa: 'ਅਨਾਰ', aliases: ['anar'], emoji: '🍎' },
  { id: 'turmeric', en: 'Turmeric', hi: 'हल्दी', pa: 'ਹਲਦੀ', aliases: ['haldi'], emoji: '🟡' },
  { id: 'coriander', en: 'Coriander', hi: 'धनिया', pa: 'ਧਨੀਆ', aliases: ['dhaniya'], emoji: '🌿' },
  { id: 'chili', en: 'Chili', hi: 'मिर्च', pa: 'ਮਿਰਚ', aliases: ['mirch'], emoji: '🌶️' },
  { id: 'cumin', en: 'Cumin', hi: 'जीरा', pa: 'ਜੀਰਾ', aliases: ['jeera'], emoji: '🫚' },
  { id: 'barley', en: 'Barley', hi: 'जौ', pa: 'ਜੌਂ', aliases: ['jau'], emoji: '🌾' },
  { id: 'bajra', en: 'Bajra', hi: 'बाजरा', pa: 'ਬਾਜਰਾ', aliases: ['pearl millet'], emoji: '🌾' },
  { id: 'jowar', en: 'Jowar', hi: 'ज्वार', pa: 'ਜਵਾਰ', aliases: ['sorghum'], emoji: '🌾' },
];

export function searchCrops(q: string, lang: 'en' | 'hi' | 'pa' = 'en'): Crop[] {
  if (!q) return CROPS;
  const needle = q.toLowerCase().trim();
  return CROPS.filter((c) =>
    c.id.includes(needle) ||
    c.en.toLowerCase().includes(needle) ||
    c.hi.includes(needle) ||
    c.pa.includes(needle) ||
    c.aliases.some((a) => a.toLowerCase().includes(needle))
  );
}

export function cropLabel(c: Crop, lang: 'en' | 'hi' | 'pa' = 'en'): string {
  return c[lang] || c.en;
}

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Bihar', 'Chhattisgarh', 'Delhi', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

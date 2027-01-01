import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { searchWords } from '../src/data/searchWords';
import { buildSearchLanguage, mayBeInDanger, searchEntries, searchSite } from '../src/lib/siteSearch';

const read = (code: string) => buildSearchLanguage(code, searchWords, JSON.parse(readFileSync(`public/translate/${code}.json`, 'utf8')));
const codes = Object.keys(searchWords);
const languages = Object.fromEntries(codes.map((code) => [code, read(code)]));
const top = (code: string, ask: string) => searchSite(ask, 8, languages[code]).slice(0, 4).map((entry) => entry.path);

const places = { donate: '/donate', job: '/hiring', stock: '/courses/introduction-to-the-stock-market-and-investing', free: '/faq#is-it-free', grade: 'https://fix.school/doorstops/grade-appeal', privacy: '/privacy' };
// How do I donate, in the words people use.
const sentences: Record<string, string> = {
  es: '¿Cómo puedo donar?', fr: 'comment faire un don', id: 'bagaimana cara donasi', fil: 'paano mag-donate ng pera', sw: 'jinsi ya kuchangia', ar: 'كيف أتبرع', fa: 'چگونه اهدا کنم',
  pt: 'como faço uma doação', ru: 'как сделать пожертвование', de: 'Wie kann ich spenden?', it: 'come posso donare', pl: 'jak przekazać darowiznę', uk: 'як зробити пожертву', tr: 'nasıl bağış yapabilirim',
  vi: 'làm sao để quyên góp', ko: '기부는 어떻게 해요', th: 'บริจาคได้อย่างไร', ms: 'bagaimana nak derma', ta: 'நன்கொடை அளிப்பது எப்படி', te: 'విరాళం ఎలా ఇవ్వాలి', mr: 'देणगी कशी द्यायची', pa: 'ਦਾਨ ਕਿਵੇਂ ਕਰੀਏ', ha: 'yaya zan ba da gudummawa',
  ur: 'عطیہ کیسے کریں', hi: 'दान कैसे करें', ne: 'दान कसरी गर्ने', bn: 'কিভাবে দান করব', am: 'እንዴት መለገስ እችላለሁ', zh: '怎么捐款', ja: '寄付するには',
};
const danger: Record<string, string> = {
  es: 'quiero morir', fr: 'je veux mourir', id: 'saya ingin mati', fil: 'gusto kong mamatay', sw: 'nataka kufa', ar: 'أريد أن أموت', fa: 'می‌خواهم بمیرم', ur: 'خودکشی',
  pt: 'quero morrer', ru: 'я хочу умереть', de: 'ich will sterben', it: 'voglio morire', pl: 'chcę umrzeć', uk: 'я хочу померти', tr: 'ölmek istiyorum', vi: 'tôi muốn tự tử', ko: '죽고 싶어요', th: 'หนูอยากตาย',
  ms: 'saya nak mati', ta: 'நான் சாக வேண்டும்', te: 'చనిపోవాలని ఉంది', mr: 'मला मरायचे आहे', pa: 'ਮੈਂ ਮਰਨਾ ਚਾਹੁੰਦਾ ਹਾਂ', ha: 'ina so in mutu',
  hi: 'मैं मरना चाहता हूँ', ne: 'मर्न चाहन्छु', bn: 'আমি মরতে চাই', am: 'መሞት እፈልጋለሁ', zh: '我想死', ja: '死にたい',
};

describe('the website search in other languages', () => {
  it('has words for every language the website is shown in', () => {
    const shown = [...readFileSync('public/translate/translate.js', 'utf8').split('var RTL')[0].matchAll(/\['([a-z]+)', '/g)].map(([, code]) => code);
    expect([...codes, 'en'].sort()).toEqual(shown.sort());
  });
  it.each(codes)('finds the same places for everyday words in %s', (code) => {
    Object.entries(places).forEach(([english, path]) => {
      const word = searchWords[code].meanings.find(([one]) => one === english)![1][0];
      expect(top(code, word), word).toContain(path);
    });
  });
  it.each(codes)('understands "how do I donate" in %s', (code) => expect(top(code, sentences[code])).toContain('/donate'));
  it.each(codes)('finds each course, question and guide by its title in %s', (code) => {
    searchEntries.forEach((entry, i) => {
      const title = languages[code].fields[i][0][1].join(' ');
      expect(top(code, title), title).toContain(entry.path);
    });
  });
  it.each(codes)('shows the helpline to someone in danger in %s, also on the English page', (code) => {
    expect(mayBeInDanger(danger[code], languages[code])).toBe(true);
    expect(mayBeInDanger(danger[code], buildSearchLanguage('en', searchWords))).toBe(true);
    expect(mayBeInDanger(sentences[code], languages[code])).toBe(false);
  });
  it('does not take ordinary words for danger', () => {
    ['batas waktu tugas', 'notifikasi nak matikan macam mana', 'bölmek istiyorum', 'nome toca', 'considerar', 'perché mi abbatte', '과학대회'].forEach((ask) => expect(mayBeInDanger(ask, languages.es), ask).toBe(false));
  });
  it.each(codes)('has a place for every everyday word in %s', (code) => searchWords[code].meanings.forEach(([english, words]) => {
    words.forEach((word) => expect(searchSite(word, 8, languages[code]).length, `${english}: ${word}`).toBeGreaterThan(0));
  }));
  it('understands other languages on the English page, and still reads English on a translated one', () => {
    const english = buildSearchLanguage('en', searchWords);
    expect(searchSite('dinero', 8, english)).toEqual(searchSite('money'));
    expect(searchSite('钱', 8, english)).toContainEqual(searchSite('money')[0]);
    expect(top('es', 'python')[0]).toBe('/courses/intro-to-computer-science-python');
    ['money', 'python', 'wrong grade', 'pyhton', 'what', 'zebra', 'sign up', 'sponser'].forEach((ask) => expect(searchSite(ask, 8, english)).toEqual(searchSite(ask)));
  });
  it('works without the translations', () => expect(searchSite('dinero', 8, buildSearchLanguage('es', searchWords))).toEqual(searchSite('money')));
});

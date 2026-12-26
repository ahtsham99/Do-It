import { describe, expect, it } from '@jest/globals';

import { parseWhen } from '../parseWhen';

// 2026-11-29 is a Sunday.
const TODAY = '2026-11-29';
const w = (s: string, loc = 'en-GB') => parseWhen(s, loc, TODAY);

describe('parseWhen', () => {
  it('reads days and times in many languages', () => {
    expect(w('Llamar a mamá mañana a las 18:00', 'es-ES')).toMatchObject({ title: 'Llamar a mamá', date: '2026-11-30', time: '18:00' });
    expect(w('Appeler maman demain à 18h30', 'fr-FR')).toMatchObject({ title: 'Appeler maman', date: '2026-11-30', time: '18:30' });
    expect(w('Mama anrufen morgen um 18 Uhr', 'de-DE')).toMatchObject({ title: 'Mama anrufen', date: '2026-11-30', time: '18:00' });
    expect(w('Chiamare mamma domani alle 18', 'it-IT')).toMatchObject({ title: 'Chiamare mamma', date: '2026-11-30', time: '18:00' });
    expect(w('Annemi ara yarın saat 18:00', 'tr-TR')).toMatchObject({ title: 'Annemi ara', date: '2026-11-30', time: '18:00' });
    expect(w('Telepon ibu besok jam 18.00', 'id-ID')).toMatchObject({ title: 'Telepon ibu', date: '2026-11-30', time: '18:00' });
    expect(w('Позвонить маме завтра в 18:00', 'ru-RU')).toMatchObject({ title: 'Позвонить маме', date: '2026-11-30', time: '18:00' });
    expect(w('明日 午後6時 母に電話', 'ja-JP')).toMatchObject({ title: '母に電話', date: '2026-11-30', time: '18:00' });
    expect(w('내일 오후 6시 엄마한테 전화', 'ko-KR')).toMatchObject({ title: '엄마한테 전화', date: '2026-11-30', time: '18:00' });
    expect(w('明天下午6点给妈妈打电话', 'zh-CN')).toMatchObject({ title: '给妈妈打电话', date: '2026-11-30', time: '18:00' });
    expect(w('माँ को फ़ोन कल 6 बजे', 'hi-IN')).toMatchObject({ title: 'माँ को फ़ोन', date: '2026-11-30', time: '06:00' });
    expect(w('اتصل بأمي غدا الساعة ٦', 'ar')).toMatchObject({ title: 'اتصل بأمي', date: '2026-11-30', time: '18:00' });
  });

  it('handles weekdays, tonight, next week and "in 2 hours"', () => {
    expect(w('Zahnarzt Freitag', 'de-DE')).toMatchObject({ title: 'Zahnarzt', date: '2026-12-04' });
    expect(w('Lire ce soir', 'fr-FR')).toMatchObject({ title: 'Lire', date: TODAY, time: '20:00' });
    expect(w('Pagar renta la próxima semana', 'es-ES')).toMatchObject({ title: 'Pagar renta', date: '2026-12-06' });
    expect(w('Check the oven in 2 hours')).toMatchObject({ title: 'Check the oven', inMinutes: 120 });
    expect(w('Pasado mañana dentista', 'es-ES')).toMatchObject({ title: 'dentista', date: '2026-12-01' });
  });

  it('reads times with spaces in them', () => {
    expect(w('給料 午後  6 時 半', 'ja-JP')).toMatchObject({ title: '給料', time: '18:30' });
    expect(w('회의  오후 6 시 30 분', 'ko-KR')).toMatchObject({ title: '회의', time: '18:30' });
    expect(w('开会  6点', 'zh-CN')).toMatchObject({ title: '开会', time: '06:00' });
  });

  it('leaves times that don’t exist in the title', () => {
    expect(w('开会 99点', 'zh-CN')).toEqual({ title: '开会 99点' });
    expect(w('회의 6시 75분', 'ko-KR').time).toBeUndefined();
  });

  // Long runs of spaces used to take four times as long for twice as many.
  it('doesn’t slow down on a long paste', () => {
    const start = Date.now();
    w(`a${' '.repeat(100_000)}点`);
    w(`a${' '.repeat(100_000)}시`);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('leaves English am/pm and plain words for the English parser', () => {
    expect(w('Call mum 6:30pm')).toMatchObject({ title: 'Call mum 6:30pm' });
    expect(w('Buy a morgenrock')).toMatchObject({ title: 'Buy a morgenrock' });
    expect(w('Return library books')).toEqual({ title: 'Return library books' });
  });
});

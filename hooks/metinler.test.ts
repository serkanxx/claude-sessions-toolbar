// Sözlük ve dil seçiminin testleri: yerel ayar / dil adı çözümü, ayar dosyasından tek alan, göreli
// zaman, ekran genişliği ve her dilin bütün yazıları vermesi.

import { expect, test } from 'claude-code/testing'

import type { AyrintiKodu, HataKodu } from '../types'
import {
  ayarAlani,
  DILLER,
  dilKodu,
  dilSec,
  ekranGenisligi,
  goreceZaman,
  masaustuOtomatikDili,
  METINLER,
  sistemDilleriniCoz,
} from './metinler'

test('yerel ayar ve dil adı sözlükteki dile çevrilir', () => {
  expect(dilKodu('tr')).toBe('tr')
  expect(dilKodu('tr-TR')).toBe('tr')
  expect(dilKodu('tr_TR.UTF-8')).toBe('tr')
  expect(dilKodu('en-US')).toBe('en')
  expect(dilKodu('de-DE')).toBe('de')
  expect(dilKodu('pt-BR')).toBe('pt')
  expect(dilKodu('es-419')).toBe('es')
  expect(dilKodu('ja-JP')).toBe('ja')
  expect(dilKodu('zh-Hans')).toBe('zh-Hans')
  expect(dilKodu('zh-Hant')).toBe('zh-Hant')
  expect(dilKodu('zh_CN.UTF-8')).toBe('zh-Hans')
  expect(dilKodu('zh-TW')).toBe('zh-Hant')
  expect(dilKodu('sr_RS@latin')).toBe(undefined)
  expect(dilKodu('turkish')).toBe('tr')
  expect(dilKodu('Türkçe')).toBe('tr')
  expect(dilKodu('Japanese')).toBe('ja')
  expect(dilKodu('C')).toBe(undefined)
  expect(dilKodu('C.UTF-8')).toBe(undefined)
  expect(dilKodu('am')).toBe(undefined)
  expect(dilKodu('')).toBe(undefined)
  expect(dilKodu(undefined)).toBe(undefined)
})

test('dil seçimi: sözlükte olan ilk kaynak, hiçbiri yoksa İngilizce', () => {
  expect(dilSec([undefined, 'am', 'fr_FR.UTF-8', 'tr'])).toBe('fr')
  expect(dilSec(['C', undefined])).toBe('en')
  expect(dilSec([])).toBe('en')
})

test('dil seçilmemiş Claude Desktop gibi: sistem dillerinden yalnız otomatik dillerle tam ya da temel eşleşme', () => {
  expect(masaustuOtomatikDili(['tr', 'en-US'])).toBe('en')
  expect(masaustuOtomatikDili(['tr-TR'])).toBe('en')
  expect(masaustuOtomatikDili(['de-AT', 'en-US'])).toBe('de')
  expect(masaustuOtomatikDili(['pt-PT'])).toBe('pt')
  expect(masaustuOtomatikDili(['es-419'])).toBe('es')
  expect(masaustuOtomatikDili(['ja'])).toBe('ja')
  expect(masaustuOtomatikDili(['ru-RU', 'fr-CA'])).toBe('fr')
  expect(masaustuOtomatikDili([])).toBe('en')
})

test('sistem dil listesi: Windows kayıt defteri ve macOS AppleLanguages çıktısı', () => {
  const reg = '\r\nHKEY_CURRENT_USER\\Control Panel\\International\\User Profile\r\n    Languages    REG_MULTI_SZ    tr\\0en-US\r\n\r\n'
  expect(sistemDilleriniCoz(reg)).toEqual(['tr', 'en-US'])
  expect(sistemDilleriniCoz('    PreferredUILanguages    REG_MULTI_SZ    de-DE\r\n')).toEqual(['de-DE'])
  expect(sistemDilleriniCoz('(\n    "tr-TR",\n    en,\n    "zh-Hans-CN"\n)\n')).toEqual(['tr-TR', 'en', 'zh-Hans-CN'])
  expect(sistemDilleriniCoz('ERROR: The system was unable to find the specified registry key or value.')).toEqual([])
})

test('ayar dosyasından yalnız istenen üst düzey alan alınır', () => {
  const metin = JSON.stringify({ 'oauth:tokenCache': 'gizli', locale: 'tr', ic: { locale: 'de' } })
  expect(ayarAlani(metin, 'locale')).toBe('tr')
  expect(ayarAlani(JSON.stringify({ ic: { locale: 'de' } }), 'locale')).toBe(undefined)
  expect(ayarAlani('{"locale":5}', 'locale')).toBe(undefined)
  expect(ayarAlani('[]', 'locale')).toBe(undefined)
  expect(ayarAlani('bozuk', 'locale')).toBe(undefined)
})

test('göreli zaman seçili dilde', () => {
  const T = 100 * 24 * 60 * 60_000
  expect(goreceZaman(METINLER.tr, T - 5 * 60_000, T)).toBe('5 dk önce')
  expect(goreceZaman(METINLER.en, T - 5 * 60_000, T)).toBe('5 min ago')
  expect(goreceZaman(METINLER.de, T - 3 * 60 * 60_000, T)).toBe('vor 3 Std.')
  expect(goreceZaman(METINLER.tr, T - 10_000, T)).toBe('az önce')
  expect(goreceZaman(METINLER.tr, 0, T)).toBe('')
})

test('ekran genişliği: geniş Doğu Asya harfleri iki sütun', () => {
  expect(ekranGenisligi('Oturumlar')).toBe(9)
  expect(ekranGenisligi('Сеансы')).toBe(6)
  expect(ekranGenisligi('セッション')).toBe(10)
  expect(ekranGenisligi('会话')).toBe(4)
  expect(ekranGenisligi('세션')).toBe(4)
})

test('her dil bütün yazıları verir; kalıplar verilen değerleri içerir', () => {
  const ayrintiKodlari = Object.keys(METINLER.en.ayrinti) as Exclude<AyrintiKodu, ''>[]
  const hataKodlari = Object.keys(METINLER.en.hata) as HataKodu[]
  expect(DILLER.length).toBe(16)
  for (const dil of DILLER) {
    const m = METINLER[dil]
    const bos = (metin: string) => metin.trim() === ''
    expect([dil, bos(m.oturumlar), bos(m.cubuguKapat), bos(m.cubuguGoster), bos(m.aramaIpucu), bos(m.yenile), bos(m.basliksiz)]).toEqual([
      dil,
      false,
      false,
      false,
      false,
      false,
      false,
    ])
    const ozet = m.ozet(11, 22, 33)
    expect([dil, ozet.includes('11') && ozet.includes('22') && ozet.includes('33')]).toEqual([dil, true])
    const fazla = m.dahaFazla(30, 45)
    expect([dil, fazla.includes('30') && fazla.includes('45')]).toEqual([dil, true])
    expect([dil, m.bulunamadi('xyzq').includes('xyzq'), m.digerHesap('ab12cd').includes('ab12cd')]).toEqual([dil, true, true])
    expect([dil, ayrintiKodlari.every(k => !bos(m.ayrinti[k]))]).toEqual([dil, true])
    expect([
      dil,
      hataKodlari.every(k => m.hata[k]('KONUM', 'NEDEN').includes('NEDEN')),
      hataKodlari.filter(k => k !== 'tarama').every(k => m.hata[k]('KONUM', 'NEDEN').includes('KONUM')),
    ]).toEqual([dil, true, true])
    expect([dil, m.bildirim.panoya('KOMUT').includes('KOMUT'), m.bildirim.terminalAciliyor('KOMUT').includes('KOMUT')]).toEqual([
      dil,
      true,
      true,
    ])
    expect([dil, m.zaman.dk(7).includes('7'), m.zaman.yil(2).includes('2')]).toEqual([dil, true, true])
  }
})

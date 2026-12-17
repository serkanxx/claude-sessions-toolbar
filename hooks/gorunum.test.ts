// Ortak liste hesabının testleri: takılma, gizleme, sabitleme, sayım, tarih grupları, gruplama, kapalı
// gruplar ve sayfa.

import { expect, test } from 'claude-code/testing'

import type { OturumSatiri } from '../types'
import {
  epostayiBol,
  gorunumuKur,
  grupKapaliAnahtari,
  notParcalari,
  ozetSay,
  SABIT_GRUP,
  satirlariHazirla,
  takildiMi,
  tarihGrubu,
  TEK_GRUP,
} from './gorunum'
import type { GorunumGirdisi, GorunumSatiri } from './gorunum'

const DK = 60_000
const SIMDI = Date.parse('2026-12-17T12:00:00.000Z')
/** İstanbul: UTC+3 → getTimezoneOffset −180. */
const IST = -180

function satir(anahtar: string, ek: Partial<OturumSatiri> = {}): OturumSatiri {
  return {
    anahtar,
    kaynak: 'masaustu',
    baslik: anahtar,
    durum: 'tamamlandi',
    ayrinti: '',
    ayrintiKodu: '',
    hesapKimligi: 'h1',
    buHesap: true,
    masaustuKimligi: anahtar.slice(2),
    cliKimligi: `cli-${anahtar}`,
    calismaKlasoru: '/p',
    sonEtkinlik: SIMDI - DK,
    calismaYeri: '',
    buOturum: false,
    ortakHesaplar: [],
    esAnahtarlar: [],
    canli: false,
    durumZamani: 0,
    duzenlenen: [],
    cakismalar: [],
    ...ek,
  }
}

function girdi(satirlar: GorunumSatiri[], ek: Partial<GorunumGirdisi> = {}): GorunumGirdisi {
  return {
    satirlar,
    sorgu: '',
    filtre: 'tumu',
    grupModu: 'yok',
    kapaliGruplar: [],
    tamamlananGizle: false,
    adet: 30,
    simdi: SIMDI,
    ofsetDk: IST,
    aramaMetni: s => s.o.baslik,
    buHesap: 'h1',
    hesapAdi: k => k,
    ...ek,
  }
}

test('takıldı: açık oturum 10 dk onay bekliyor ya da tur 10 dk–24 sa önce yarıda kaldı; elle işaret ve tamamlanan değil', () => {
  const onay = satir('m:a', { durum: 'bekliyor', ayrintiKodu: 'onay-bekliyor', canli: true, durumZamani: SIMDI - 11 * DK })
  expect(takildiMi(onay, 'bekliyor', false, SIMDI)).toBe(true)
  expect(takildiMi({ ...onay, durumZamani: SIMDI - 5 * DK }, 'bekliyor', false, SIMDI)).toBe(false)
  expect(takildiMi({ ...onay, canli: false }, 'bekliyor', false, SIMDI)).toBe(false)
  expect(takildiMi(onay, 'bekliyor', true, SIMDI)).toBe(false)
  const yarim = satir('m:b', { durum: 'bekliyor', ayrintiKodu: 'tur-yarida', sonEtkinlik: SIMDI - 30 * DK })
  expect(takildiMi(yarim, 'bekliyor', false, SIMDI)).toBe(true)
  expect(takildiMi({ ...yarim, sonEtkinlik: SIMDI - 3 * DK }, 'bekliyor', false, SIMDI)).toBe(false)
  expect(takildiMi({ ...yarim, sonEtkinlik: SIMDI - 30 * 60 * DK }, 'bekliyor', false, SIMDI)).toBe(false)
  expect(takildiMi(yarim, 'tamamlandi', false, SIMDI)).toBe(false)
})

test('işaret, not ve gizleme birleştirilmiş satırın öbür anahtarından da okunur; yeni etkinlik gizlemeyi kaldırır', () => {
  const o = satir('m:yeni', { esAnahtarlar: ['m:eski'], sonEtkinlik: SIMDI - DK })
  const [s] = satirlariHazirla([o], { 'm:eski': { durum: 'bekliyor', zaman: 1 } }, { 'm:eski': { not: 'yarın #acil', sabit: 5 } }, { 'm:eski': SIMDI - DK }, SIMDI)
  expect(s?.etkin).toBe('bekliyor')
  expect(s?.elle).toBe(true)
  expect(s?.not).toBe('yarın #acil')
  expect(s?.sabit).toBe(5)
  expect(s?.gizli).toBe(true)
  const [geriGelen] = satirlariHazirla([{ ...o, sonEtkinlik: SIMDI }], {}, {}, { 'm:eski': SIMDI - DK }, SIMDI)
  expect(geriGelen?.gizli).toBe(false)
})

test('özet: gizlenenler sayılmaz; onay yalnız açık ve bekleyen; çakışma dosya başına', () => {
  const satirlar = satirlariHazirla(
    [
      satir('m:1', { durum: 'calisiyor', canli: true }),
      satir('m:2', { durum: 'bekliyor', ayrintiKodu: 'onay-bekliyor', canli: true, durumZamani: SIMDI - 20 * DK, cakismalar: [{ dosya: '/p/a.ts', oturumlar: ['m:3'] }] }),
      satir('m:3', { durum: 'bekliyor', cakismalar: [{ dosya: '/P/A.ts', oturumlar: ['m:2'] }] }),
      satir('m:4', { durum: 'bekliyor' }),
      satir('m:5', { durum: 'bekliyor', sonEtkinlik: SIMDI - 8 * 24 * 60 * DK }),
    ],
    {},
    {},
    { 'm:4': SIMDI },
    SIMDI,
  )
  // m:5 bir haftadan eski: çubuktaki ⌛ sayılmaz
  expect(ozetSay(satirlar, SIMDI)).toEqual({ calisan: 1, bekleyen: 2, onay: 1, takilan: 1, cakisma: 1 })
})

test('tarih grupları yerel takvim gününe göre (İstanbul)', () => {
  // Yerel saat 15:00 (UTC 12:00); yerel gece yarısı UTC 21:00 önceki gün
  expect(tarihGrubu(Date.parse('2026-12-16T21:30:00.000Z'), SIMDI, IST)).toBe('bugun')
  expect(tarihGrubu(Date.parse('2026-12-16T20:30:00.000Z'), SIMDI, IST)).toBe('dun')
  expect(tarihGrubu(Date.parse('2026-12-13T12:00:00.000Z'), SIMDI, IST)).toBe('buHafta')
  expect(tarihGrubu(Date.parse('2026-12-01T12:00:00.000Z'), SIMDI, IST)).toBe('buAy')
  expect(tarihGrubu(Date.parse('2026-10-01T12:00:00.000Z'), SIMDI, IST)).toBe('eski')
  // UTC'de aynı an başka güne düşer
  expect(tarihGrubu(Date.parse('2026-12-16T21:30:00.000Z'), SIMDI, 0)).toBe('dun')
})

test('görünüm: sabitlenenler en üstte; gruplar sırayla; kapalı grup satır göstermez; sayfa sınırı', () => {
  const satirlar = satirlariHazirla(
    [
      satir('m:bugun', { sonEtkinlik: SIMDI - DK }),
      satir('m:dun', { sonEtkinlik: SIMDI - 26 * 60 * DK, calismaYeri: 'wt1' }),
      satir('m:eski', { sonEtkinlik: SIMDI - 90 * 24 * 60 * DK, hesapKimligi: 'h2', buHesap: false }),
      satir('m:sabit', { sonEtkinlik: SIMDI - 40 * 24 * 60 * DK }),
      satir('m:calisan', { durum: 'calisiyor', sonEtkinlik: SIMDI - 50 * DK }),
    ],
    {},
    { 'm:sabit': { sabit: 1 } },
    {},
    SIMDI,
  )
  const tarih = gorunumuKur(girdi(satirlar, { grupModu: 'tarih' }))
  expect(tarih.gruplar.map(g => g.anahtar)).toEqual([SABIT_GRUP, 'bugun', 'dun', 'eski'])
  expect(tarih.gruplar[1]?.satirlar.map(s => s.o.anahtar)).toEqual(['m:calisan', 'm:bugun'])
  expect(tarih.sayilar).toEqual({ tumu: 5, calisiyor: 1, bekliyor: 0, tamamlandi: 4 })

  const worktree = gorunumuKur(girdi(satirlar, { grupModu: 'worktree' }))
  expect(worktree.gruplar.map(g => g.anahtar)).toEqual([SABIT_GRUP, '', 'wt1'])
  const hesap = gorunumuKur(girdi(satirlar, { grupModu: 'hesap' }))
  expect(hesap.gruplar.map(g => g.anahtar)).toEqual([SABIT_GRUP, 'h1', 'h2'])
  const yok = gorunumuKur(girdi(satirlar))
  expect(yok.gruplar.map(g => g.anahtar)).toEqual([SABIT_GRUP, TEK_GRUP])

  const kapali = gorunumuKur(girdi(satirlar, { grupModu: 'tarih', kapaliGruplar: [grupKapaliAnahtari('tarih', 'bugun')] }))
  expect(kapali.gruplar.find(g => g.anahtar === 'bugun')?.satirlar).toEqual([])
  expect(kapali.gruplar.find(g => g.anahtar === 'bugun')?.toplam).toBe(2)
  expect(kapali.toplam).toBe(3)

  const sayfa = gorunumuKur(girdi(satirlar, { grupModu: 'tarih', adet: 2 }))
  expect(sayfa.gosterilen).toBe(2)
  expect(sayfa.toplam).toBe(5)
  expect(sayfa.gruplar.map(g => g.anahtar)).toEqual([SABIT_GRUP, 'bugun'])

  const suzgec = gorunumuKur(girdi(satirlar, { filtre: 'calisiyor', sorgu: 'calisan' }))
  expect(suzgec.gosterilen).toBe(1)
})

test('"Tamamlananları gizle" açıkken tamamlananlar (sabit hariç) ve elle gizlenenler listede ve sayılarda yok; kapalıyken hepsi var', () => {
  const satirlar = satirlariHazirla(
    [
      satir('m:bitti'),
      satir('m:sabit-bitti'),
      satir('m:bekleyen', { durum: 'bekliyor' }),
      satir('m:gizli-bekleyen', { durum: 'bekliyor' }),
      satir('m:calisan', { durum: 'calisiyor' }),
    ],
    {},
    { 'm:sabit-bitti': { sabit: 1 } },
    { 'm:gizli-bekleyen': SIMDI },
    SIMDI,
  )
  const kapali = gorunumuKur(girdi(satirlar))
  expect(kapali.sayilar.tumu).toBe(5)
  expect(kapali.gizliSayisi).toBe(0)
  const acik = gorunumuKur(girdi(satirlar, { tamamlananGizle: true }))
  expect(acik.gruplar.flatMap(g => g.satirlar.map(s => s.o.anahtar))).toEqual(['m:sabit-bitti', 'm:calisan', 'm:bekleyen'])
  expect(acik.sayilar).toEqual({ tumu: 3, calisiyor: 1, bekliyor: 1, tamamlandi: 1 })
  expect(acik.gizliSayisi).toBe(2)
})

test('not parçaları: #sözcükler etiket', () => {
  expect(notParcalari('yarın bak #müşteri-x ve #acil')).toEqual([
    { metin: 'yarın bak ', etiket: false },
    { metin: '#müşteri-x', etiket: true },
    { metin: ' ve ', etiket: false },
    { metin: '#acil', etiket: true },
  ])
  expect(notParcalari('# yok')).toEqual([{ metin: '# yok', etiket: false }])
})

test('hesap e-postası ön ad ve @ sonrası olarak bölünür; aynı ön ad başka adreste varsa bütün kalır', () => {
  expect(epostayiBol('ali@ornek.com', ['ali@ornek.com', 'veli@ornek.com'])).toEqual(['ali', '@ornek.com'])
  // Aynı adres listede iki kez (iki kayıt aynı hesap) çakışma sayılmaz
  expect(epostayiBol('ali@ornek.com', ['ali@ornek.com', 'ALI@ornek.com'])).toEqual(['ali', '@ornek.com'])
  // ali@a.com ve Ali@b.com yalnız "ali" yazılsa karışır: ikisi de bütün
  expect(epostayiBol('ali@a.com', ['ali@a.com', 'Ali@b.com'])).toEqual(['ali@a.com', ''])
  expect(epostayiBol('Ali@b.com', ['ali@a.com', 'Ali@b.com'])).toEqual(['Ali@b.com', ''])
  // E-posta olmayanlar bölünmez
  expect(epostayiBol('Bu Kişi', [])).toEqual(['Bu Kişi', ''])
  expect(epostayiBol('@ornek.com', [])).toEqual(['@ornek.com', ''])
  expect(epostayiBol('ali@', [])).toEqual(['ali@', ''])
})

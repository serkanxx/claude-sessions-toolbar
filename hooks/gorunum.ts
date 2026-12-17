// Panelin, çubuktaki sayacın ve durum satırının ortak hesabı: gizleme → arama → süzgeç → sıralama →
// gruplama → kapalı gruplar → sayfa; ayrıca sayılar. Saf işlevler ($ yok): üçü aynı sayıları görür.

import type { DurumIsareti, GrupModu, OturumDurumu, OturumFiltresi, OturumNotu, OturumSatiri, TarihGrubu } from '../types'
import { aramayaUyar, dosyaAnahtari } from './cekirdek'

/** Bu süreden uzun onay bekleyen ya da turu yarıda kalan oturum "takıldı" sayılır. */
export const TAKILMA_MS = 10 * 60_000
/** Bundan eski yarım turlar takıldı sayılmaz: eski oturumlar sürekli kırmızı kalmasın. */
export const TAKILMA_UST_SINIR_MS = 24 * 60 * 60_000

/** Sabitlenen oturumların grubu: gruplamadan bağımsız, en üstte. */
export const SABIT_GRUP = 'sabit'
/** Gruplama yokken tek grup (başlığı çizilmez). */
export const TEK_GRUP = 'hepsi'

/** Çizilecek satır: otomatik durumun üstüne elle işaret, not, sabitleme, gizleme ve takılma. */
export type GorunumSatiri = {
  o: OturumSatiri
  etkin: OturumDurumu
  elle: boolean
  /** Sabitlendiği an; sabit değilse 0. */
  sabit: number
  not: string
  gizli: boolean
  takildi: boolean
}

/** Satırın değeri: kendi anahtarında, yoksa birleştirilen öbür kayıtlarınkinde. */
export function satirDegeri<T>(harita: Readonly<Record<string, T>>, o: OturumSatiri): T | undefined {
  return harita[o.anahtar] ?? o.esAnahtarlar.map(a => harita[a]).find(x => x !== undefined)
}

/**
 * Takıldı: elle işaretlenmemiş, tamamlanmamış ve
 * - açık oturum TAKILMA_MS'den uzun süredir onay ya da yanıt bekliyor, ya da
 * - turu yarıda kalmış / hata ile durmuş / kesilmiş ve son etkinliği TAKILMA_MS ile 24 saat arasında.
 */
export function takildiMi(o: OturumSatiri, etkin: OturumDurumu, elle: boolean, simdi: number): boolean {
  if (elle || etkin !== 'bekliyor') return false
  if (o.ayrintiKodu === 'onay-bekliyor') return o.canli && o.durumZamani > 0 && simdi - o.durumZamani >= TAKILMA_MS
  if (o.ayrintiKodu === 'tur-yarida' || o.ayrintiKodu === 'kesildi' || o.ayrintiKodu === 'hata') {
    const gecen = simdi - o.sonEtkinlik
    return gecen >= TAKILMA_MS && gecen <= TAKILMA_UST_SINIR_MS
  }
  return false
}

/** Takılmanın başladığı an: onay beklemeye başlama ya da son etkinlik. */
export function takilmaBaslangici(o: OturumSatiri): number {
  return o.ayrintiKodu === 'onay-bekliyor' && o.durumZamani > 0 ? o.durumZamani : o.sonEtkinlik
}

/** E-postanın @ öncesi (küçük harfle); @ yoksa boş. */
function onAdi(eposta: string): string {
  const at = eposta.indexOf('@')
  return at > 0 ? eposta.slice(0, at).toLowerCase() : ''
}

/**
 * Hesap etiketi için e-postayı ikiye böler: her zaman yazılan ön ad ("ali") ve fare üzerindeyken yanına
 * eklenen alan ("@ornek.com"). E-posta değilse ya da listede aynı ön ada sahip başka bir adres varsa
 * (ali@a.com, ali@b.com) ikinci parça boş döner: adres bütün yazılır, hesaplar karışmaz.
 */
export function epostayiBol(eposta: string, tumEpostalar: readonly string[]): [string, string] {
  const at = eposta.indexOf('@')
  if (at <= 0 || at === eposta.length - 1) return [eposta, '']
  const kendisi = eposta.toLowerCase()
  const onAd = onAdi(eposta)
  const cakisan = tumEpostalar.some(diger => diger.toLowerCase() !== kendisi && onAdi(diger) === onAd)
  return cakisan ? [eposta, ''] : [eposta.slice(0, at), eposta.slice(at)]
}

export function satirlariHazirla(
  oturumlar: readonly OturumSatiri[],
  isaretler: Readonly<Record<string, DurumIsareti>>,
  notlar: Readonly<Record<string, OturumNotu>>,
  gizlenenler: Readonly<Record<string, number>>,
  simdi: number,
): GorunumSatiri[] {
  return oturumlar.map(o => {
    const isaret = satirDegeri(isaretler, o)
    const etkin = isaret?.durum ?? o.durum
    const elle = isaret !== undefined
    const not = satirDegeri(notlar, o)
    const gizlenme = satirDegeri(gizlenenler, o)
    return {
      o,
      etkin,
      elle,
      sabit: not?.sabit ?? 0,
      not: not?.not ?? '',
      // Gizlendikten sonra yeni etkinlik olursa satır listeye geri gelir.
      gizli: gizlenme !== undefined && o.sonEtkinlik <= gizlenme,
      takildi: takildiMi(o, etkin, elle, simdi),
    }
  })
}

export type Sayilar = Record<OturumFiltresi, number>

export function say(satirlar: readonly GorunumSatiri[]): Sayilar {
  const sayilar: Sayilar = { tumu: satirlar.length, calisiyor: 0, bekliyor: 0, tamamlandi: 0 }
  for (const s of satirlar) sayilar[s.etkin]++
  return sayilar
}

/**
 * Çubuktaki ⌛ yalnız bu süre içinde etkinliği olan tamamlanmayanları sayar: özeti olmayan eski oturumlar
 * (gerçek veride ~500) sayacı anlamsızlaştırmasın. Paneldeki süzgeç tüm sayıyı gösterir.
 */
export const SAYAC_PENCERESI_MS = 7 * 24 * 60 * 60_000

/** Çubuk ve durum satırı için özet; gizlenen satırlar sayılmaz. */
export type Ozet = {
  calisan: number
  /** Son 7 günde etkinliği olan tamamlanmayanlar. */
  bekleyen: number
  /** Şu an onay ya da yanıt bekleyen açık oturumlar. */
  onay: number
  takilan: number
  /** Birden çok açık oturumun değiştirdiği dosya sayısı. */
  cakisma: number
}

export function ozetSay(satirlar: readonly GorunumSatiri[], simdi: number): Ozet {
  const ozet: Ozet = { calisan: 0, bekleyen: 0, onay: 0, takilan: 0, cakisma: 0 }
  const cakisanDosyalar = new Set<string>()
  for (const s of satirlar) {
    if (s.gizli) continue
    if (s.etkin === 'calisiyor') ozet.calisan++
    if (s.etkin === 'bekliyor' && simdi - s.o.sonEtkinlik <= SAYAC_PENCERESI_MS) ozet.bekleyen++
    if (s.etkin === 'bekliyor' && s.o.canli && s.o.ayrintiKodu === 'onay-bekliyor') ozet.onay++
    if (s.takildi) ozet.takilan++
    for (const c of s.o.cakismalar) cakisanDosyalar.add(dosyaAnahtari(c.dosya))
  }
  ozet.cakisma = cakisanDosyalar.size
  return ozet
}

/** Yerel takvim gününe göre grup. `ofsetDk`: Date#getTimezoneOffset (dakika, UTC − yerel). */
export function tarihGrubu(ms: number, simdi: number, ofsetDk: number): TarihGrubu {
  const gun = (t: number) => Math.floor((t - ofsetDk * 60_000) / 86_400_000)
  const fark = gun(simdi) - gun(ms)
  if (fark <= 0) return 'bugun'
  if (fark === 1) return 'dun'
  if (fark < 7) return 'buHafta'
  if (fark < 30) return 'buAy'
  return 'eski'
}

const TARIH_SIRASI: readonly TarihGrubu[] = ['bugun', 'dun', 'buHafta', 'buAy', 'eski']

/** Kapalı grubun anahtarı: gruplama değişince öbür gruplamanın kapalıları karışmasın. */
export function grupKapaliAnahtari(mod: GrupModu, anahtar: string): string {
  return anahtar === SABIT_GRUP ? SABIT_GRUP : `${mod}:${anahtar}`
}

export type Grup = {
  /** Tarihte TarihGrubu, worktree'de ad ('' ana klasör), hesapta kimlik ('' bilinmiyor); SABIT_GRUP, TEK_GRUP. */
  anahtar: string
  /** Gösterilen satırlar (kapalıysa boş). */
  satirlar: GorunumSatiri[]
  /** Gruptaki tüm satırlar. */
  toplam: number
  kapali: boolean
}

export type GorunumGirdisi = {
  satirlar: readonly GorunumSatiri[]
  sorgu: string
  filtre: OturumFiltresi
  grupModu: GrupModu
  kapaliGruplar: readonly string[]
  /**
   * "Tamamlananları gizle" anahtarı: açıkken tamamlananlar (sabitlenmişler hariç) ve elle gizlenenler listede
   * yok; kapalıyken hepsi var, elle gizlenenler soluk (↺ ile geri alınır).
   */
  tamamlananGizle: boolean
  /** En çok kaç satır gösterilir ("Daha fazla göster" ile artar). */
  adet: number
  simdi: number
  ofsetDk: number
  /** Aramanın baktığı metin (görünen yazılar seçili dilde). */
  aramaMetni: (s: GorunumSatiri) => string
  /** Hesap gruplarında önce bu hesap. */
  buHesap: string
  /** Hesap gruplarının sırası için ad. */
  hesapAdi: (kimlik: string) => string
}

export type Gorunum = {
  gruplar: Grup[]
  /** Süzgeç düğmelerindeki sayılar: aramadan sonra, süzgeçten önce. */
  sayilar: Sayilar
  /** Anahtarın listeden çıkardığı satır sayısı (anahtar kapalıyken 0). */
  gizliSayisi: number
  /** Gösterilen satır sayısı. */
  gosterilen: number
  /** Açık gruplardaki toplam satır: gösterilenden fazlaysa "Daha fazla göster". */
  toplam: number
}

/** Sıra: çalışanlar önce, sonra son etkinliğe göre. */
function sirala(satirlar: readonly GorunumSatiri[]): GorunumSatiri[] {
  return [...satirlar].sort(
    (a, b) => (a.etkin === 'calisiyor' ? 0 : 1) - (b.etkin === 'calisiyor' ? 0 : 1) || b.o.sonEtkinlik - a.o.sonEtkinlik,
  )
}

function grupla(g: GorunumGirdisi, satirlar: readonly GorunumSatiri[]): { anahtar: string; satirlar: GorunumSatiri[] }[] {
  const kovalar = new Map<string, GorunumSatiri[]>()
  const ekle = (anahtar: string, s: GorunumSatiri) => {
    const kova = kovalar.get(anahtar)
    if (kova) kova.push(s)
    else kovalar.set(anahtar, [s])
  }
  if (g.grupModu === 'yok') {
    return satirlar.length > 0 ? [{ anahtar: TEK_GRUP, satirlar: [...satirlar] }] : []
  }
  for (const s of satirlar) {
    if (g.grupModu === 'tarih') ekle(tarihGrubu(s.o.sonEtkinlik, g.simdi, g.ofsetDk), s)
    else if (g.grupModu === 'worktree') ekle(s.o.calismaYeri, s)
    else ekle(s.o.hesapKimligi, s)
  }
  let sira: string[]
  if (g.grupModu === 'tarih') {
    sira = TARIH_SIRASI.filter(t => kovalar.has(t))
  } else if (g.grupModu === 'worktree') {
    sira = [...kovalar.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
  } else {
    const derece = (k: string) => (k === g.buHesap && k !== '' ? 0 : k === '' ? 2 : 1)
    sira = [...kovalar.keys()].sort((a, b) => derece(a) - derece(b) || g.hesapAdi(a).localeCompare(g.hesapAdi(b)))
  }
  return sira.map(anahtar => ({ anahtar, satirlar: kovalar.get(anahtar) ?? [] }))
}

/** Anahtar açıkken listeden çıkan satır: elle gizlenen ya da sabitlenmemiş tamamlanan. */
export function anahtarlaGizlenir(s: GorunumSatiri): boolean {
  return s.gizli || (s.etkin === 'tamamlandi' && s.sabit === 0)
}

export function gorunumuKur(g: GorunumGirdisi): Gorunum {
  const gorunur = g.tamamlananGizle ? g.satirlar.filter(s => !anahtarlaGizlenir(s)) : g.satirlar
  const gizliSayisi = g.satirlar.length - gorunur.length
  const aramali = gorunur.filter(s => aramayaUyar(g.sorgu, g.aramaMetni(s)))
  const sayilar = say(aramali)
  const suzulmus = sirala(g.filtre === 'tumu' ? aramali : aramali.filter(s => s.etkin === g.filtre))
  const kovalar: { anahtar: string; satirlar: GorunumSatiri[] }[] = []
  const sabitler = suzulmus.filter(s => s.sabit > 0)
  if (sabitler.length > 0) kovalar.push({ anahtar: SABIT_GRUP, satirlar: sabitler })
  kovalar.push(...grupla(g, suzulmus.filter(s => s.sabit === 0)))

  let kalan = g.adet
  let gosterilen = 0
  let toplam = 0
  const gruplar: Grup[] = []
  for (const kova of kovalar) {
    const kapali = g.kapaliGruplar.includes(grupKapaliAnahtari(g.grupModu, kova.anahtar))
    if (!kapali) toplam += kova.satirlar.length
    if (kalan <= 0) continue
    const satirlar = kapali ? [] : kova.satirlar.slice(0, kalan)
    kalan -= satirlar.length
    gosterilen += satirlar.length
    gruplar.push({ anahtar: kova.anahtar, satirlar, toplam: kova.satirlar.length, kapali })
  }
  return { gruplar, sayilar, gizliSayisi, gosterilen, toplam }
}

/** Notun parçaları: #sözcükler etiket, gerisi düz yazı. */
export function notParcalari(not: string): { metin: string; etiket: boolean }[] {
  const parcalar: { metin: string; etiket: boolean }[] = []
  for (const parca of not.split(/(#[^\s#]+)/)) {
    if (parca === '') continue
    parcalar.push({ metin: parca, etiket: /^#[^\s#]+$/.test(parca) })
  }
  return parcalar
}

// Araç çubuğu: istem kutusunun üstünde bir satır. Solda "Oturumlar" ve sayaç (↻ çalışan, ⌛ tamamlanmayan,
// ⚠ takılan) yandaki paneli açar/kapatır; en sağda ▾ çubuğu kapatır. Panelde arama, süzgeç, gruplama ve
// seçili projenin masaüstü ve terminal oturumları (başka hesaplarınkiler dahil).
//
// - Satıra tıklamak oturumu açar: masaüstü oturumları (başka hesabınkiler dahil) Claude Desktop'ta,
//   terminal oturumları terminalde `claude --resume` ile.
// - Durum simgesine tıklamak durumu elle değiştirir; satırın sağındaki 📌 sabitler, ✎ not / #etiket
//   ekler, ⊘ listeden gizler (yeni etkinlik olunca satır geri gelir).
// - Takılan oturum (10 dk'dan uzun onay bekleyen ya da turu yarıda kalan) kırmızı işaretlenir; aynı
//   dosyayı değiştiren açık oturumlar uyarı satırı alır (commit'lenmemiş dosyalar).
// - Oturum bitince ya da onay isteyince bildirim: terminal oturumunda sistem bildirimi ve ses, masaüstü
//   oturumunda uygulama içi kısa bildirim (sistem bildirimini uygulama kendisi verir); çubuk kapalıyken
//   sayım masaüstünde alt satırdaki ▴ düğmesinin adında (uygulamanın alt satırı kullanılmaz); `/oturumlar`
//   paneli açar/kapatır.
// - Sabit yazılar Claude'un arayüz dilindedir (bkz. ./metinler.ts); oturum adları ve özetler çevrilmez.
//
// Tarama oturum boyunca arka planda adım adım yapılır (panel açıkken sık, kapalıyken seyrek; bkz.
// ./cekirdek.ts). Liste hesabı panel, sayaç ve durum satırı için ortaktır (bkz. ./gorunum.ts).

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderSurface, Timer } from 'claude-code'

import type {
  BildirimModu,
  Dil,
  DurumIsareti,
  GrupModu,
  HesapBilgisi,
  OturumDurumu,
  OturumFiltresi,
  OturumListesi,
  OturumNotu,
  OturumSatiri,
  TaramaHatasi,
} from '../types'
import {
  birlestir,
  bosOnbellek,
  cakismalariBul,
  canliKaydiCoz,
  canliKayitKlasoru,
  dosyaAnahtari,
  hesapBilgileriniOku,
  kirliDosyalariCoz,
  kopyaKoku,
  masaustuVeriKlasorunuBul,
  onbellegiCoz,
  pidleriCoz,
  projeIcinde,
  projeKokunuBul,
  sonParca,
  tara,
  terminalKaydiMi,
} from './cekirdek'
import type { CanliKayit, DosyaGirdisi, Onbellek, Okuyucu, TaramaOrtami } from './cekirdek'
import {
  epostayiBol,
  gorunumuKur,
  grupKapaliAnahtari,
  notParcalari,
  ozetSay,
  SABIT_GRUP,
  satirDegeri,
  say,
  satirlariHazirla,
  takilmaBaslangici,
  TEK_GRUP,
} from './gorunum'
import type { GorunumSatiri, Ozet } from './gorunum'
import {
  ayarAlani,
  dilKodu,
  ekranGenisligi,
  goreceZaman,
  masaustuOtomatikDili,
  METINLER,
  sistemDilleriniCoz,
  sureMetni,
} from './metinler'
import type { Metinler } from './metinler'

/** Eklentinin sürümü (plugin.json'dakiyle aynı): panelin altında görünür, hangi kopyanın çalıştığı belli olsun. */
const SURUM = '0.4.7'
/**
 * Çubuktaki sembollerin üzerine gelme grupları (`hover.scope`): sembol düğmenin içinde, açıklaması dışında;
 * aynı gruptaki öğeler birlikte yanar, gizli açıklama görünür.
 */
const IPUCU_KAPSAMI = {
  calisan: 'oturumlar-ipucu-calisan',
  bekleyen: 'oturumlar-ipucu-bekleyen',
  takilan: 'oturumlar-ipucu-takilan',
  anahtar: 'oturumlar-ipucu-anahtar',
} as const
const PANEL = 'oturumlar'
const KOMUT = 'oturumlar'
/** Bir seferde gösterilen satır. */
const SAYFA = 30
/** Panel açıkken tarama aralığı. */
const YENILEME_MS = 4000
/** Panel kapalıyken tarama aralığı (sayaç, durum satırı, takılma, çakışma için). */
const KAPALI_YENILEME_MS = 20_000
/** İlk tarama sürerken adımlar arası bekleme. */
const DEVAM_MS = 50
/** Çalışan oturum kayıtlarının izlenme aralığı (bildirimler ve hızlı yenileme). */
const IZLEME_MS = 3000
/** Bir adımda en çok kaç dosya okuması. */
const OKUMA_BUTCESI = 60
const ONBELLEK_ANAHTARI = 'oturum-onbellegi'
const ISARET_ANAHTARI = 'durum-isaretleri'
const AD_ANAHTARI = 'hesap-adlari'
const KUCUK_ANAHTARI = 'cubuk-kucuk'
const TAMAMLANAN_ANAHTARI = 'tamamlananlari-gizle'
const NOT_ANAHTARI = 'oturum-notlari'
const GIZLI_ANAHTARI = 'gizlenenler'
const GRUP_ANAHTARI = 'grup-modu'
const BILDIRIM_ANAHTARI = 'bildirim-modu'
/** Oturumlar arası: hangi bildirimi hangi oturum gönderdi (yalnız biri gönderir). */
const OLAY_ANAHTARI = 'bildirim-olaylari'
/** Bildirim sesi (PCM WAV, < 1 MiB): eklentinin kendi dosyası. */
const SES_DOSYASI = 'sesler/bildirim.wav'
/** $.store sınırı 4 MiB; önbellek bunu aşarsa yalnız bellekte tutulur. */
const ONBELLEK_AZAMI = 3_400_000
/** İki basış bu süreden yakınsa çift tıklama sayılır (arayüzde çift tıklama olayı yok). */
const CIFT_TIK_MS = 600
/** `git status` sonucu bu süre önbellekte kalır. */
const KIRLI_TAZELIK_MS = 60_000
/** Masaüstünde çalışmayan oturum bildirimi bu kadar bekleyip sahiplenir: önce masaüstündeki oturumlar alsın. */
const TERMINAL_BEKLEME_MS = 6000

const BOS_LISTE: OturumListesi = { proje: '', oturumlar: [], guncellendi: 0, kalanIs: 0, hatalar: [], hesaplar: {} }

// Alanları değişirse etiketi değiştir: yeniden yüklemeden sonra eski biçimdeki değer okunmaz.
// liste-5: canlılık, bekleme zamanı, düzenlenen dosyalar ve çakışmalar.
const liste = atom({ plugin: 'arac-cubugu', key: 'liste' } as const, BOS_LISTE, { shape: 'liste-5' })
const filtre = atom({ plugin: 'arac-cubugu', key: 'filtre' } as const, 'tumu' as OturumFiltresi)
const gosterilen = atom({ plugin: 'arac-cubugu', key: 'gosterilen' } as const, SAYFA)
const acik = atom({ plugin: 'arac-cubugu', key: 'acik' } as const, false)
const arama = atom({ plugin: 'arac-cubugu', key: 'arama' } as const, '')
const isaretler = atom({ plugin: 'arac-cubugu', key: 'isaretler' } as const, {} as Record<string, DurumIsareti>)
const hesapAdlari = atom({ plugin: 'arac-cubugu', key: 'hesapAdlari' } as const, {} as Record<string, string>)
const duzenlenenHesap = atom({ plugin: 'arac-cubugu', key: 'duzenlenenHesap' } as const, '')
const kucuk = atom({ plugin: 'arac-cubugu', key: 'kucuk' } as const, false)
const dil = atom({ plugin: 'arac-cubugu', key: 'dil' } as const, 'en' as Dil)
const notlar = atom({ plugin: 'arac-cubugu', key: 'notlar' } as const, {} as Record<string, OturumNotu>)
const gizlenenler = atom({ plugin: 'arac-cubugu', key: 'gizlenenler' } as const, {} as Record<string, number>)
/** Durum yazısı ("Oturumlar: 2 çalışıyor"): çubuk kapalıyken masaüstünde alt satırdaki ▴ düğmesinin adı. */
const durumMetni = atom({ plugin: 'arac-cubugu', key: 'durumMetni' } as const, '')
/** "Tamamlananları gizle" anahtarı (kalıcı): açıkken tamamlananlar ve elle gizlenenler listede yok. */
const tamamlananGizle = atom({ plugin: 'arac-cubugu', key: 'tamamlananGizle' } as const, false)
const duzenlenenNot = atom({ plugin: 'arac-cubugu', key: 'duzenlenenNot' } as const, '')
const grupModu = atom({ plugin: 'arac-cubugu', key: 'grupModu' } as const, 'tarih' as GrupModu)
const kapaliGruplar = atom({ plugin: 'arac-cubugu', key: 'kapaliGruplar' } as const, [] as string[])
const bildirimModu = atom({ plugin: 'arac-cubugu', key: 'bildirimModu' } as const, 'sesli' as BildirimModu)

// ---------------------------------------------------------------- simgeler

const TIK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">' +
  '<circle cx="8" cy="8" r="7.5" fill="#1f9d55"/>' +
  '<path d="M4.6 8.4l2.2 2.2 4.6-4.9" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>'

const KUM_SAATI_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">' +
  '<path d="M3.5 1.5h9M3.5 14.5h9" stroke="#d48806" stroke-width="1.6" stroke-linecap="round"/>' +
  '<path d="M4.75 1.75v2.1c0 1.35 1.2 2.6 3.25 4.15 2.05-1.55 3.25-2.8 3.25-4.15v-2.1M4.75 14.25v-2.1c0-1.35 1.2-2.6 3.25-4.15 2.05 1.55 3.25 2.8 3.25 4.15v2.1" fill="none" stroke="#d48806" stroke-width="1.4" stroke-linejoin="round"/>' +
  '<path d="M6.1 13.4c.35-1.05 1-1.75 1.9-2.35.9.6 1.55 1.3 1.9 2.35z" fill="#d48806"/>' +
  '</svg>'

// Düğme içinde etkileşimli (çerçeveli) Svg kullanılamaz: dönme SMIL ile resmin kendisinde.
const DONEN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">' +
  '<circle cx="8" cy="8" r="6" fill="none" stroke="#3b82f6" stroke-opacity="0.22" stroke-width="2.2"/>' +
  '<path d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="#3b82f6" stroke-width="2.2" stroke-linecap="round">' +
  '<animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="0.8s" repeatCount="indefinite"/>' +
  '</path></svg>'

/** Takılan oturum: kırmızı daire içinde ünlem. */
const TAKILDI_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">' +
  '<circle cx="8" cy="8" r="7.5" fill="#dc2626"/>' +
  '<path d="M8 4.2v4.8" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round"/>' +
  '<circle cx="8" cy="11.6" r="1.1" fill="#ffffff"/>' +
  '</svg>'

/** Claude'un vurgu rengi (tema anahtarı `claude` ile aynı ton): SVG'nin içinde tema anahtarı kullanılamaz. */
const VURGU = '#D77757'
/** Düğme ve çip zeminleri: yarı saydam, açık ve koyu temada okunur (çerçevesiz: çerçeve yükseklik ekliyor). */
const DUGME_ZEMIN = 'rgba(127,127,127,0.13)'
const DUGME_UZERINDE = 'rgba(127,127,127,0.24)'

/** Liste simgesi (üç çizgi): çubuktaki "Oturumlar" düğmesinin başında. */
function listeSvg(renk: string): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" width="14" height="14">' +
    `<g stroke="${renk}" stroke-width="1.6" stroke-linecap="round">` +
    '<path d="M4.5 3.5h7M4.5 7h7M4.5 10.5h7"/></g>' +
    `<g fill="${renk}"><circle cx="2" cy="3.5" r="1"/><circle cx="2" cy="7" r="1"/><circle cx="2" cy="10.5" r="1"/></g>` +
    '</svg>'
  )
}

/**
 * Aç-kapa anahtarı: yuvarlak iz ve beyaz topuz; açıkken iz vurgu renginde, topuz sağda. `kayarak`: topuz
 * öbür uçtan kayarak gelir (yalnız değiştiği an; sonraki çizimlerde durağan).
 */
function anahtarSvg(acikMi: boolean, kayarak: boolean): string {
  const bas = acikMi ? 8 : 22
  const son = acikMi ? 22 : 8
  const kayma = kayarak
    ? `<animate attributeName="cx" from="${bas}" to="${son}" dur="0.18s" calcMode="spline" keySplines="0.3 0 0.2 1" keyTimes="0;1" fill="freeze"/>`
    : ''
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 16" width="30" height="16">' +
    `<rect x="0.5" y="0.5" width="29" height="15" rx="7.5" fill="${acikMi ? VURGU : '#8a8a8a'}" fill-opacity="${acikMi ? 1 : 0.45}"/>` +
    `<circle cx="${son}" cy="8.6" r="6" fill="#000000" fill-opacity="0.18">${kayma}</circle>` +
    `<circle cx="${son}" cy="8" r="6" fill="#ffffff">${kayma}</circle>` +
    '</svg>'
  )
}

/** Terminalde anahtarın yazıyla çizimi (Client'takiyle aynı genişlik; tıklama alanı hesabı için). */
const TERMINAL_ANAHTARI = '  (○  )'

/** Anahtarın son değiştiği an: topuz yalnız o an kayarak çizilir. */
let sonAnahtarZamani = 0
/** Kayma çizimi bu süre içinde gösterilir. */
const KAYMA_MS = 700

const DURUM_SVG: Record<OturumDurumu, string> = {
  calisiyor: DONEN_SVG,
  bekliyor: KUM_SAATI_SVG,
  tamamlandi: TIK_SVG,
}

const FILTRELER: OturumFiltresi[] = ['tumu', 'calisiyor', 'bekliyor', 'tamamlandi']
const GRUP_MODLARI: GrupModu[] = ['yok', 'tarih', 'worktree', 'hesap']
const BILDIRIM_SIRASI: BildirimModu[] = ['sesli', 'sessiz', 'kapali']
const BILDIRIM_SIMGESI: Record<BildirimModu, string> = { sesli: '🔔', sessiz: '🔔', kapali: '🔕' }

/** Simgeye her tıklamada durum bu sırayla ilerler. */
const DURUM_SIRASI: OturumDurumu[] = ['tamamlandi', 'bekliyor', 'calisiyor']

/** Hesap etiketlerinin renkleri: açık ve koyu temada okunur, birbirinden ayrışır. */
const HESAP_RENKLERI = ['#2563eb', '#ea580c', '#9333ea', '#16a34a', '#db2777', '#0d9488']

const MASAUSTU_KIMLIGI = /^local_[0-9a-f-]{36}$/i
const CLI_KIMLIGI = /^[0-9a-f-]{36}$/i

// ---------------------------------------------------------------- genel yardımcılar

function hataMetni(hata: unknown): string {
  const metin = hata instanceof Error ? hata.message : String(hata)
  return metin.length > 200 ? `${metin.slice(0, 197)}…` : metin
}

/** Düz nesne mi (depodan okunan değeri doğrulamak için). */
function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger)
}

/**
 * $.store'daki bir haritayı sürümlü güncelle: oturumlar arası kilitle okunur, değiştirilir, yazılır; araya
 * başka oturumun yazması girerse yeniden denenir. Paralel oturumlar birbirinin değişikliğini silmez.
 */
async function depoGuncelle<T extends object>(
  $: EngineInterface,
  anahtar: string,
  degistir: (eski: T) => T,
  bos: T,
): Promise<T> {
  for (let deneme = 0; deneme < 6; deneme++) {
    const kayit = (await $.store.get(anahtar, { isVersioned: true })) as { value?: unknown; version: number }
    const eski = nesneMi(kayit.value) ? (kayit.value as T) : bos
    const yeni = degistir(eski)
    const sonuc = await $.store.set(anahtar, yeni as never, { ifVersion: kayit.version })
    if (sonuc.isSet) return yeni
  }
  throw new Error('depo meşgul')
}

// ---------------------------------------------------------------- tarama döngüsü

let onbellek: Onbellek | undefined
let zamanlayici: Timer | undefined
let taramaSuruyor = false
let onbellekKirli = false
let sonKayit = 0
let hesapBilgileri: Record<string, HesapBilgisi> | undefined

/**
 * Klasör listeleri bu süre önbellekte kalır (çalışan oturum klasörü hariç: o her adımda taze).
 * Masaüstü kaydındaki değişiklik (yeni tur özeti) en geç bu süre sonra görünür.
 */
const TAZELIK_MS = 30_000
const listeOnbellegi = new Map<string, { zaman: number; girdiler: DosyaGirdisi[] }>()

function okuyucuYap($: EngineInterface, simdi: number, tazeKlasor: string): Okuyucu {
  return {
    listele: async yol => {
      const onceki = yol === tazeKlasor ? undefined : listeOnbellegi.get(yol)
      if (onceki && simdi - onceki.zaman < TAZELIK_MS) return onceki.girdiler
      let girdiler: DosyaGirdisi[]
      try {
        girdiler = (await $.fs.list(yol)).map(g => ({
          ad: g.name,
          tur: g.kind === 'file' ? 'dosya' : g.kind === 'dir' ? 'klasor' : 'diger',
          boyut: g.size,
          degisim: g.mtimeMs,
        }))
      } catch (hata) {
        if (!/ENOENT|ENOTDIR/.test(hataMetni(hata))) throw hata
        girdiler = []
      }
      if (yol !== tazeKlasor) listeOnbellegi.set(yol, { zaman: simdi, girdiler })
      return girdiler
    },
    oku: (yol, aralik) => (aralik ? $.fs.read(yol, { offset: aralik.bas, length: aralik.uzunluk }) : $.fs.read(yol)),
  }
}

/** Oturum boyunca değişmeyen yollar ve kimlikler (TAZELIK_MS boyunca yeniden sorulmaz). */
type Sabitler = Omit<TaramaOrtami, 'canliPidler' | 'simdi'> & {
  windowsMu: boolean
  macMi: boolean
  /** Hesap kimliklerinin okunduğu Claude Code yapılandırma dosyaları. */
  yapilandirmaDosyalari: string[]
  /** Claude Desktop'ın ayar dosyası (arayüz dili `locale` burada); masaüstü uygulaması yoksa null. */
  masaustuYapilandirmasi: string | null
  /** Claude Code'un kullanıcı ayarları (`language`). */
  kullaniciAyarlari: string
  zaman: number
}
let sabitler: Sabitler | undefined
/** Çalışan süreçlerin listesi: TAZELIK_MS'de bir, ya da kayıtta listede olmayan süreç görülünce yenilenir. */
let pidKaydi: { zaman: number; pidler: Set<number> | null } | undefined
let pidYenilensin = false

async function sabitleriAl($: EngineInterface, simdi: number): Promise<Sabitler> {
  if (sabitler && simdi - sabitler.zaman < TAZELIK_MS) return sabitler
  const bilgi = await $.session.info()
  const windowsMu = bilgi.platform === 'windows'
  const macMi = bilgi.platform === 'macos'
  const ayrac = windowsMu ? '\\' : '/'
  const ev = (windowsMu ? await $.env.get('USERPROFILE') : undefined) ?? (await $.env.get('HOME')) ?? ''
  const ozelKlasor = await $.env.get('CLAUDE_CONFIG_DIR')
  const claudeKlasoru = ozelKlasor || birlestir(ayrac, ev, '.claude')
  const yapilandirmaKlasoru = ozelKlasor || ev
  // Oturum kayıtları ve arayüz dili aynı veri klasöründen okunur.
  let masaustuUygulamasi: string | null = null
  if (windowsMu) {
    masaustuUygulamasi = await masaustuVeriKlasorunuBul(
      okuyucuYap($, simdi, '').listele,
      ayrac,
      await $.env.get('APPDATA'),
      await $.env.get('LOCALAPPDATA'),
    )
  } else if (macMi && ev) {
    masaustuUygulamasi = birlestir(ayrac, ev, 'Library', 'Application Support', 'Claude')
  }
  sabitler = {
    zaman: simdi,
    windowsMu,
    macMi,
    ayrac,
    claudeKlasoru,
    masaustuKlasoru: masaustuUygulamasi ? birlestir(ayrac, masaustuUygulamasi, 'claude-code-sessions') : null,
    masaustuYapilandirmasi: masaustuUygulamasi ? birlestir(ayrac, masaustuUygulamasi, 'config.json') : null,
    kullaniciAyarlari: birlestir(ayrac, claudeKlasoru, 'settings.json'),
    projeKoku: projeKokunuBul(await $.session.root()),
    buOturumKimligi: await $.session.id(),
    yapilandirmaDosyalari: [
      birlestir(ayrac, yapilandirmaKlasoru, '.claude.json'),
      birlestir(ayrac, yapilandirmaKlasoru, '.claude.json.backup'),
    ],
  }
  return sabitler
}

async function canliPidler($: EngineInterface, windowsMu: boolean, simdi: number): Promise<Set<number> | null> {
  const eskimis =
    !pidKaydi || simdi - pidKaydi.zaman >= TAZELIK_MS || (pidYenilensin && simdi - pidKaydi.zaman >= 5000)
  if (pidKaydi && !eskimis) return pidKaydi.pidler
  let pidler: Set<number> | null = null
  try {
    const sonuc = windowsMu
      ? await $.process.run(['tasklist', '/FO', 'CSV', '/NH'], { timeoutMs: 8000 })
      : await $.process.run(['ps', '-A', '-o', 'pid='], { timeoutMs: 8000 })
    if (sonuc.exitCode === 0) {
      const bulunan = pidleriCoz(sonuc.stdout)
      pidler = bulunan.size > 0 ? bulunan : null
    }
  } catch {
    pidler = null
  }
  pidKaydi = { zaman: simdi, pidler }
  pidYenilensin = false
  return pidler
}

async function onbellegiYukle($: EngineInterface): Promise<Onbellek> {
  try {
    const deger = onbellegiCoz(await $.store.get(ONBELLEK_ANAHTARI))
    if (deger) return deger
  } catch {
    // okunamayan önbellek: baştan taranır
  }
  return bosOnbellek()
}

async function onbellegiKaydet($: EngineInterface, simdi: number): Promise<void> {
  if (!onbellek || !onbellekKirli) return
  sonKayit = simdi
  try {
    if (JSON.stringify(onbellek).length > ONBELLEK_AZAMI) return
    await $.store.set(ONBELLEK_ANAHTARI, onbellek)
    onbellekKirli = false
  } catch {
    // depo dolu ya da yazılamıyor: önbellek bu oturumda bellekte kalır
  }
}

function ayniIcerik(a: OturumListesi, b: OturumListesi): boolean {
  return (
    a.proje === b.proje &&
    a.kalanIs === b.kalanIs &&
    JSON.stringify(a.hatalar) === JSON.stringify(b.hatalar) &&
    JSON.stringify(a.hesaplar) === JSON.stringify(b.hesaplar) &&
    JSON.stringify(a.oturumlar) === JSON.stringify(b.oturumlar)
  )
}

/** Kök → `git status`'a göre commit'lenmemiş dosyalar; null: bilinmiyor (git yok ya da hata). */
const kirliKaydi = new Map<string, { zaman: number; dosyalar: Set<string> | null }>()

async function kirliDosyalar($: EngineInterface, kok: string, simdi: number): Promise<Set<string> | null> {
  const eski = kirliKaydi.get(kok)
  if (eski && simdi - eski.zaman < KIRLI_TAZELIK_MS) return eski.dosyalar
  let dosyalar: Set<string> | null = null
  try {
    // --no-optional-locks: paylaşılan çalışma kopyasında index.lock alınmasın, öbür oturumların git add / commit'i
    // takılmasın. --untracked-files=all: izlenmeyen klasördeki yeni dosya klasör olarak değil, kendi adıyla gelsin.
    const sonuc = await $.process.run(
      ['git', '--no-optional-locks', '-C', kok, 'status', '--porcelain=v1', '-z', '--untracked-files=all'],
      { timeoutMs: 15_000 },
    )
    if (sonuc.exitCode === 0) dosyalar = kirliDosyalariCoz(sonuc.stdout, kok)
  } catch {
    dosyalar = null
  }
  kirliKaydi.set(kok, { zaman: simdi, dosyalar })
  return dosyalar
}

/**
 * Aynı dosyayı değiştiren açık oturumlar: yalnız dosya hâlâ commit'lenmemişse (git bilinmiyorsa her durumda)
 * çakışma sayılır. Satırlara `cakismalar` olarak eklenir.
 */
async function cakismalariEkle(
  $: EngineInterface,
  oturumlar: OturumSatiri[],
  projeKoku: string,
  simdi: number,
): Promise<OturumSatiri[]> {
  const adaylar = cakismalariBul(oturumlar, projeKoku)
  if (adaylar.size === 0) return oturumlar
  const kirliler = new Map<string, Set<string> | null>()
  for (const cakismalar of adaylar.values()) {
    for (const c of cakismalar) {
      const kok = kopyaKoku(c.dosya, projeKoku)
      if (!kirliler.has(kok)) kirliler.set(kok, await kirliDosyalar($, kok, simdi))
    }
  }
  return oturumlar.map(o => {
    const cakismalar = (adaylar.get(o.anahtar) ?? []).filter(c => {
      const kirli = kirliler.get(kopyaKoku(c.dosya, projeKoku))
      return !kirli || kirli.has(dosyaAnahtari(c.dosya))
    })
    return cakismalar.length > 0 ? { ...o, cakismalar } : o
  })
}

async function taramaAdimi($: EngineInterface): Promise<void> {
  if (taramaSuruyor) return
  taramaSuruyor = true
  zamanlayici = undefined
  let bekle = KAPALI_YENILEME_MS
  const acikMi = await read($, acik).catch(() => false)
  try {
    const simdi = await $.clock.now()
    const sabit = await sabitleriAl($, simdi)
    // Uygulamanın dili değiştiyse yazılar en geç TAZELIK_MS sonra yeni dile geçer.
    await diliGuncelle($).catch(() => undefined)
    const ortam: TaramaOrtami = { ...sabit, simdi, canliPidler: await canliPidler($, sabit.windowsMu, simdi) }
    const okuyucu = okuyucuYap($, simdi, canliKayitKlasoru(ortam))
    if (!onbellek) onbellek = await onbellegiYukle($)
    if (!hesapBilgileri) {
      hesapBilgileri = await hesapBilgileriniOku(
        okuyucu,
        sabit.ayrac,
        sabit.yapilandirmaDosyalari,
        birlestir(sabit.ayrac, sabit.claudeKlasoru, 'backups'),
      ).catch(() => ({}))
    }
    const sonuc = await tara(okuyucu, ortam, onbellek, OKUMA_BUTCESI)
    if (sonuc.onbellekDegisti) onbellekKirli = true
    if (sonuc.bilinmeyenPid) pidYenilensin = true
    const yeni: OturumListesi = {
      proje: ortam.projeKoku,
      oturumlar: await cakismalariEkle($, sonuc.oturumlar, ortam.projeKoku, simdi),
      guncellendi: simdi,
      kalanIs: sonuc.kalanIs,
      hatalar: sonuc.hatalar,
      hesaplar: hesapBilgileri,
    }
    const eski = await read($, liste)
    // Göreli zamanlar ("5 dk önce") eskimesin diye içerik aynı olsa da dakikada bir yazılır.
    if (!ayniIcerik(eski, yeni) || simdi - eski.guncellendi > 60_000) await update($, liste, () => yeni)
    bekle = sonuc.kalanIs > 0 || sonuc.duzenlemeKaldi ? DEVAM_MS : acikMi ? YENILEME_MS : KAPALI_YENILEME_MS
    const ilkTaramaYeniBitti = sonuc.kalanIs === 0 && eski.kalanIs > 0
    // Kapalıyken önbellek seyrek kaydedilir: her açık oturum aynı depoya yazar.
    const kayitAraligi = acikMi ? 60_000 : 5 * 60_000
    if (ilkTaramaYeniBitti || simdi - sonKayit >= kayitAraligi) await onbellegiKaydet($, simdi)
    await durumSatiriniGuncelle($, simdi)
  } catch (hata) {
    const taramaHatasi: TaramaHatasi = { kod: 'tarama', konum: '', neden: hataMetni(hata) }
    await update($, liste, eski => ({ ...eski, hatalar: [taramaHatasi] })).catch(() => undefined)
  } finally {
    taramaSuruyor = false
  }
  // Tarama sürerken yenileme istendiyse hemen bir adım daha.
  if (yenidenTara) {
    yenidenTara = false
    bekle = DEVAM_MS
  }
  // Beklerken "Yenile" ya da izleyici yeni bir zamanlayıcı kurmuş olabilir: ikisi birden çalışmasın.
  ;(zamanlayici as Timer | undefined)?.cancel()
  zamanlayici = $.clock.after(bekle, () => {
    void taramaAdimi($)
  })
}

/** Tarama sürerken gelen yenileme isteği: adım bitince hemen yeni adım. */
let yenidenTara = false

/** Taramayı hemen başlatır (sürüyorsa bitince yeniden); sonra kendi aralığıyla sürer. */
function taramayiBaslat($: EngineInterface): void {
  if (taramaSuruyor) {
    yenidenTara = true
    return
  }
  zamanlayici?.cancel()
  zamanlayici = undefined
  void taramaAdimi($)
}

/** "Yenile": klasör listeleri, süreç listesi, yollar, dil, git durumu ve hesap kimlikleri baştan okunur. */
function tazeTara($: EngineInterface): void {
  listeOnbellegi.clear()
  kirliKaydi.clear()
  pidKaydi = undefined
  sabitler = undefined
  hesapBilgileri = undefined
  dilKaydi = undefined
  sistemDilleriKaydi = undefined
  taramayiBaslat($)
}

// ---------------------------------------------------------------- izleyici ve bildirimler

let izlemeZamanlayici: Timer | undefined
let izlemeSuruyor = false
/** Bir önceki izlemede bu projenin çalışan oturumlarının durumu (busy | idle | waiting). */
let oncekiDurumlar: Map<string, string> | undefined
type BekleyenOlay = { kayit: CanliKayit; olay: 'bitti' | 'onay'; ilk: number }
/** Henüz sahiplenilmemiş bildirimler (masaüstünde çalışmayan oturumda bekletilir). */
const bekleyenOlaylar = new Map<string, BekleyenOlay>()

/**
 * Oturumlar arası tek bildirim: olay $.store'a kilitle yazılır; önce yazan bildirir, öbürleri geçer.
 * Son 10 dakikanın olayları tutulur.
 */
async function olayiSahiplen($: EngineInterface, anahtar: string, simdi: number): Promise<boolean> {
  for (let deneme = 0; deneme < 4; deneme++) {
    const kayit = (await $.store.get(OLAY_ANAHTARI, { isVersioned: true })) as { value?: unknown; version: number }
    const eski = nesneMi(kayit.value) ? (kayit.value as Record<string, number>) : {}
    if (eski[anahtar]) return false
    const yeni: Record<string, number> = {}
    for (const [a, t] of Object.entries(eski)) if (typeof t === 'number' && simdi - t < 10 * 60_000) yeni[a] = t
    yeni[anahtar] = simdi
    if ((await $.store.set(OLAY_ANAHTARI, yeni, { ifVersion: kayit.version })).isSet) return true
  }
  return false
}

async function bildir($: EngineInterface, anahtar: string, b: BekleyenOlay, simdi: number): Promise<void> {
  // Mod depodan okunur: başka oturumda değiştirilmiş olabilir.
  const depodaki = await $.store.get(BILDIRIM_ANAHTARI).catch(() => undefined)
  const mod: BildirimModu = BILDIRIM_SIRASI.includes(depodaki as BildirimModu)
    ? (depodaki as BildirimModu)
    : await read($, bildirimModu)
  if (mod === 'kapali') return
  if (!(await olayiSahiplen($, anahtar, simdi))) return
  const m = await metinleriAl($)
  const ad = oturumAdi(await read($, liste), b.kayit, m)
  const metin = b.olay === 'bitti' ? m.bitti(ad) : m.onayBekliyor(ad)
  const gonderim = await $.ui.notify(metin, { title: m.oturumlar, key: `oturum-${b.kayit.oturum}` }).catch(() => undefined)
  if (!gonderim?.isSent) $.ui.toast(metin)
  if (mod === 'sesli') void $.audio.play({ asset: SES_DOSYASI }).catch(() => undefined)
}

/** Oturumun listedeki adı; yoksa kayıttaki ad ya da "Başlıksız oturum". */
function oturumAdi(veri: OturumListesi, k: CanliKayit, m: Metinler): string {
  const satir = veri.oturumlar.find(o => o.cliKimligi === k.oturum || (k.masaustuKimligi !== '' && o.masaustuKimligi === k.masaustuKimligi))
  return satir?.baslik || k.ad || m.basliksiz
}

/**
 * Masaüstü oturumu bitince ya da onay isteyince: uygulama içinde kısa bildirim, her açık oturum kendi
 * görünümünde (yalnız önde olan görünür). Yerel bildirim ve ses yok: uygulama, arka plandayken bunları
 * kendisi verir (çift bildirim olmasın).
 */
async function masaustuOlayiniGoster($: EngineInterface, k: CanliKayit, olay: 'bitti' | 'onay'): Promise<void> {
  if ((await read($, bildirimModu)) === 'kapali') return
  const m = await metinleriAl($)
  const ad = oturumAdi(await read($, liste), k, m)
  $.ui.toast(olay === 'bitti' ? m.bitti(ad) : m.onayBekliyor(ad))
}

/**
 * Çalışan oturum kayıtlarını izler: bu projenin bir oturumu bitince (busy → idle) ya da onay isteyince
 * (→ waiting) bildirir; bir oturumun durumu değişince listeyi hemen yeniler.
 */
async function izlemeAdimi($: EngineInterface): Promise<void> {
  if (izlemeSuruyor) return
  izlemeSuruyor = true
  izlemeZamanlayici = undefined
  try {
    const simdi = await $.clock.now()
    const sabit = await sabitleriAl($, simdi)
    const pidler = await canliPidler($, sabit.windowsMu, simdi)
    const klasor = canliKayitKlasoru(sabit)
    const kayitlar: CanliKayit[] = []
    let girdiler: { name: string; kind: string }[] = []
    try {
      girdiler = await $.fs.list(klasor)
    } catch {
      girdiler = []
    }
    for (const g of girdiler) {
      if (g.kind !== 'file' || !g.name.endsWith('.json')) continue
      try {
        const k = canliKaydiCoz(await $.fs.read(birlestir(sabit.ayrac, klasor, g.name)))
        if (!k) continue
        if (pidler && !pidler.has(k.pid)) {
          pidYenilensin = true
          continue
        }
        if (projeIcinde(k.klasor, sabit.projeKoku)) kayitlar.push(k)
      } catch {
        // dosya o an yazılıyor ya da silindi
      }
    }
    const yeni = new Map(kayitlar.map(k => [k.oturum, k.durum]))
    const onceki = oncekiDurumlar
    if (onceki) {
      let degisti = yeni.size !== onceki.size
      for (const k of kayitlar) {
        const once = onceki.get(k.oturum)
        if (once !== k.durum) degisti = true
        if (once === undefined || k.oturum === sabit.buOturumKimligi) continue
        const olay = once === 'busy' && k.durum === 'idle' ? 'bitti' : once !== 'waiting' && k.durum === 'waiting' ? 'onay' : undefined
        if (!olay) continue
        if (terminalKaydiMi(k)) bekleyenOlaylar.set(`${k.oturum}:${olay}:${k.guncellendi}`, { kayit: k, olay, ilk: simdi })
        else await masaustuOlayiniGoster($, k, olay).catch(() => undefined)
      }
      const masaustundeyim = kayitlar.some(k => k.oturum === sabit.buOturumKimligi && k.masaustuKimligi !== '')
      for (const [anahtar, b] of [...bekleyenOlaylar]) {
        if (simdi - b.ilk > 60_000) {
          bekleyenOlaylar.delete(anahtar)
          continue
        }
        if (!masaustundeyim && simdi - b.ilk < TERMINAL_BEKLEME_MS) continue
        bekleyenOlaylar.delete(anahtar)
        await bildir($, anahtar, b, simdi).catch(() => undefined)
      }
      if (degisti) taramayiBaslat($)
    }
    oncekiDurumlar = yeni
  } catch {
    // izleme bu adımda yapılamadı: bir sonrakinde yeniden
  } finally {
    izlemeSuruyor = false
  }
  izlemeZamanlayici = $.clock.after(IZLEME_MS, () => {
    void izlemeAdimi($)
  })
}

/** İzlemeyi başlatır; bekleyen zamanlayıcı iptal edilir (ikinci bir 3 sn zinciri açılmasın). */
function izlemeyiBaslat($: EngineInterface): void {
  ;(izlemeZamanlayici as Timer | undefined)?.cancel()
  izlemeZamanlayici = undefined
  if (izlemeSuruyor) return
  void izlemeAdimi($)
}

// ---------------------------------------------------------------- durum satırı ve sayaç

/**
 * Uygulamanın alt satırı (`$.ui.status`) KULLANILMAZ (kullanıcı kararı 17 Ara): Claude yazının önüne eklentinin
 * kayıt adını ("arac-cubugu") koyuyor ve eklenti bunu değiştiremiyor; sayılar zaten çubukta. Önceki sürümün
 * bıraktığı satır oturumda bir kez silinir.
 */
let altSatirSilindi = false

/** Çubuk ve durum satırı için özet: panelle aynı hesap (gizlenenler sayılmaz). */
async function ozetiHesapla($: EngineInterface, simdi: number): Promise<Ozet> {
  const veri = await read($, liste)
  return ozetSay(
    satirlariHazirla(veri.oturumlar, await read($, isaretler), await read($, notlar), await read($, gizlenenler), simdi),
    simdi,
  )
}

/**
 * Durum yazısı ("Oturumlar: 2 çalışıyor · 1 onay bekliyor · 1 takıldı · 1 dosyada çakışma"; hepsi sıfırsa boş):
 * yalnız çubuk kapalıyken masaüstü alt satırındaki ▴ düğmesinin adında görünür (atom `durumMetni`).
 */
async function durumSatiriniGuncelle($: EngineInterface, simdi: number): Promise<void> {
  const m = await metinleriAl($)
  const ozet = await ozetiHesapla($, simdi)
  const parcalar = [
    ozet.calisan > 0 ? m.durumSatiri.calisan(ozet.calisan) : '',
    ozet.onay > 0 ? m.durumSatiri.onay(ozet.onay) : '',
    ozet.takilan > 0 ? m.durumSatiri.takilan(ozet.takilan) : '',
    ozet.cakisma > 0 ? m.durumSatiri.cakisma(ozet.cakisma) : '',
  ].filter(Boolean)
  const metin = parcalar.length > 0 ? `${m.oturumlar}: ${parcalar.join(' · ')}` : undefined
  if ((metin ?? '') !== (await read($, durumMetni))) await update($, durumMetni, () => metin ?? '')
  if (altSatirSilindi) return
  altSatirSilindi = true
  $.ui.status(undefined)
}

/** Çubuktaki sayacın parçaları: "↻2", "⌛3", "⚠1" (sıfırlar yazılmaz). */
function sayacParcalari(ozet: Ozet): string[] {
  return [
    ozet.calisan > 0 ? `↻${ozet.calisan}` : '',
    ozet.bekleyen > 0 ? `⌛${ozet.bekleyen}` : '',
    ozet.takilan > 0 ? `⚠${ozet.takilan}` : '',
  ].filter(Boolean)
}

// ---------------------------------------------------------------- dil

/** Seçili dilin yazıları; durumda tanınmayan bir değer kaldıysa İngilizce. */
function metinlerOf(secili: Dil): Metinler {
  return (METINLER[secili] as Metinler | undefined) ?? METINLER.en
}

async function metinleriAl($: EngineInterface): Promise<Metinler> {
  return metinlerOf(await read($, dil).catch((): Dil => 'en'))
}

/** Son bulunan dil: TAZELIK_MS boyunca yeniden okunmaz (oturum başında, panel açılınca ve "Yenile"de okunur). */
let dilKaydi: { zaman: number; dil: Dil } | undefined

/** Ayar dosyasının metni; dosya yoksa ya da okunamazsa undefined. */
async function ayarDosyasi($: EngineInterface, yol: string | null): Promise<string | undefined> {
  if (!yol) return undefined
  try {
    return await $.fs.read(yol)
  } catch {
    return undefined
  }
}

/** Ayar dosyasının tek bir üst düzey alanı; dosya yoksa ya da okunamazsa undefined. */
async function ayarOku($: EngineInterface, yol: string | null, alan: string): Promise<string | undefined> {
  const metin = await ayarDosyasi($, yol)
  return metin === undefined ? undefined : ayarAlani(metin, alan)
}

/** Sistemin tercih ettiği diller: oturum boyunca bir kez sorulur ("Yenile" yeniden sorar). */
let sistemDilleriKaydi: string[] | undefined

/** Windows'ta kullanıcının dil listesi (Ayarlar > Dil ve bölge), macOS'ta AppleLanguages; sırasıyla. */
async function sistemDilleri($: EngineInterface, sabit: Sabitler): Promise<string[]> {
  if (sistemDilleriKaydi) return sistemDilleriKaydi
  const sor = async (argv: string[]): Promise<string[]> => {
    try {
      const sonuc = await $.process.run(argv, { timeoutMs: 5000 })
      return sonuc.exitCode === 0 ? sistemDilleriniCoz(sonuc.stdout) : []
    } catch {
      return []
    }
  }
  let diller: string[] = []
  if (sabit.windowsMu) {
    diller = await sor(['reg', 'query', 'HKCU\\Control Panel\\International\\User Profile', '/v', 'Languages'])
    if (diller.length === 0) diller = await sor(['reg', 'query', 'HKCU\\Control Panel\\Desktop', '/v', 'PreferredUILanguages'])
  } else if (sabit.macMi) {
    diller = await sor(['defaults', 'read', '-g', 'AppleLanguages'])
  }
  sistemDilleriKaydi = diller
  return diller
}

/** Claude Code'un `language` ayarı (kullanıcı, proje ve yerel ayarların birleşimi); okunamazsa undefined. */
async function claudeCodeDili($: EngineInterface): Promise<string | undefined> {
  try {
    const satir = (await $.config.list()).find(s => s.key === 'language')
    return typeof satir?.value === 'string' ? satir.value : undefined
  } catch {
    return undefined
  }
}

/**
 * Claude'un arayüz dili.
 * - Claude Desktop kuruluysa (ayar dosyası okunuyorsa) uygulamanın gösterdiği dil: Ayarlar'da seçilen
 *   (`config.json` → `locale`); seçilmemişse uygulamanın kendi kuralıyla sistemin tercih ettiği dillerden
 *   (bkz. `masaustuOtomatikDili`). Bu dil sözlükte yoksa İngilizce.
 * - Kurulu değilse: Claude Code'un `language` ayarı, LC_ALL / LC_MESSAGES / LANG, sistemin tercih ettiği
 *   diller; sözlükte olan ilki, hiçbiri yoksa İngilizce.
 * Ayar dosyalarından yalnız dil alanı alınır, gerisi tutulmaz.
 */
async function diliBul($: EngineInterface, sabit: Sabitler): Promise<Dil> {
  const masaustu = await ayarDosyasi($, sabit.masaustuYapilandirmasi)
  if (masaustu !== undefined) {
    const secilen = ayarAlani(masaustu, 'locale')
    if (secilen) return dilKodu(secilen) ?? 'en'
    return masaustuOtomatikDili(await sistemDilleri($, sabit))
  }
  const kaynaklar: (() => Promise<string | undefined>)[] = [
    () => claudeCodeDili($),
    () => ayarOku($, sabit.kullaniciAyarlari, 'language'),
    () => $.env.get('LC_ALL'),
    () => $.env.get('LC_MESSAGES'),
    () => $.env.get('LANG'),
  ]
  for (const kaynak of kaynaklar) {
    const bulunan = dilKodu(await kaynak().catch(() => undefined))
    if (bulunan) return bulunan
  }
  for (const tercih of await sistemDilleri($, sabit)) {
    const bulunan = dilKodu(tercih)
    if (bulunan) return bulunan
  }
  return 'en'
}

/**
 * Dili bulur; değiştiyse duruma yazar (çizimler yeni dille yeniden çizilir) ve açık panelin başlığını
 * değiştirir (aynı kimlikle açmak başlığı değiştirir). `zorla` değilse TAZELIK_MS içinde yeniden okunmaz.
 */
async function diliGuncelle($: EngineInterface, zorla = false): Promise<Metinler> {
  const simdi = await $.clock.now()
  let kayit = dilKaydi
  if (zorla || !kayit || simdi - kayit.zaman >= TAZELIK_MS) {
    kayit = { zaman: simdi, dil: await diliBul($, await sabitleriAl($, simdi)) }
    dilKaydi = kayit
  }
  const yeni = kayit.dil
  if ((await read($, dil)) !== yeni) {
    await update($, dil, () => yeni)
    if (await read($, acik)) await $.ui.open({ id: PANEL, title: metinlerOf(yeni).oturumlar }).catch(() => undefined)
  }
  return metinlerOf(yeni)
}

// ---------------------------------------------------------------- kalıcı değerler ve panel

/** Kalıcı değerler (elle durumlar, adlar, notlar, gizlenenler, tercihler) $.store'dan durum değerlerine. */
async function kaliciDegerleriYukle($: EngineInterface): Promise<void> {
  try {
    const isaret = await $.store.get(ISARET_ANAHTARI)
    if (nesneMi(isaret)) await update($, isaretler, () => isaret as Record<string, DurumIsareti>)
    const adlar = await $.store.get(AD_ANAHTARI)
    if (nesneMi(adlar)) await update($, hesapAdlari, () => adlar as Record<string, string>)
    const kucukMu = await $.store.get(KUCUK_ANAHTARI)
    if (typeof kucukMu === 'boolean') await update($, kucuk, () => kucukMu)
    const tamamlanan = await $.store.get(TAMAMLANAN_ANAHTARI)
    if (typeof tamamlanan === 'boolean') await update($, tamamlananGizle, () => tamamlanan)
    const not = await $.store.get(NOT_ANAHTARI)
    if (nesneMi(not)) await update($, notlar, () => not as Record<string, OturumNotu>)
    const gizli = await $.store.get(GIZLI_ANAHTARI)
    if (nesneMi(gizli)) await update($, gizlenenler, () => gizli as Record<string, number>)
    const grup = await $.store.get(GRUP_ANAHTARI)
    if (GRUP_MODLARI.includes(grup as GrupModu)) await update($, grupModu, () => grup as GrupModu)
    const bildirim = await $.store.get(BILDIRIM_ANAHTARI)
    if (BILDIRIM_SIRASI.includes(bildirim as BildirimModu)) await update($, bildirimModu, () => bildirim as BildirimModu)
  } catch {
    // depo okunamadı: bu oturumdaki değerler kalır
  }
}

/** Panel kapandı (düğmeyle ya da panelin kendi kapatma işaretiyle): önbellek kaydedilir; tarama seyrekleşir. */
async function panelKapandi($: EngineInterface): Promise<void> {
  sonAnahtarZamani = await $.clock.now()
  await update($, acik, () => false)
  await update($, duzenlenenHesap, () => '')
  await update($, duzenlenenNot, () => '')
  await onbellegiKaydet($, await $.clock.now())
}

/**
 * Masaüstünde yan panelin tamamını (konuşmanın yanındaki Dosyalar, Değişiklikler, Terminal… sekmeleri) gizler:
 * kullanıcı kararı 18 Ara — anahtar kapanınca Oturumlar paneliyle birlikte yan panel de gizlensin. Eklenti
 * API'sinde bunun karşılığı yok; uygulamanın kendi görünüm aracı (`ccd_view` `close_pane` "all") çağrılır: sekmeleri
 * KAPATMAZ, yalnız gizler. Panel yeniden açılınca uygulama yan paneli kendisi açar. Terminalde ya da araç
 * yoksa sessizce geçer.
 */
async function yanPaneliGizle($: EngineInterface): Promise<void> {
  try {
    if (!(await $.session.surfaces()).includes('desktop')) return
    await $.mcp.call('ccd_view', 'close_pane', { pane: 'all' })
  } catch {
    // Araç bu oturumda yok ya da reddetti: panel yine kapandı, yan panel olduğu gibi kalır.
  }
}

/** Araç çubuğundaki düğme ya da `/oturumlar`: yandaki Oturumlar panelini açar ya da kapatır. */
async function paneliAcKapa($: EngineInterface): Promise<void> {
  let m = await metinleriAl($)
  try {
    if (await read($, acik)) {
      await $.ui.close({ id: PANEL })
      await panelKapandi($)
      await yanPaneliGizle($)
      return
    }
    m = await diliGuncelle($, true)
    const sonuc = await $.ui.open({ id: PANEL, title: m.oturumlar })
    if (!sonuc.isPlaced) {
      $.ui.toast(m.bildirim.panelAcilamadi(String(sonuc.reason)))
      return
    }
    sonAnahtarZamani = await $.clock.now()
    await update($, acik, () => true)
    await kaliciDegerleriYukle($)
    taramayiBaslat($)
  } catch (hata) {
    $.ui.toast(m.bildirim.panelHatasi(hataMetni(hata)))
  }
}

// ---------------------------------------------------------------- tıklamalar

async function aramaYaz($: EngineInterface, deger: string): Promise<void> {
  await update($, arama, () => deger)
  await update($, gosterilen, () => SAYFA)
}

/**
 * Sağdaki ok: araç çubuğunu tamamen kapatır (bant hiç çizilmez; yalnız renkli ▴ kalır: masaüstünde istem kutusunun
 * altındaki satırda, terminalde istem kutusunun sağında) ya da
 * yeniden açar. Panel durumuna dokunmaz.
 */
async function cubuguKapatAc($: EngineInterface, kapali: boolean): Promise<void> {
  try {
    await update($, kucuk, () => kapali)
    await $.store.set(KUCUK_ANAHTARI, kapali)
    await durumSatiriniGuncelle($, await $.clock.now())
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.cubukHatasi(hataMetni(hata)))
  }
}

/** Haritada satırın kendi ve birleştirilmiş öbür anahtarlarını kaldırır. */
function satirAnahtarlariniSil<T>(harita: Record<string, T>, o: OturumSatiri): Record<string, T> {
  const kopya = { ...harita }
  delete kopya[o.anahtar]
  for (const a of o.esAnahtarlar) delete kopya[a]
  return kopya
}

/** Simgeye tıklama: durum sıradaki duruma geçer; otomatik duruma gelince elle işaret kalkar. */
async function durumuDegistir($: EngineInterface, o: OturumSatiri): Promise<void> {
  try {
    const simdi = await $.clock.now()
    const etkin = satirDegeri(await read($, isaretler), o)?.durum ?? o.durum
    const sonraki = DURUM_SIRASI[(DURUM_SIRASI.indexOf(etkin) + 1) % DURUM_SIRASI.length] ?? 'tamamlandi'
    const yeni = await depoGuncelle<Record<string, DurumIsareti>>(
      $,
      ISARET_ANAHTARI,
      eski => {
        // Birleştirilmiş satırın öbür kayıtlarındaki eski işaretler de kalkar: işaret tek yerde tutulur.
        const kopya = satirAnahtarlariniSil(eski, o)
        if (sonraki !== o.durum) kopya[o.anahtar] = { durum: sonraki, zaman: simdi }
        return kopya
      },
      {},
    )
    await update($, isaretler, () => yeni)
    await durumSatiriniGuncelle($, simdi)
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.durumHatasi(hataMetni(hata)))
  }
}

let sonBasis: { kimlik: string; zaman: number } | undefined

/** Hesap adına basış: ikinci basış CIFT_TIK_MS içinde gelirse ad düzenleme açılır. */
async function hesabaBasildi($: EngineInterface, kimlik: string): Promise<void> {
  const simdi = await $.clock.now()
  const ciftMi = sonBasis !== undefined && sonBasis.kimlik === kimlik && simdi - sonBasis.zaman <= CIFT_TIK_MS
  sonBasis = ciftMi ? undefined : { kimlik, zaman: simdi }
  if (ciftMi) await update($, duzenlenenHesap, () => kimlik)
}

async function hesapAdiniKaydet($: EngineInterface, kimlik: string, ad: string): Promise<void> {
  try {
    const temiz = ad.trim().replace(/\s+/g, ' ').slice(0, 60)
    const yeni = await depoGuncelle<Record<string, string>>(
      $,
      AD_ANAHTARI,
      eski => {
        const kopya = { ...eski }
        if (temiz) kopya[kimlik] = temiz
        else delete kopya[kimlik]
        return kopya
      },
      {},
    )
    await update($, hesapAdlari, () => yeni)
    await update($, duzenlenenHesap, () => '')
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.adHatasi(hataMetni(hata)))
  }
}

/** Notu (ve sabitlemeyi) değiştirir; boş not ve sabit olmayan kayıt silinir. */
async function notuDegistir($: EngineInterface, o: OturumSatiri, degistir: (eski: OturumNotu) => OturumNotu): Promise<void> {
  try {
    const yeni = await depoGuncelle<Record<string, OturumNotu>>(
      $,
      NOT_ANAHTARI,
      eski => {
        const onceki = satirDegeri(eski, o) ?? {}
        const kopya = satirAnahtarlariniSil(eski, o)
        const kayit = degistir(onceki)
        const temiz: OturumNotu = {}
        if (kayit.not) temiz.not = kayit.not
        if (kayit.sabit) temiz.sabit = kayit.sabit
        if (temiz.not || temiz.sabit) kopya[o.anahtar] = temiz
        return kopya
      },
      {},
    )
    await update($, notlar, () => yeni)
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.durumHatasi(hataMetni(hata)))
  }
}

async function sabitlemeyiDegistir($: EngineInterface, o: OturumSatiri): Promise<void> {
  const simdi = await $.clock.now()
  await notuDegistir($, o, eski => ({ ...eski, sabit: eski.sabit ? undefined : simdi }))
}

async function notuKaydet($: EngineInterface, o: OturumSatiri, metin: string): Promise<void> {
  const temiz = metin.trim().replace(/\s+/g, ' ').slice(0, 200)
  await notuDegistir($, o, eski => ({ ...eski, not: temiz || undefined }))
  await update($, duzenlenenNot, () => '')
}

/** Satırları gizler (son etkinlikleriyle) ya da gizlemeyi kaldırır. */
async function gizlemeyiDegistir($: EngineInterface, satirlar: readonly OturumSatiri[], gizle: boolean): Promise<void> {
  try {
    const yeni = await depoGuncelle<Record<string, number>>(
      $,
      GIZLI_ANAHTARI,
      eski => {
        let kopya = { ...eski }
        for (const o of satirlar) {
          kopya = satirAnahtarlariniSil(kopya, o)
          if (gizle) kopya[o.anahtar] = o.sonEtkinlik
        }
        // Çok eski kayıtlar budanır: depo büyümesin.
        const anahtarlar = Object.keys(kopya)
        if (anahtarlar.length > 3000) for (const a of anahtarlar.slice(0, anahtarlar.length - 3000)) delete kopya[a]
        return kopya
      },
      {},
    )
    await update($, gizlenenler, () => yeni)
    await durumSatiriniGuncelle($, await $.clock.now())
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.durumHatasi(hataMetni(hata)))
  }
}

/** "Tamamlananları gizle" anahtarını çevirir (kalıcı). */
async function tamamlananGizlemeyiDegistir($: EngineInterface): Promise<void> {
  const yeni = !(await read($, tamamlananGizle))
  await update($, tamamlananGizle, () => yeni)
  await update($, gosterilen, () => SAYFA)
  await $.store.set(TAMAMLANAN_ANAHTARI, yeni).catch(() => undefined)
}

async function grupModunuSec($: EngineInterface, mod: GrupModu): Promise<void> {
  await update($, grupModu, () => mod)
  await update($, gosterilen, () => SAYFA)
  await $.store.set(GRUP_ANAHTARI, mod).catch(() => undefined)
}

async function grubuAcKapa($: EngineInterface, anahtar: string): Promise<void> {
  await update($, kapaliGruplar, eski => (eski.includes(anahtar) ? eski.filter(a => a !== anahtar) : [...eski, anahtar]))
}

async function bildirimModunuDegistir($: EngineInterface): Promise<void> {
  const simdiki = await read($, bildirimModu)
  const sonraki = BILDIRIM_SIRASI[(BILDIRIM_SIRASI.indexOf(simdiki) + 1) % BILDIRIM_SIRASI.length] ?? 'sesli'
  await update($, bildirimModu, () => sonraki)
  await $.store.set(BILDIRIM_ANAHTARI, sonraki).catch(() => undefined)
}

/**
 * Oturumu açar, tüm geçmişiyle:
 * - Bu hesabın masaüstü oturumu: uygulamada (claude:// bağlantısı).
 * - Başka hesabın masaüstü oturumu: yine Claude Desktop'ta, `claude --resume <kimlik> --desktop` ile.
 *   Uygulama aynı anda tek hesapla açık olduğundan oturum şu anki hesaba eklenir; konuşma dosyası
 *   ortaktır. Komut gerçek bir konsol ister (çıktısı yönlendirilirse çalışmaz): kısa süreli bir
 *   pencerede çalışır, iş bitince kapanır; hata olursa pencere açık kalıp nedenini gösterir.
 * - Terminal oturumu: yeni bir terminal penceresinde `claude --resume <kimlik>`.
 */
async function oturumuAc($: EngineInterface, o: OturumSatiri, yuzey: RenderSurface): Promise<void> {
  const m = await metinleriAl($)
  try {
    if (o.buOturum) {
      $.ui.toast(m.bildirim.zatenBurada)
      return
    }
    const sabit = await sabitleriAl($, await $.clock.now())
    if (o.kaynak === 'masaustu' && o.buHesap && MASAUSTU_KIMLIGI.test(o.masaustuKimligi)) {
      const adres = `claude://claude.ai/epitaxy/${o.masaustuKimligi}`
      if (sabit.windowsMu) await $.process.run(['rundll32.exe', 'url.dll,FileProtocolHandler', adres], { timeoutMs: 15_000 })
      else await $.process.run([sabit.macMi ? 'open' : 'xdg-open', adres], { timeoutMs: 15_000 })
      return
    }
    if (!CLI_KIMLIGI.test(o.cliKimligi)) {
      $.ui.toast(m.bildirim.kimlikYok)
      return
    }
    const klasorVar = o.calismaKlasoru !== '' && (await $.fs.exists(o.calismaKlasoru).catch(() => false))
    const klasor = klasorVar ? o.calismaKlasoru : sabit.projeKoku
    const masaustundeMi = o.kaynak === 'masaustu'
    // Kimlik yukarıda UUID biçiminde doğrulandı: komut metnine güvenle girer.
    const komut = `claude --resume ${o.cliKimligi}${masaustundeMi ? ' --desktop' : ''}`
    if (!sabit.windowsMu) {
      await $.ui.copy({ text: `cd "${klasor}" && ${komut}`, surface: yuzey })
      $.ui.toast(m.bildirim.panoya(komut))
      return
    }
    if (masaustundeMi) {
      await $.process.run(['cmd.exe', '/c', 'start', 'Claude Desktop', 'cmd.exe', '/c', `${komut} || pause`], {
        cwd: klasor,
        timeoutMs: 15_000,
      })
      $.ui.toast(m.bildirim.digerHesapAciliyor)
      return
    }
    await $.process.run(['cmd.exe', '/c', 'start', 'Claude oturumu', 'cmd.exe', '/k', 'claude', '--resume', o.cliKimligi], {
      cwd: klasor,
      timeoutMs: 15_000,
    })
    $.ui.toast(m.bildirim.terminalAciliyor(komut))
  } catch (hata) {
    $.ui.toast(m.bildirim.acilamadi(hataMetni(hata)))
  }
}

// ---------------------------------------------------------------- yazı yardımcıları

/** Oturumun görünen adı: kayıttaki başlık; yoksa seçili dilde "Başlıksız oturum". */
function basligi(o: OturumSatiri, m: Metinler): string {
  return o.baslik || m.basliksiz
}

/** Durumun açıklaması: uygulamanın yazdığı özet; yoksa eklentinin nedeni seçili dilde. */
function ayrintiYazisi(o: OturumSatiri, m: Metinler): string {
  return o.ayrinti || (o.ayrintiKodu ? m.ayrinti[o.ayrintiKodu] : '')
}

/** Hesabın e-postası ya da adı yerelde bulunduysa o; bulunamadıysa boş. */
function bulunanKimlik(kimlik: string, bilgiler: Record<string, HesapBilgisi>): string {
  const bilgi = bilgiler[kimlik]
  return bilgi?.eposta || bilgi?.ad || ''
}

/** Her hesaba sabit bir renk: kimlikler sıralanıp renk dizisinden sırayla verilir. */
function hesapRenkleri(oturumlar: readonly OturumSatiri[]): Map<string, string> {
  const kimlikler = [...new Set(oturumlar.flatMap(o => [o.hesapKimligi, ...o.ortakHesaplar]).filter(Boolean))].sort()
  return new Map(kimlikler.map((k, i) => [k, HESAP_RENKLERI[i % HESAP_RENKLERI.length] ?? '#2563eb']))
}

function bosMesaji(veri: OturumListesi, sorgu: string, secili: OturumFiltresi, m: Metinler): string {
  if (veri.guncellendi === 0) return m.bosTaraniyor
  if (sorgu.trim()) return m.bulunamadi(sorgu.trim())
  if (secili === 'tumu') return m.acikOturumYok
  return m.suzgecteYok(m.filtre[secili])
}

// ---------------------------------------------------------------- kancalar

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const sonuc = await next(e)
    await kaliciDegerleriYukle($)
    sistemDilleriKaydi = undefined
    const m = await diliGuncelle($, true).catch(() => metinleriAl($))
    await $.command.register({ name: KOMUT, description: m.komutAciklamasi }).catch(() => undefined)
    // Panel açıkken mod yeniden yüklendiyse: panel yeniden açılır (açıksa yerinde kalır).
    // Açılamazsa düğme kapalı görünür; tek tıkla yeniden açılır.
    if (await read($, acik)) {
      const acilis = await $.ui.open({ id: PANEL, title: m.oturumlar }).catch(() => undefined)
      if (!acilis?.isPlaced) await update($, acik, () => false)
    }
    // Tarama ve izleme oturum boyunca arka planda: sayaç, durum satırı ve bildirimler panel kapalıyken de.
    taramayiBaslat($)
    izlemeyiBaslat($)
    return sonuc
  })

  // `/oturumlar`: paneli açar ya da kapatır; çubuk kapalıysa onu da geri getirir (▴ görünmezse yedek yol).
  on('command.run', { command: KOMUT }, async $ => {
    if (await read($, kucuk)) await cubuguKapatAc($, false)
    await paneliAcKapa($)
    const m = await metinleriAl($)
    return { text: (await read($, acik)) ? m.komutAcildi : m.komutKapandi, isTextDisplayOnly: true }
  })

  // Panel kapanınca (düğmeyle ya da panelin kendi kapatma işaretiyle) önbellek kaydedilir.
  // Kapanmayı hiçbir durumda engellemez: kanca hata verse de .catch kapanmayı sürdürür.
  on('ui.close', async ($, e, next) => {
    const sonuc = await next(e)
    if (e.id === PANEL) await panelKapandi($)
    return sonuc
  }).catch(($, e, next) => next(e))

  // Araç çubuğu: istem kutusunun üstündeki satır. Solda "Oturumlar" düğmesi (sayaç ve panelin aç-kapa anahtarı
  // içinde; paneli açar/kapatır), en sağda ▾ (çubuğu kapatır).
  // - Masaüstü: tek, alçak hap düğme (çerçevesiz dolgu; üzerine gelince koyulaşır, panel açıkken vurgu tonunda).
  //   Anahtar ayrı düğme DEĞİL, düğmenin içinde: tek başına düğmedeki Svg üzerine gelince yerinden oynuyordu.
  // - Terminal: tek satırlık Client (basınca ters renk, üzerine gelince altı çizili; yazıyla çizilmiş anahtar).
  // Kapalıyken bant hiç çizilmez. ▴: terminalde istem kutusunun sağında (BesidePrompt Client), masaüstünde istem
  // kutusunun altındaki satırda (SessionMode; BesidePrompt masaüstünde düğme almaz, Client'ın modül çerçevesi de
  // masaüstünde her zaman yüklenmiyor: "its module frame did not answer").
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, kucuk))) return next(e)
    const acikMi = await read($, acik)
    const m = await metinleriAl($)
    const simdi = await $.clock.now()
    const ozet = await ozetiHesapla($, simdi)
    const sayac = sayacParcalari(ozet)
    if (e.surface === 'terminal') {
      const { Box, Client } = $.ui.resolve(e)
      // Yazının, sayacın ve anahtarın tıklanınca sayıldığı genişlik; Client her parçanın önüne iki boşluk koyar
      // (geniş Doğu Asya harfleri ve emoji 2 sütun).
      const yaziGenisligi = ekranGenisligi(m.oturumlar + sayac.map(p => `  ${p}`).join('') + TERMINAL_ANAHTARI) + 3
      return (
        <Box flexDirection="row">
          <Client
            key="cubuk"
            module="./cubuk-istemci.tsx"
            props={{
              tur: 'bant',
              acik: acikMi,
              etiket: m.oturumlar,
              yaziGenisligi,
              sayac: { calisan: ozet.calisan, bekleyen: ozet.bekleyen, takilan: ozet.takilan },
            }}
            flexGrow={1}
          />
        </Box>
      )
    }
    const { Box, Text, Button, Svg } = $.ui.resolve(e)
    const durum = m.panelDurumu[acikMi ? 'acik' : 'kapali']
    /**
     * Sembolün anlamı (17 Ara isteği): fare sembolün üzerine gelince hapın sağında belirir. Sembol düğmenin
     * İÇİNDE (`hover.scope` ile işaretli; tıklanmaya devam eder), açıklama DIŞINDA: motor düğme içinde açılan
     * kutuyu reddediyor, bant tek satır olduğundan üstte yüzen kart da banda kırpılır.
     */
    const ipucu = (kapsam: string, metin: string) => (
      <Box display="none" hover={{ scope: kapsam, display: 'flex' }} paddingX="xs" paddingY={0} backgroundColor={DUGME_UZERINDE}>
        <Text size="caption">{metin}</Text>
      </Box>
    )
    return (
      <Box flexDirection="row" alignItems="center" gap="xs">
        <Button key="cubuk-oturumlar" plain label={[m.oturumlar, ...sayac].join(' ')} onPress={() => paneliAcKapa($)}>
          <Box
            key="cubuk-oturumlar-kutu"
            flexDirection="row"
            alignItems="center"
            gap="xs"
            paddingX="sm"
            paddingY={0}
            backgroundColor={DUGME_ZEMIN}
            hover={{ backgroundColor: DUGME_UZERINDE }}
          >
            {/* Turuncu zemin ve yazı yok (kullanıcı isteği): yazı temanın rengi (açıkta siyah); durum anahtarda. */}
            <Svg source={listeSvg('#8a8a8a')} alt="≡" width={12} height={12} />
            <Text size="caption" weight="semibold">
              {m.oturumlar}
            </Text>
            {ozet.calisan > 0 && (
              <Box hover={{ scope: IPUCU_KAPSAMI.calisan }}>
                <Text size="caption" weight="semibold" color="suggestion">
                  {`↻${ozet.calisan}`}
                </Text>
              </Box>
            )}
            {ozet.bekleyen > 0 && (
              <Box hover={{ scope: IPUCU_KAPSAMI.bekleyen }}>
                <Text size="caption" weight="semibold" color="warning">
                  {`⌛${ozet.bekleyen}`}
                </Text>
              </Box>
            )}
            {ozet.takilan > 0 && (
              <Box hover={{ scope: IPUCU_KAPSAMI.takilan }}>
                <Text size="caption" weight="bold" color="error">
                  {`⚠${ozet.takilan}`}
                </Text>
              </Box>
            )}
            <Box hover={{ scope: IPUCU_KAPSAMI.anahtar }}>
              <Svg source={anahtarSvg(acikMi, simdi - sonAnahtarZamani < KAYMA_MS)} alt={durum} width={22} height={12} />
            </Box>
          </Box>
        </Button>
        {ozet.calisan > 0 && ipucu(IPUCU_KAPSAMI.calisan, m.sayacIpucu.calisan(ozet.calisan))}
        {ozet.bekleyen > 0 && ipucu(IPUCU_KAPSAMI.bekleyen, m.sayacIpucu.bekleyen(ozet.bekleyen))}
        {ozet.takilan > 0 && ipucu(IPUCU_KAPSAMI.takilan, m.sayacIpucu.takilan(ozet.takilan))}
        {ipucu(IPUCU_KAPSAMI.anahtar, m.anahtarIpucu[acikMi ? 'acik' : 'kapali'])}
        <Box flexGrow={1} />
        <Button key="cubuk-ok" plain label={m.cubuguKapat} onPress={() => cubuguKapatAc($, true)}>
          <Text size="caption" dimColor>
            ▾
          </Text>
        </Button>
      </Box>
    )
  })

  // Masaüstünde çubuk kapalıyken: istem kutusunun altındaki satırın sağında (uygulamanın mod etiketlerinin
  // yanında) yalnız ▴; basınca çubuk geri gelir. Bant hiç çizilmez.
  // TUZAK (canlıda görüldü, 17 Ara): bu satırda uygulama düğmenin İÇİNİ çizmiyor, yalnız adını (label) soluk etiket
  // olarak yazıyor → ad "▴"; renk için düz (plain) değil uygulamanın vurgulu birincil düğmesi.
  // Durum yazısı ("Oturumlar: 2 çalışıyor") da bu düğmenin adında: yazının neresine basılırsa çubuk açılır.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || !(await read($, kucuk))) return next(e)
    const { Box, Button } = $.ui.resolve(e)
    const metin = await read($, durumMetni)
    const ad = metin ? `▴ ${metin}` : '▴'
    const uygulamanin = await next(e)
    return (
      <Box flexDirection="row" alignItems="center" gap="sm">
        {uygulamanin}
        <Button key="cubuk-ac" variant="primary" label={ad} onPress={() => cubuguKapatAc($, false)}>
          {ad}
        </Button>
      </Box>
    )
  })

  // Terminalde çubuk kapalıyken istem kutusunun sağındaki boşlukta yalnız ▴: tıklayınca çubuk geri gelir.
  // (Masaüstünde ▴ bandın kendisinde düz düğmedir; bkz. yukarı.)
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (!(await read($, kucuk)) || e.props.maxColumns < 2) return next(e)
    if (e.surface === 'terminal') {
      const { Client } = $.ui.resolve(e)
      return <Client key="cubuk-ac" module="./cubuk-istemci.tsx" props={{ tur: 'ok' }} width={2} />
    }
    return next(e)
  })

  // Client tıklamaları: "Oturumlar" paneli açar/kapatır, ▾ çubuğu kapatır, ▴ yeniden açar.
  on('ui.message', async ($, e, next) => {
    const veri = e.data
    const eylem = veri !== null && typeof veri === 'object' ? (veri as { eylem?: unknown }).eylem : undefined
    if (e.module.endsWith('cubuk-istemci.tsx')) {
      if (eylem === 'panel') await paneliAcKapa($)
      else if (eylem === 'kapat') await cubuguKapatAc($, true)
      else if (eylem === 'ac') await cubuguKapatAc($, false)
    }
    return next(e)
  })

  // Yedek: çubuk kapalıyken sağ tık menüsünde "Oturumlar çubuğunu göster" (sağdaki ok görünmezse).
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    if (!(await read($, kucuk))) return next(e)
    const m = await metinleriAl($)
    const { Button } = $.ui.resolve(e)
    return <Button key="cubuk-goster" label={m.cubuguGoster} onPress={() => cubuguKapatAc($, false)} />
  })

  // Yandaki Oturumlar paneli.
  on('ui.render', { component: 'Pane', requestId: PANEL }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const veri = await read($, liste)
    const secili = await read($, filtre)
    const adet = await read($, gosterilen)
    const sorgu = await read($, arama)
    const adlar = await read($, hesapAdlari)
    const duzenlenen = await read($, duzenlenenHesap)
    const notDuzenlenen = await read($, duzenlenenNot)
    const mod = await read($, grupModu)
    const kapalilar = await read($, kapaliGruplar)
    const tamamlananGizli = await read($, tamamlananGizle)
    const bildirim = await read($, bildirimModu)
    const m = await metinleriAl($)
    const simdi = await $.clock.now()
    const masaustu = e.surface !== 'terminal'

    const renkler = hesapRenkleri(veri.oturumlar)
    const buHesapKimligi = veri.oturumlar.find(o => o.buHesap)?.hesapKimligi ?? ''
    /** Hesabın görünen adı: yerelde bulunan e-posta ya da ad; bulunamazsa verilen ad, o da yoksa "Bu hesap" / "Diğer hesap …". */
    const hesapEtiketiAdi = (kimlik: string) =>
      bulunanKimlik(kimlik, veri.hesaplar) ||
      adlar[kimlik] ||
      (kimlik === buHesapKimligi ? m.buHesap : m.digerHesap(kimlik.slice(0, 6)))
    // Hesap e-postası yalnız @ öncesiyle yazılır (17 Ara isteği); @ sonrası fare üzerine gelince belirir.
    const listedekiEpostalar = [...renkler.keys()].map(k => veri.hesaplar[k]?.eposta ?? '').filter(Boolean)
    /** Hesap adının iki parçası: her zaman yazılan ve fare üzerindeyken yanına eklenen (e-posta değilse boş). */
    const hesapParcalari = (kimlik: string): [string, string] => {
      const ad = hesapEtiketiAdi(kimlik)
      const eposta = veri.hesaplar[kimlik]?.eposta
      return eposta && ad === eposta ? epostayiBol(eposta, listedekiEpostalar) : [ad, '']
    }
    const hesapKisaAdi = (kimlik: string) => hesapParcalari(kimlik)[0]
    const satirlar = satirlariHazirla(veri.oturumlar, await read($, isaretler), await read($, notlar), await read($, gizlenenler), simdi)
    // Özet satırı paneldeki tüm sayıları gösterir (çubuktaki ⌛ yalnız son 7 gün).
    const tumu = say(satirlar.filter(s => !s.gizli))

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column">
          <Text bold>{m.oturumlar}</Text>
          <Text dimColor>{m.ozet(tumu.calisiyor, tumu.bekliyor, tumu.tamamlandi)}</Text>
        </Box>
      )
    }

    const en = METINLER.en
    const aramaMetni = (s: GorunumSatiri) => {
      const bilgi = veri.hesaplar[s.o.hesapKimligi]
      return [
        basligi(s.o, m),
        ayrintiYazisi(s.o, m),
        s.not,
        m.kaynak[s.o.kaynak],
        s.o.kaynak === 'masaustu' ? 'desktop' : 'cli',
        s.o.hesapKimligi ? hesapEtiketiAdi(s.o.hesapKimligi) : '',
        ...s.o.ortakHesaplar.map(hesapEtiketiAdi),
        s.o.ortakHesaplar.length > 0 ? m.ortakKonusma('') : '',
        bilgi?.eposta ?? '',
        bilgi?.ad ?? '',
        s.o.buHesap ? m.buHesap : s.o.hesapKimligi ? m.digerHesap('') : '',
        s.o.calismaYeri ? m.worktree(s.o.calismaYeri) : '',
        m.durum[s.etkin],
        m.durumSozcukleri[s.etkin],
        m === en ? '' : `${en.durum[s.etkin]} ${en.durumSozcukleri[s.etkin]}`,
        s.o.buOturum ? m.buOturum : '',
        s.elle ? m.elleIsaretlendi : '',
        s.takildi ? `${m.takildi} ${en.takildi}` : '',
        s.sabit ? m.sabitlenenler : '',
        ...s.o.cakismalar.map(c => sonParca(c.dosya)),
      ].join(' ')
    }
    const gorunum = gorunumuKur({
      satirlar,
      sorgu,
      filtre: secili,
      grupModu: mod,
      kapaliGruplar: kapalilar,
      tamamlananGizle: tamamlananGizli,
      adet,
      simdi,
      ofsetDk: new Date(simdi).getTimezoneOffset(),
      aramaMetni,
      buHesap: buHesapKimligi,
      hesapAdi: kimlik => (kimlik ? hesapEtiketiAdi(kimlik) : m.hesapYok),
    })
    const projeAdi = sonParca(veri.proje)
    const altBilgi = veri.kalanIs > 0 ? m.taraniyor(veri.kalanIs) : ''

    /** Süzgeç ve gruplama çipleri: masaüstünde çerçevesiz küçük dolgu (çerçeve yükseklik ekliyor), seçili olan vurgu renginde. */
    const cip = (anahtar: string, etiket: string, seciliMi: boolean, sayi: number | undefined, onPress: () => unknown) => {
      const ad = sayi === undefined ? etiket : `${etiket} ${sayi}`
      if (!masaustu) {
        return (
          <Button key={anahtar} plain label={ad} onPress={onPress}>
            <Text inverse={seciliMi} bold={seciliMi} dimColor={!seciliMi}>{` ${ad} `}</Text>
          </Button>
        )
      }
      return (
        <Button key={anahtar} plain label={ad} onPress={onPress}>
          <Box
            key={`${anahtar}-kutu`}
            flexDirection="row"
            gap="xs"
            paddingX="sm"
            paddingY={0}
            backgroundColor={seciliMi ? 'claude' : DUGME_ZEMIN}
            hover={seciliMi ? undefined : { backgroundColor: DUGME_UZERINDE }}
          >
            <Text size="caption" weight={seciliMi ? 'semibold' : 'medium'} color={seciliMi ? 'inverseText' : undefined}>
              {etiket}
            </Text>
            {sayi !== undefined && (
              <Text size="caption" tabular color={seciliMi ? 'inverseText' : 'subtle'}>
                {String(sayi)}
              </Text>
            )}
          </Box>
        </Button>
      )
    }

    /** "Tamamlananları gizle": küçük aç-kapa anahtarı (masaüstünde SVG, terminalde yazı). */
    const tamamlananAnahtari = () => {
      if (!masaustu) {
        return (
          <Button key="tamamlananlari-gizle" plain label={m.tamamlananlariGizle} onPress={() => tamamlananGizlemeyiDegistir($)}>
            <Text dimColor={!tamamlananGizli}>{`${tamamlananGizli ? '(  ●)' : '(○  )'} ${m.tamamlananlariGizle}`}</Text>
          </Button>
        )
      }
      const { Svg } = $.ui.resolve(e)
      return (
        <Button key="tamamlananlari-gizle" plain label={m.tamamlananlariGizle} onPress={() => tamamlananGizlemeyiDegistir($)}>
          <Box key="tamamlananlari-gizle-kutu" flexDirection="row" alignItems="center" gap="xs">
            <Svg source={anahtarSvg(tamamlananGizli, false)} alt={m.tamamlananlariGizle} width={22} height={12} />
            <Text size="caption" dimColor={!tamamlananGizli}>
              {m.tamamlananlariGizle}
            </Text>
          </Box>
        </Button>
      )
    }

    const durumDugmesi = (s: GorunumSatiri) => {
      const etiket = `${s.takildi ? `${m.takildi} · ` : ''}${m.durum[s.etkin]}${s.elle ? ` ${m.elle}` : ''}`
      if (!masaustu) {
        const glif = s.takildi ? '⚠' : s.etkin === 'tamamlandi' ? '✔' : s.etkin === 'calisiyor' ? '↻' : '⌛'
        const renk = s.takildi ? 'error' : s.etkin === 'tamamlandi' ? 'success' : s.etkin === 'calisiyor' ? 'suggestion' : 'warning'
        return (
          <Button key={`durum-${s.o.anahtar}`} plain label={etiket} onPress={() => durumuDegistir($, s.o)}>
            <Text color={renk}>{glif}</Text>
          </Button>
        )
      }
      const { Svg } = $.ui.resolve(e)
      return (
        // Svg kart Box'ın içinde: düğmede tek başına Svg üzerine gelince yerinden oynuyor.
        <Button key={`durum-${s.o.anahtar}`} plain label={etiket} onPress={() => durumuDegistir($, s.o)}>
          <Box key={`durum-${s.o.anahtar}-kutu`} paddingX={0} paddingY={0}>
            <Svg source={s.takildi ? TAKILDI_SVG : DURUM_SVG[s.etkin]} alt={etiket} width={14} height={14} />
          </Box>
        </Button>
      )
    }

    /**
     * Renkli hesap adı. E-postada yalnız @ öncesi yazılır. `anahtar` verilirse (Hesaplar açıklaması) @ sonrası
     * gizli kutuda durur ve fare bu anahtarlı kutunun üzerine gelince yanında belirir (tam adres). Oturum
     * satırında anahtar yok: satır tek düğme ve motor düğme içinde üzerine gelince açılan kutuyu reddediyor.
     */
    const hesapYazisi = (kimlik: string, anahtar?: string) => {
      const renk = renkler.get(kimlik) ?? '#2563eb'
      const [gorunen, ek] = hesapParcalari(kimlik)
      const yazi = (metin: string) => (
        <Text size="caption" weight="medium" color={renk}>
          {metin}
        </Text>
      )
      if (!ek || anahtar === undefined) return yazi(gorunen)
      return (
        <Box key={anahtar} flexDirection="row">
          {yazi(gorunen)}
          <Box display="none" hover={{ display: 'flex' }}>
            {yazi(ek)}
          </Box>
        </Box>
      )
    }

    // Hesapların renk açıklaması: e-posta ya da ad yerelde bulunduysa düz yazı (tıklanamaz); bulunamadıysa
    // çift tıklayıp ad verilir (satırların tamamı oturumu açtığından ad verme burada).
    const hesapCipi = (kimlik: string) => {
      const renk = renkler.get(kimlik) ?? '#2563eb'
      const ad = hesapEtiketiAdi(kimlik)
      if (bulunanKimlik(kimlik, veri.hesaplar)) return hesapYazisi(kimlik, `hesap-yazi-${kimlik}`)
      return (
        <Button key={`hesap-${kimlik}`} plain label={ad} onPress={() => hesabaBasildi($, kimlik)}>
          <Text size="caption" weight="medium" color={renk}>
            {ad}
          </Text>
        </Button>
      )
    }
    const [adOncesi, adSonrasi] = m.yeniAd

    const altYazi = (s: GorunumSatiri) => {
      const o = s.o
      const parcalar: string[] = [m.kaynak[o.kaynak]]
      if (o.ortakHesaplar.length > 0) parcalar.push(m.ortakKonusma(o.ortakHesaplar.map(hesapKisaAdi).join(', ')))
      if (o.calismaYeri) parcalar.push(m.worktree(o.calismaYeri))
      const zaman = goreceZaman(m, o.sonEtkinlik, simdi)
      if (zaman) parcalar.push(zaman)
      if (o.buOturum) parcalar.push(m.buOturum)
      if (s.elle) parcalar.push(m.elleIsaretlendi)
      const ayrinti = ayrintiYazisi(o, m)
      if (ayrinti) parcalar.push(ayrinti)
      return parcalar.join(' · ')
    }

    const cakismaMetni = (s: GorunumSatiri) => {
      const dosyalar = [...new Set(s.o.cakismalar.map(c => sonParca(c.dosya)))]
      const oturumlar = [...new Set(s.o.cakismalar.flatMap(c => c.oturumlar))]
        .map(a => veri.oturumlar.find(o => o.anahtar === a || o.esAnahtarlar.includes(a)))
        .map(o => (o ? basligi(o, m) : m.basliksiz))
      const dosyaMetni = dosyalar.length > 2 ? `${dosyalar.slice(0, 2).join(', ')} +${dosyalar.length - 2}` : dosyalar.join(', ')
      const oturumMetni = oturumlar.length > 1 ? `${oturumlar[0] ?? ''} +${oturumlar.length - 1}` : (oturumlar[0] ?? '')
      return m.cakisma(dosyaMetni, oturumMetni)
    }

    /**
     * Satırın sağındaki küçük işlemler: sabitle, not, gizle / geri getir. Masaüstünde her biri çerçevesiz kart
     * (düğmenin kendi iç boşluğu yok: kart düğme yalnız kendi Box'ını çizer), birbirine yakın.
     */
    const islem = (anahtar: string, etiket: string, glif: string, renk: string | undefined, soluk: boolean, onPress: () => unknown) =>
      masaustu ? (
        <Button key={anahtar} plain label={etiket} onPress={onPress}>
          <Box key={`${anahtar}-kutu`} paddingX={0} paddingY={0} hover={{ backgroundColor: DUGME_UZERINDE }}>
            <Text size="caption" color={renk} dimColor={soluk}>
              {glif}
            </Text>
          </Box>
        </Button>
      ) : (
        <Button key={anahtar} plain dimColor={soluk} label={etiket} onPress={onPress}>
          <Text color={renk}>{glif}</Text>
        </Button>
      )
    const islemler = (s: GorunumSatiri) => (
      <Box flexDirection="row" gap="xs" alignItems="center">
        {islem(
          `sabit-${s.o.anahtar}`,
          s.sabit ? m.sabitlemeyiKaldir : m.sabitle,
          '📌',
          s.sabit ? 'claude' : undefined,
          s.sabit === 0,
          () => sabitlemeyiDegistir($, s.o),
        )}
        {islem(`not-ac-${s.o.anahtar}`, m.notEkle, '✎', undefined, true, () =>
          update($, duzenlenenNot, eski => (eski === s.o.anahtar ? '' : s.o.anahtar)),
        )}
        {islem(`gizle-${s.o.anahtar}`, s.gizli ? m.goster : m.gizle, s.gizli ? '↺' : '⊘', undefined, true, () =>
          gizlemeyiDegistir($, [s.o], !s.gizli),
        )}
      </Box>
    )

    const satirCiz = (s: GorunumSatiri) => (
      <Box key={`satir-${s.o.anahtar}`} flexDirection="column">
        <Box flexDirection="row" gap={1} alignItems="flex-start">
          {durumDugmesi(s)}
          {/* Satırın (simge ve işlemler dışında) tamamı tek kart düğme: nereye tıklanırsa oturum açılır. */}
          <Box flexDirection="column" flexGrow={1} flexShrink={1}>
            <Button key={`ac-${s.o.anahtar}`} plain label={basligi(s.o, m)} onPress={press => oturumuAc($, s.o, press.surface)}>
              <Box flexDirection="column">
                <Text
                  size="heading"
                  weight={s.o.buOturum ? 'bold' : 'semibold'}
                  wrap="truncate-end"
                  maxLines={1}
                  dimColor={s.gizli}
                >
                  {basligi(s.o, m)}
                </Text>
                <Box flexDirection="row" gap={1}>
                  {s.o.hesapKimligi !== '' && (
                    // Hesap adı daralmaz: uzun alt yazı onu iki satıra bölmesin ("Bu / hesap").
                    <Box flexShrink={0}>{hesapYazisi(s.o.hesapKimligi)}</Box>
                  )}
                  <Text size="caption" dimColor wrap="truncate-end" maxLines={1}>
                    {altYazi(s)}
                  </Text>
                </Box>
                {s.not !== '' && (
                  <Box flexDirection="row" gap="xs" flexWrap="wrap">
                    <Text size="caption" dimColor>
                      ✎
                    </Text>
                    {notParcalari(s.not)
                      .filter(p => p.metin.trim() !== '')
                      .map(p =>
                        p.etiket ? (
                          <Text size="caption" color="suggestion" weight="semibold">
                            {p.metin}
                          </Text>
                        ) : (
                          <Text size="caption" dimColor wrap="truncate-end" maxLines={1}>
                            {p.metin.trim()}
                          </Text>
                        ),
                      )}
                  </Box>
                )}
                {s.takildi && (
                  <Text size="caption" color="error" weight="semibold">
                    {`⚠ ${m.takildi} · ${sureMetni(m, simdi - takilmaBaslangici(s.o))}`}
                  </Text>
                )}
                {s.o.cakismalar.length > 0 && (
                  <Text size="caption" color="warning" weight="medium" wrap="truncate-end" maxLines={2}>
                    {cakismaMetni(s)}
                  </Text>
                )}
              </Box>
            </Button>
          </Box>
          {islemler(s)}
        </Box>
        {notDuzenlenen === s.o.anahtar && (
          <Box flexDirection="row" gap={1} alignItems="center">
            <Box flexGrow={1}>
              <Input
                key={`not-${s.o.anahtar}`}
                value={s.not}
                placeholder={m.notIpucu}
                submitLabel={m.kaydet}
                onSubmit={deger => notuKaydet($, s.o, deger)}
              />
            </Box>
            <Button key={`not-vazgec-${s.o.anahtar}`} plain label={m.vazgec} onPress={() => update($, duzenlenenNot, () => '')}>
              <Text size="footnote" dimColor>
                {m.vazgec}
              </Text>
            </Button>
          </Box>
        )}
      </Box>
    )

    const grupAdi = (anahtar: string) => {
      if (anahtar === SABIT_GRUP) return `📌 ${m.sabitlenenler}`
      if (mod === 'tarih') return m.tarihGrubu[anahtar as keyof Metinler['tarihGrubu']] ?? anahtar
      if (mod === 'worktree') return anahtar ? m.worktree(anahtar) : m.anaKlasor
      return anahtar ? hesapKisaAdi(anahtar) : m.hesapYok
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" gap={1} alignItems="center">
          <Box flexGrow={1} flexShrink={1}>
            <Input
              key="arama"
              value={sorgu}
              placeholder={m.aramaIpucu}
              submitLabel={m.ara}
              onInput={deger => aramaYaz($, deger)}
              onSubmit={deger => aramaYaz($, deger)}
            />
          </Box>
          {/* Yazı varken kutunun hemen sonunda ✕: basınca arama silinir. */}
          {sorgu !== '' && (
            <Button key="arama-temizle" plain label={m.aramayiTemizle} onPress={() => aramaYaz($, '')}>
              {masaustu ? (
                <Box key="arama-temizle-kutu" paddingX="xs" paddingY={0} hover={{ backgroundColor: DUGME_UZERINDE }}>
                  <Text size="caption" dimColor>
                    ✕
                  </Text>
                </Box>
              ) : (
                <Text dimColor>✕</Text>
              )}
            </Button>
          )}
          <Button key="yenile" plain label={m.yenile} onPress={() => tazeTara($)}>
            <Text size="caption" dimColor>
              ↻
            </Text>
          </Button>
          <Button
            key="bildirim"
            plain
            label={`${m.bildirimModu[bildirim]} — ${m.bildirimKapsami}`}
            onPress={() => bildirimModunuDegistir($)}
          >
            <Text size="caption" dimColor={bildirim === 'kapali'}>
              {`${BILDIRIM_SIMGESI[bildirim]} ${m.bildirimModu[bildirim]}`}
            </Text>
          </Button>
        </Box>
        <Box flexDirection="row" gap="xs" flexWrap="wrap" alignItems="center">
          {FILTRELER.map(f =>
            cip(`filtre-${f}`, m.filtre[f], secili === f, gorunum.sayilar[f], async () => {
              await update($, filtre, () => f)
              await update($, gosterilen, () => SAYFA)
            }),
          )}
        </Box>
        <Text size="caption" dimColor>
          {projeAdi ? `${projeAdi} · ` : ''}
          {m.ozet(tumu.calisiyor, tumu.bekliyor, tumu.tamamlandi)}
          {altBilgi ? ` · ${altBilgi}` : ''}
        </Text>
        <Box flexDirection="row" gap="xs" flexWrap="wrap" alignItems="center">
          <Text size="caption" dimColor>
            {m.grupla}
          </Text>
          {GRUP_MODLARI.map(g => cip(`grup-modu-${g}`, m.grupModu[g], mod === g, undefined, () => grupModunuSec($, g)))}
          <Box flexGrow={1} />
          {tamamlananAnahtari()}
        </Box>
        {renkler.size > 0 && (
          <Box flexDirection="row" gap={1} alignItems="center" flexWrap="wrap">
            <Text size="caption" dimColor>
              {m.hesaplar}
            </Text>
            {[...renkler.keys()].map(kimlik => hesapCipi(kimlik))}
          </Box>
        )}
        {duzenlenen !== '' && (
          <Box flexDirection="row" gap={1} alignItems="center" flexWrap="wrap">
            {adOncesi !== '' && <Text size="footnote">{adOncesi}</Text>}
            <Text size="footnote" weight="semibold" color={renkler.get(duzenlenen) ?? '#2563eb'}>
              {hesapEtiketiAdi(duzenlenen)}
            </Text>
            <Text size="footnote">{adSonrasi}</Text>
            <Input
              key="hesap-adi"
              value={adlar[duzenlenen] ?? ''}
              placeholder={m.adOrnegi}
              submitLabel={m.kaydet}
              onSubmit={deger => hesapAdiniKaydet($, duzenlenen, deger)}
            />
            <Button key="hesap-adi-vazgec" plain label={m.vazgec} onPress={() => update($, duzenlenenHesap, () => '')}>
              <Text size="footnote" dimColor>
                {m.vazgec}
              </Text>
            </Button>
          </Box>
        )}
        {/* Parametre adı `h` olmamalı: JSX fabrikası h'yi gölgeler. */}
        {veri.hatalar.map(hata => (
          <Text color="error" size="footnote">
            {m.hata[hata.kod](hata.konum, hata.neden)}
          </Text>
        ))}
        <Box flexDirection="column" gap={1}>
          {gorunum.gosterilen === 0 && gorunum.gruplar.every(g => !g.kapali) ? (
            <Text dimColor size="footnote">
              {bosMesaji(veri, sorgu, secili, m)}
            </Text>
          ) : (
            gorunum.gruplar.map(g => (
              <Box key={`grup-${g.anahtar || '_'}`} flexDirection="column" gap={1}>
                {!(mod === 'yok' && g.anahtar === TEK_GRUP) && (
                  <Button
                    key={`grup-baslik-${g.anahtar || '_'}`}
                    plain
                    label={`${grupAdi(g.anahtar)} (${g.toplam})`}
                    onPress={() => grubuAcKapa($, grupKapaliAnahtari(mod, g.anahtar))}
                  >
                    <Text size="caption" weight="semibold" dimColor>
                      {`${g.kapali ? '▸' : '▾'} ${grupAdi(g.anahtar)}`}
                    </Text>
                    <Text size="caption" dimColor>
                      {` ${g.toplam}`}
                    </Text>
                  </Button>
                )}
                {g.satirlar.map(satirCiz)}
              </Box>
            ))
          )}
        </Box>
        {gorunum.toplam > gorunum.gosterilen && (
          <Button
            key="daha-fazla"
            plain
            label={m.dahaFazla(gorunum.gosterilen, gorunum.toplam)}
            onPress={() => update($, gosterilen, n => n + SAYFA)}
          >
            <Text size="footnote">{m.dahaFazla(gorunum.gosterilen, gorunum.toplam)}</Text>
          </Button>
        )}
        <Text size="caption" dimColor>{`arac-cubugu ${SURUM}`}</Text>
      </Box>
    )
  })
}

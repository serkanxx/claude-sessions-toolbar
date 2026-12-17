// Araç çubuğu: istem kutusunun üstünde bir satır. Solda "Oturumlar" yandaki paneli açar/kapatır, en sağda
// ▾ çubuğu kapatır. Panelde en üstte arama kutusu, altında seçili projenin masaüstü ve terminal
// oturumları (başka hesaplarınkiler dahil): çalışıyor = dönen simge, tamamlanmadı = kum saati,
// tamamlandı = yeşil tik.
//
// - Satıra tıklamak oturumu açar: masaüstü oturumları (başka hesabınkiler dahil) Claude
//   Desktop'ta, terminal oturumları terminalde `claude --resume` ile.
// - Durum simgesine tıklamak durumu elle değiştirir (tamamlandı → tamamlanmadı → çalışıyor → …);
//   otomatik duruma gelince elle işaret kalkar.
// - Hesabın e-postası ya da adı yerelde bulunursa o yazar ve tıklanamaz. Bulunamazsa "Bu hesap" /
//   "Diğer hesap …" yazar; ona çift tıklamak ad verir, ad o hesabın tüm satırlarında görünür.
// - Sabit yazılar (düğmeler, durum adları, bildirimler) Claude'un arayüz dilindedir (bkz. ./metinler.ts);
//   oturum adları ve uygulamanın yazdığı özetler çevrilmez.
//
// Tarama panel açıkken arka planda, adım adım yapılır (bkz. ./cekirdek.ts); çizim yalnız $.state okur.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderSurface, Timer } from 'claude-code'

import type {
  Dil,
  DurumIsareti,
  HesapBilgisi,
  OturumDurumu,
  OturumFiltresi,
  OturumListesi,
  OturumSatiri,
  TaramaHatasi,
} from '../types'
import {
  aramayaUyar,
  birlestir,
  bosOnbellek,
  canliKayitKlasoru,
  hesapBilgileriniOku,
  ONBELLEK_SURUMU,
  pidleriCoz,
  projeKokunuBul,
  sonParca,
  tara,
} from './cekirdek'
import type { DosyaGirdisi, Onbellek, Okuyucu, TaramaOrtami } from './cekirdek'
import {
  ayarAlani,
  dilKodu,
  ekranGenisligi,
  goreceZaman,
  masaustuOtomatikDili,
  METINLER,
  sistemDilleriniCoz,
} from './metinler'
import type { Metinler } from './metinler'

const PANEL = 'oturumlar'
/** Bir seferde gösterilen satır. */
const SAYFA = 30
/** İlk tarama bitince yenileme aralığı. */
const YENILEME_MS = 4000
/** İlk tarama sürerken adımlar arası bekleme. */
const DEVAM_MS = 50
/** Bir adımda en çok kaç dosya okuması. */
const OKUMA_BUTCESI = 60
const ONBELLEK_ANAHTARI = 'oturum-onbellegi'
const ISARET_ANAHTARI = 'durum-isaretleri'
const AD_ANAHTARI = 'hesap-adlari'
const KUCUK_ANAHTARI = 'cubuk-kucuk'
/** $.store sınırı 4 MiB; önbellek bunu aşarsa yalnız bellekte tutulur. */
const ONBELLEK_AZAMI = 3_500_000
/** İki basış bu süreden yakınsa çift tıklama sayılır (arayüzde çift tıklama olayı yok). */
const CIFT_TIK_MS = 600

const BOS_LISTE: OturumListesi = { proje: '', oturumlar: [], guncellendi: 0, kalanIs: 0, hatalar: [], hesaplar: {} }

// Alanları değişirse etiketi değiştir: yeniden yüklemeden sonra eski biçimdeki değer okunmaz.
// liste-4: durum nedeni ve hatalar yazı yerine kod.
const liste = atom({ plugin: 'arac-cubugu', key: 'liste' } as const, BOS_LISTE, { shape: 'liste-4' })
const filtre = atom({ plugin: 'arac-cubugu', key: 'filtre' } as const, 'tumu' as OturumFiltresi)
const gosterilen = atom({ plugin: 'arac-cubugu', key: 'gosterilen' } as const, SAYFA)
const acik = atom({ plugin: 'arac-cubugu', key: 'acik' } as const, false)
const arama = atom({ plugin: 'arac-cubugu', key: 'arama' } as const, '')
const isaretler = atom({ plugin: 'arac-cubugu', key: 'isaretler' } as const, {} as Record<string, DurumIsareti>)
const hesapAdlari = atom({ plugin: 'arac-cubugu', key: 'hesapAdlari' } as const, {} as Record<string, string>)
const duzenlenenHesap = atom({ plugin: 'arac-cubugu', key: 'duzenlenenHesap' } as const, '')
const kucuk = atom({ plugin: 'arac-cubugu', key: 'kucuk' } as const, false)
const dil = atom({ plugin: 'arac-cubugu', key: 'dil' } as const, 'en' as Dil)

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

const DURUM_SVG: Record<OturumDurumu, string> = {
  calisiyor: DONEN_SVG,
  bekliyor: KUM_SAATI_SVG,
  tamamlandi: TIK_SVG,
}

const FILTRELER: OturumFiltresi[] = ['tumu', 'calisiyor', 'bekliyor', 'tamamlandi']

/** Simgeye her tıklamada durum bu sırayla ilerler. */
const DURUM_SIRASI: OturumDurumu[] = ['tamamlandi', 'bekliyor', 'calisiyor']

/** Hesap etiketlerinin renkleri: açık ve koyu temada okunur, birbirinden ayrışır. */
const HESAP_RENKLERI = ['#2563eb', '#ea580c', '#9333ea', '#16a34a', '#db2777', '#0d9488']

const MASAUSTU_KIMLIGI = /^local_[0-9a-f-]{36}$/i
const CLI_KIMLIGI = /^[0-9a-f-]{36}$/i

// ---------------------------------------------------------------- tarama döngüsü

let onbellek: Onbellek | undefined
let zamanlayici: Timer | undefined
let taramaSuruyor = false
let onbellekKirli = false
let sonKayit = 0
let hesapBilgileri: Record<string, HesapBilgisi> | undefined

function hataMetni(hata: unknown): string {
  const metin = hata instanceof Error ? hata.message : String(hata)
  return metin.length > 200 ? `${metin.slice(0, 197)}…` : metin
}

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
type Sabitler = Omit<TaramaOrtami, 'canliPidler'> & {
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
  let masaustuUygulamasi: string | null = null
  if (windowsMu) {
    const appData = await $.env.get('APPDATA')
    if (appData) masaustuUygulamasi = birlestir(ayrac, appData, 'Claude')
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
    const deger = (await $.store.get(ONBELLEK_ANAHTARI)) as Partial<Onbellek> | undefined
    if (deger && deger.surum === ONBELLEK_SURUMU && deger.masaustu && deger.transkript && deger.arsiv && deger.arsivCli) {
      return deger as Onbellek
    }
  } catch {
    // okunamayan önbellek: baştan taranır
  }
  return bosOnbellek()
}

/** Önbellek ilk tarama bitince, akordiyon kapanınca ve arada en çok dakikada bir kaydedilir. */
const KAYIT_ARALIGI_MS = 60_000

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

async function taramaAdimi($: EngineInterface): Promise<void> {
  if (taramaSuruyor) return
  taramaSuruyor = true
  zamanlayici = undefined
  let bekle = YENILEME_MS
  try {
    const simdi = await $.clock.now()
    const sabit = await sabitleriAl($, simdi)
    // Uygulamanın dili değiştiyse yazılar en geç TAZELIK_MS sonra yeni dile geçer.
    await diliGuncelle($).catch(() => undefined)
    const ortam: TaramaOrtami = { ...sabit, canliPidler: await canliPidler($, sabit.windowsMu, simdi) }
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
      oturumlar: sonuc.oturumlar,
      guncellendi: simdi,
      kalanIs: sonuc.kalanIs,
      hatalar: sonuc.hatalar,
      hesaplar: hesapBilgileri,
    }
    const eski = await read($, liste)
    // Göreli zamanlar ("5 dk önce") eskimesin diye içerik aynı olsa da dakikada bir yazılır.
    if (!ayniIcerik(eski, yeni) || simdi - eski.guncellendi > 60_000) await update($, liste, () => yeni)
    if (sonuc.kalanIs > 0) bekle = DEVAM_MS
    const ilkTaramaYeniBitti = sonuc.kalanIs === 0 && eski.kalanIs > 0
    if (ilkTaramaYeniBitti || simdi - sonKayit >= KAYIT_ARALIGI_MS) await onbellegiKaydet($, simdi)
  } catch (hata) {
    const taramaHatasi: TaramaHatasi = { kod: 'tarama', konum: '', neden: hataMetni(hata) }
    await update($, liste, eski => ({ ...eski, hatalar: [taramaHatasi] })).catch(() => undefined)
  } finally {
    taramaSuruyor = false
  }
  if (await read($, acik).catch(() => false)) {
    // Beklerken "Yenile" yeni bir zamanlayıcı kurmuş olabilir: ikisi birden çalışmasın.
    ;(zamanlayici as Timer | undefined)?.cancel()
    zamanlayici = $.clock.after(bekle, () => {
      void taramaAdimi($)
    })
  }
}

function taramayiBaslat($: EngineInterface): void {
  if (taramaSuruyor) return
  zamanlayici?.cancel()
  zamanlayici = undefined
  void taramaAdimi($)
}

/** "Yenile": klasör listeleri, süreç listesi, yollar, dil ve hesap kimlikleri baştan okunur. */
function tazeTara($: EngineInterface): void {
  listeOnbellegi.clear()
  pidKaydi = undefined
  sabitler = undefined
  hesapBilgileri = undefined
  dilKaydi = undefined
  sistemDilleriKaydi = undefined
  taramayiBaslat($)
}

async function taramayiDurdur($: EngineInterface): Promise<void> {
  zamanlayici?.cancel()
  zamanlayici = undefined
  await onbellegiKaydet($, await $.clock.now())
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

/** Elle işaretler ve hesap adları oturumlar arasında $.store'da tutulur; durum değerlerine yüklenir. */
async function kaliciDegerleriYukle($: EngineInterface): Promise<void> {
  try {
    const isaret = await $.store.get(ISARET_ANAHTARI)
    if (isaret && typeof isaret === 'object' && !Array.isArray(isaret)) {
      await update($, isaretler, () => isaret as Record<string, DurumIsareti>)
    }
    const adlar = await $.store.get(AD_ANAHTARI)
    if (adlar && typeof adlar === 'object' && !Array.isArray(adlar)) {
      await update($, hesapAdlari, () => adlar as Record<string, string>)
    }
    const kucukMu = await $.store.get(KUCUK_ANAHTARI)
    if (typeof kucukMu === 'boolean') await update($, kucuk, () => kucukMu)
  } catch {
    // depo okunamadı: bu oturumdaki değerler kalır
  }
}

/** Panel kapandı (düğmeyle ya da panelin kendi kapatma işaretiyle): tarama durur, önbellek kaydedilir. */
async function panelKapandi($: EngineInterface): Promise<void> {
  await update($, acik, () => false)
  await update($, duzenlenenHesap, () => '')
  await taramayiDurdur($)
}

/** Araç çubuğundaki düğme: yandaki Oturumlar panelini açar ya da kapatır. */
async function paneliAcKapa($: EngineInterface): Promise<void> {
  let m = await metinleriAl($)
  try {
    if (await read($, acik)) {
      await $.ui.close({ id: PANEL })
      await panelKapandi($)
      return
    }
    m = await diliGuncelle($, true)
    const sonuc = await $.ui.open({ id: PANEL, title: m.oturumlar })
    if (!sonuc.isPlaced) {
      $.ui.toast(m.bildirim.panelAcilamadi(String(sonuc.reason)))
      return
    }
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

/** Satırın elle işareti: kendi anahtarında, yoksa birleştirilen öbür kayıtlarınkinde. */
function elleIsaret(isaret: Record<string, DurumIsareti>, o: OturumSatiri): DurumIsareti | undefined {
  return isaret[o.anahtar] ?? o.esAnahtarlar.map(a => isaret[a]).find(x => x !== undefined)
}

/**
 * Sağdaki ok: araç çubuğunu tamamen kapatır (bant hiç çizilmez; istem kutusunun sağında yalnız ▴ kalır) ya da
 * yeniden açar. Panel durumuna dokunmaz.
 */
async function cubuguKapatAc($: EngineInterface, kapali: boolean): Promise<void> {
  try {
    await update($, kucuk, () => kapali)
    await $.store.set(KUCUK_ANAHTARI, kapali)
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.cubukHatasi(hataMetni(hata)))
  }
}

/** Simgeye tıklama: durum sıradaki duruma geçer; otomatik duruma gelince elle işaret kalkar. */
async function durumuDegistir($: EngineInterface, o: OturumSatiri): Promise<void> {
  try {
    const simdi = await $.clock.now()
    await update($, isaretler, eski => {
      const kopya = { ...eski }
      const etkin = elleIsaret(kopya, o)?.durum ?? o.durum
      const sonraki = DURUM_SIRASI[(DURUM_SIRASI.indexOf(etkin) + 1) % DURUM_SIRASI.length] ?? 'tamamlandi'
      // Birleştirilmiş satırın öbür kayıtlarındaki eski işaretler de kalkar: işaret tek yerde tutulur.
      for (const anahtar of o.esAnahtarlar) delete kopya[anahtar]
      if (sonraki === o.durum) delete kopya[o.anahtar]
      else kopya[o.anahtar] = { durum: sonraki, zaman: simdi }
      return kopya
    })
    await $.store.set(ISARET_ANAHTARI, await read($, isaretler))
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
    await update($, hesapAdlari, eski => {
      const kopya = { ...eski }
      if (temiz) kopya[kimlik] = temiz
      else delete kopya[kimlik]
      return kopya
    })
    await update($, duzenlenenHesap, () => '')
    await $.store.set(AD_ANAHTARI, await read($, hesapAdlari))
  } catch (hata) {
    $.ui.toast((await metinleriAl($)).bildirim.adHatasi(hataMetni(hata)))
  }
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

/**
 * Hesabın görünen adı: yerelde bulunan e-posta ya da ad; bulunamazsa kullanıcının verdiği ad, o da
 * yoksa "Bu hesap" / "Diğer hesap …" (seçili dilde).
 */
function hesapAdi(o: OturumSatiri, adlar: Record<string, string>, bilgiler: Record<string, HesapBilgisi>, m: Metinler): string {
  if (!o.hesapKimligi) return ''
  return (
    bulunanKimlik(o.hesapKimligi, bilgiler) ||
    adlar[o.hesapKimligi] ||
    (o.buHesap ? m.buHesap : m.digerHesap(o.hesapKimligi.slice(0, 6)))
  )
}

/** Her hesaba sabit bir renk: kimlikler sıralanıp renk dizisinden sırayla verilir. */
function hesapRenkleri(oturumlar: readonly OturumSatiri[]): Map<string, string> {
  const kimlikler = [...new Set(oturumlar.flatMap(o => [o.hesapKimligi, ...o.ortakHesaplar]).filter(Boolean))].sort()
  return new Map(kimlikler.map((k, i) => [k, HESAP_RENKLERI[i % HESAP_RENKLERI.length] ?? '#2563eb']))
}

/** Bir hesap kimliğinin görünen adı (satırdan bağımsız): ortak hesapları yazmak için. */
function kimlikAdi(kimlik: string, adlar: Record<string, string>, bilgiler: Record<string, HesapBilgisi>, m: Metinler): string {
  return bulunanKimlik(kimlik, bilgiler) || adlar[kimlik] || m.digerHesap(kimlik.slice(0, 6))
}

function altYazi(s: Satir, simdi: number, m: Metinler): string {
  const o = s.o
  const parcalar: string[] = [m.kaynak[o.kaynak]]
  if (s.ortak.length > 0) parcalar.push(m.ortakKonusma(s.ortak.join(', ')))
  if (o.calismaYeri) parcalar.push(m.worktree(o.calismaYeri))
  const zaman = goreceZaman(m, o.sonEtkinlik, simdi)
  if (zaman) parcalar.push(zaman)
  if (o.buOturum) parcalar.push(m.buOturum)
  if (s.elle) parcalar.push(m.elleIsaretlendi)
  const ayrinti = ayrintiYazisi(o, m)
  if (ayrinti) parcalar.push(ayrinti)
  return parcalar.join(' · ')
}

/** Çizilecek satır: otomatik durumun üstüne elle işaret, hesap adı ve ortak hesapların adları. */
type Satir = { o: OturumSatiri; etkin: OturumDurumu; elle: boolean; hesap: string; ortak: string[] }

/** Aramanın baktığı metin: görünen yazılar seçili dilde; durum sözcükleri ayrıca İngilizce de. */
function aramaHedefi(s: Satir, bilgiler: Record<string, HesapBilgisi>, m: Metinler): string {
  const bilgi = bilgiler[s.o.hesapKimligi]
  const en = METINLER.en
  return [
    basligi(s.o, m),
    ayrintiYazisi(s.o, m),
    m.kaynak[s.o.kaynak],
    s.o.kaynak === 'masaustu' ? 'desktop' : 'cli',
    s.hesap,
    ...s.ortak,
    s.ortak.length > 0 ? m.ortakKonusma('') : '',
    bilgi?.eposta ?? '',
    bilgi?.ad ?? '',
    s.o.buHesap ? m.buHesap : s.o.hesapKimligi ? m.digerHesap('') : '',
    s.o.calismaYeri ? m.worktree(s.o.calismaYeri) : '',
    m.durum[s.etkin],
    m.durumSozcukleri[s.etkin],
    m === en ? '' : `${en.durum[s.etkin]} ${en.durumSozcukleri[s.etkin]}`,
    s.o.buOturum ? m.buOturum : '',
    s.elle ? m.elleIsaretlendi : '',
  ].join(' ')
}

type Sayilar = Record<OturumDurumu, number> & { tumu: number }

function say(durumlar: readonly OturumDurumu[]): Sayilar {
  const sayilar: Sayilar = { tumu: durumlar.length, calisiyor: 0, bekliyor: 0, tamamlandi: 0 }
  for (const d of durumlar) sayilar[d]++
  return sayilar
}

function ozetCumlesi(s: Sayilar, m: Metinler): string {
  return m.ozet(s.calisiyor, s.bekliyor, s.tamamlandi)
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
    // Panel açıkken mod yeniden yüklendiyse: panel yeniden açılır (açıksa yerinde kalır), tarama sürer.
    // Açılamazsa düğme kapalı görünür; tek tıkla yeniden açılır.
    if (await read($, acik)) {
      const acilis = await $.ui.open({ id: PANEL, title: m.oturumlar }).catch(() => undefined)
      if (acilis?.isPlaced) taramayiBaslat($)
      else await update($, acik, () => false)
    }
    return sonuc
  })

  // Panel kapanınca (düğmeyle ya da panelin kendi kapatma işaretiyle) tarama durur, önbellek kaydedilir.
  // Kapanmayı hiçbir durumda engellemez: kanca hata verse de .catch kapanmayı sürdürür.
  on('ui.close', async ($, e, next) => {
    const sonuc = await next(e)
    if (e.id === PANEL) await panelKapandi($)
    return sonuc
  }).catch(($, e, next) => next(e))

  // Araç çubuğu: istem kutusunun üstündeki satır. Solda "Oturumlar" (yandaki paneli açar/kapatır), en sağda
  // ▾ (çubuğu tamamen kapatır). Masaüstünde ve terminalde tek satırlık bir Client çizer: düğmelerin iç
  // boşluğu olmadığından çubuk olabildiğince alçak kalır; dış çerçeve ve boşlukları uygulamanındır.
  // Kapalıyken bant hiç çizilmez: yalnız istem kutusunun sağındaki ▴ (BesidePrompt) kalır.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, kucuk))) return next(e)
    const acikMi = await read($, acik)
    const m = await metinleriAl($)
    if (e.surface === 'desktop' || e.surface === 'terminal') {
      const { Box, Client } = $.ui.resolve(e)
      // Yazının tıklanınca sayıldığı genişlik: yazı + yanındaki boşluk (geniş Doğu Asya harfleri 2 sütun).
      const yaziGenisligi = ekranGenisligi(m.oturumlar) + 3
      return (
        <Box flexDirection="row">
          <Client
            key="cubuk"
            module="./cubuk-istemci.tsx"
            props={{ tur: 'bant', acik: acikMi, etiket: m.oturumlar, yaziGenisligi }}
            flexGrow={1}
          />
        </Box>
      )
    }
    // Client çizmeyen yüzeyler (VS Code, telefon): düğmelerle.
    const { Box, Text, Button } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" alignItems="center">
        <Button key="oturumlar" plain label={m.oturumlar} onPress={() => paneliAcKapa($)}>
          <Text size="caption" weight="semibold" color={acikMi ? 'claude' : undefined}>
            {m.oturumlar}
          </Text>
        </Button>
        <Box flexGrow={1} />
        <Button key="cubuk-ok" plain label={m.cubuguKapat} onPress={() => cubuguKapatAc($, true)}>
          <Text size="caption" dimColor>
            ▾
          </Text>
        </Button>
      </Box>
    )
  })

  // Çubuk kapalıyken istem kutusunun sağındaki boşlukta yalnız ▴: tıklayınca çubuk geri gelir.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (!(await read($, kucuk)) || e.props.maxColumns < 2) return next(e)
    if (e.surface === 'desktop') {
      const { Client } = $.ui.resolve(e)
      return <Client key="cubuk-ac" module="./cubuk-istemci.tsx" props={{ tur: 'ok' }} width={2} />
    }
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
    const elleIsaretler = await read($, isaretler)
    const adlar = await read($, hesapAdlari)
    const duzenlenen = await read($, duzenlenenHesap)
    const m = await metinleriAl($)
    const simdi = await $.clock.now()

    const renkler = hesapRenkleri(veri.oturumlar)
    const satirlar: Satir[] = veri.oturumlar.map(o => {
      const isaret = elleIsaret(elleIsaretler, o)
      return {
        o,
        etkin: isaret?.durum ?? o.durum,
        elle: isaret !== undefined,
        hesap: hesapAdi(o, adlar, veri.hesaplar, m),
        ortak: o.ortakHesaplar.map(k => kimlikAdi(k, adlar, veri.hesaplar, m)),
      }
    })
    const toplam = say(satirlar.map(s => s.etkin))

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column">
          <Text bold>{m.oturumlar}</Text>
          <Text dimColor>{ozetCumlesi(toplam, m)}</Text>
        </Box>
      )
    }

    const aramali = satirlar.filter(s => aramayaUyar(sorgu, aramaHedefi(s, veri.hesaplar, m)))
    const aramaSayilari = say(aramali.map(s => s.etkin))
    const suzulmus = secili === 'tumu' ? aramali : aramali.filter(s => s.etkin === secili)
    const gorunen = suzulmus.slice(0, adet)
    const projeAdi = sonParca(veri.proje)
    const altBilgi = veri.kalanIs > 0 ? m.taraniyor(veri.kalanIs) : ''

    const durumDugmesi = (s: Satir) => {
      const etiket = `${m.durum[s.etkin]}${s.elle ? ` ${m.elle}` : ''}`
      if (e.surface === 'terminal') {
        const glif = s.etkin === 'tamamlandi' ? '✔' : s.etkin === 'calisiyor' ? '↻' : '⌛'
        const renk = s.etkin === 'tamamlandi' ? 'success' : s.etkin === 'calisiyor' ? 'suggestion' : 'warning'
        return (
          <Button key={`durum-${s.o.anahtar}`} plain label={etiket} onPress={() => durumuDegistir($, s.o)}>
            <Text color={renk}>{glif}</Text>
          </Button>
        )
      }
      const { Svg } = $.ui.resolve(e)
      return (
        <Button key={`durum-${s.o.anahtar}`} plain label={etiket} onPress={() => durumuDegistir($, s.o)}>
          <Svg source={DURUM_SVG[s.etkin]} alt={etiket} width={16} height={16} />
        </Button>
      )
    }

    // Hesapların renk açıklaması: e-posta ya da ad yerelde bulunduysa düz yazı (tıklanamaz); bulunamadıysa
    // çift tıklayıp ad verilir (satırların tamamı oturumu açtığından ad verme burada).
    const buHesapKimligi = veri.oturumlar.find(o => o.buHesap)?.hesapKimligi ?? ''
    const hesapEtiketiAdi = (kimlik: string) =>
      bulunanKimlik(kimlik, veri.hesaplar) ||
      adlar[kimlik] ||
      (kimlik === buHesapKimligi ? m.buHesap : m.digerHesap(kimlik.slice(0, 6)))
    const hesapCipi = (kimlik: string) => {
      const renk = renkler.get(kimlik) ?? '#2563eb'
      const ad = hesapEtiketiAdi(kimlik)
      if (bulunanKimlik(kimlik, veri.hesaplar)) {
        return (
          <Text size="caption" weight="semibold" color={renk}>
            {ad}
          </Text>
        )
      }
      return (
        <Button key={`hesap-${kimlik}`} plain label={ad} onPress={() => hesabaBasildi($, kimlik)}>
          <Text size="caption" weight="semibold" color={renk}>
            {ad}
          </Text>
        </Button>
      )
    }
    const [adOncesi, adSonrasi] = m.yeniAd

    return (
      <Box flexDirection="column" gap={1}>
        <Input
          key="arama"
          value={sorgu}
          placeholder={m.aramaIpucu}
          submitLabel={m.ara}
          onInput={deger => aramaYaz($, deger)}
          onSubmit={deger => aramaYaz($, deger)}
        />
        <Box flexDirection="row" gap={1} alignItems="center" flexWrap="wrap">
          <Text size="footnote" dimColor>
            {projeAdi ? `${projeAdi} · ` : ''}
            {ozetCumlesi(toplam, m)}
            {altBilgi ? ` · ${altBilgi}` : ''}
          </Text>
          <Button key="yenile" plain label={m.yenile} onPress={() => tazeTara($)}>
            <Text size="footnote" dimColor>
              {`↻ ${m.yenile}`}
            </Text>
          </Button>
        </Box>
        <Box flexDirection="row" gap={1} flexWrap="wrap">
          {FILTRELER.map(f => (
            <Button
              key={`filtre-${f}`}
              label={`${m.filtre[f]} ${aramaSayilari[f]}`}
              variant={secili === f ? 'primary' : 'secondary'}
              onPress={async () => {
                await update($, filtre, () => f)
                await update($, gosterilen, () => SAYFA)
              }}
            />
          ))}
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
          {gorunen.length === 0 ? (
            <Text dimColor size="footnote">
              {bosMesaji(veri, sorgu, secili, m)}
            </Text>
          ) : (
            gorunen.map(s => (
              <Box key={`satir-${s.o.anahtar}`} flexDirection="row" gap={1} alignItems="flex-start">
                {durumDugmesi(s)}
                {/* Satırın (simge dışında) tamamı tek kart düğme: nereye tıklanırsa oturum açılır. */}
                <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                  <Button key={`ac-${s.o.anahtar}`} plain label={basligi(s.o, m)} onPress={press => oturumuAc($, s.o, press.surface)}>
                    <Box flexDirection="column">
                      <Text size="heading" weight={s.o.buOturum ? 'bold' : 'semibold'} wrap="truncate-end" maxLines={1}>
                        {basligi(s.o, m)}
                      </Text>
                      <Box flexDirection="row" gap={1}>
                        {s.hesap !== '' && (
                          <Text size="caption" weight="semibold" color={renkler.get(s.o.hesapKimligi) ?? '#2563eb'}>
                            {s.hesap}
                          </Text>
                        )}
                        <Text size="caption" dimColor wrap="truncate-end" maxLines={1}>
                          {altYazi(s, simdi, m)}
                        </Text>
                      </Box>
                    </Box>
                  </Button>
                </Box>
              </Box>
            ))
          )}
        </Box>
        {suzulmus.length > gorunen.length && (
          <Button
            key="daha-fazla"
            plain
            label={m.dahaFazla(gorunen.length, suzulmus.length)}
            onPress={() => update($, gosterilen, n => n + SAYFA)}
          >
            <Text size="footnote">{m.dahaFazla(gorunen.length, suzulmus.length)}</Text>
          </Button>
        )}
      </Box>
    )
  })
}

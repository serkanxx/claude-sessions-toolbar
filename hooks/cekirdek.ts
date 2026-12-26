// Oturum tarayıcısının çekirdeği.
//
// Claude masaüstü uygulamasının oturum kayıtlarını (<veri klasörü>\claude-code-sessions\<hesap>\<org>\local_*.json;
// klasörün yeri için bkz. masaustuVeriKlasorunuBul), çalışan oturumların kayıt dosyalarını
// (~/.claude/sessions/<pid>.json) ve terminal transkriptlerini (~/.claude/projects/<proje>/<oturum>.jsonl)
// okuyup seçili projenin oturumlarını durumlarıyla listeler.
//
// Dosya erişimi dışarıdan verilir (eklentide $.fs, denemede Node): burada yalnız ayrıştırma ve
// birleştirme var; Node ya da DOM kullanılmaz. Okumalar artımlıdır: değişmeyen dosya (aynı boyut ve
// değişim zamanı) önbellekten gelir.
//
// Kullanıcıya görünen sabit yazı üretilmez: durum nedenleri ve hatalar kod olarak döner, çizim onları
// seçili dile çevirir (bkz. ./metinler.ts). Başlık ve uygulamanın yazdığı özet veridir, olduğu gibi kalır.

import type { AyrintiKodu, Cakisma, HesapBilgisi, OturumDurumu, OturumKaynagi, OturumSatiri, TaramaHatasi } from '../types'

export type DosyaGirdisi = {
  ad: string
  tur: 'dosya' | 'klasor' | 'diger'
  boyut: number
  degisim: number
}

export type Okuyucu = {
  /** Klasörü listeler; klasör yoksa boş dizi döner. */
  listele: (yol: string) => Promise<DosyaGirdisi[]>
  /** Metni okur; aralık verilirse yalnız o bayt aralığını. */
  oku: (yol: string, aralik?: { bas: number; uzunluk: number }) => Promise<string>
}

export type TaramaOrtami = {
  ayrac: '\\' | '/'
  /** ~/.claude (ya da CLAUDE_CONFIG_DIR) */
  claudeKlasoru: string
  /** Masaüstü uygulamasının veri klasöründeki claude-code-sessions; masaüstü uygulaması yoksa null */
  masaustuKlasoru: string | null
  /** Seçili projenin kökü (worktree'den ana klasöre indirgenmiş), özgün yazımla. */
  projeKoku: string
  /** Bu oturumun kimliği ($.session.id()). */
  buOturumKimligi: string
  /** Canlı süreç kimlikleri; null: denetlenemedi, kayıttaki her süreç canlı sayılır. */
  canliPidler: ReadonlySet<number> | null
  /** Taramanın anı, epoch ms: yakın zamandaki dosya düzenlemelerini seçmek için. */
  simdi: number
}

/** Masaüstü oturum kaydından gereken alanlar. */
export type MasaustuOzeti = {
  id: string
  cli: string
  sonCli: string
  /** Oturumun açıldığı klasör (originCwd, yoksa cwd). */
  klasor: string
  /** Oturumun şu an çalıştığı klasör (worktree olabilir). */
  calisma: string
  baslik: string
  arsiv: boolean
  sonEtkinlik: number
  /** Uygulamanın tur özeti: completed | blocked | review_ready | '' */
  kategori: string
  ozetAyrinti: string
  gereken: string
  /** Özet son asistan mesajına mı ait (bayat değil mi). */
  ozetGuncel: boolean
  turAcik: boolean
  hata: boolean
  kesik: boolean
}

/** Transkriptten gereken alanlar. */
export type TranskriptOzeti = {
  /** entrypoint: cli | claude-desktop | claude-vscode | sdk-… ; bulunamazsa '?' */
  giris: string
  klasor: string
  baslik: string
  ilkIstem: string
  /** Son `last-prompt` satırındaki istem: başlık yoksa yedek başlık. */
  sonIstem: string
  /** session-owner satırındaki hesap kimliği; bilinmiyorsa boş. */
  hesap: string
  /** Yalnız terminal oturumlarında dolu. */
  durum: OturumDurumu | ''
  /** Durumun nedeni (kod). */
  ayrinti: AyrintiKodu
  mesajVar: boolean
}

export type Onbellek = {
  surum: number
  masaustu: Record<string, { m: number; s: number; o: MasaustuOzeti | null }>
  transkript: Record<string, { m: number; s: number; o: TranskriptOzeti }>
  arsiv: Record<string, { m: number; s: number; idler: string[] }>
  /**
   * Arşivlenmiş kayıtların terminal oturum kimliği (yalnız ilk 2 KB okunur): terminalden alınıp
   * sonra arşivlenen oturumun transkripti "Terminal" satırı olarak görünmesin.
   */
  arsivCli: Record<string, { m: number; s: number; cli: string; son: number }>
  /**
   * Açık oturumların transkriptlerinden okunan dosya düzenlemeleri: `s` okunan bayt (bir satır başı),
   * `d` dosya anahtarı → { özgün yol, son düzenleme anı }. Yalnız yakın zamandakiler tutulur.
   */
  duzenleme: Record<string, DuzenlemeKaydi>
}

/** Bir transkriptin artımlı okunan düzenleme özeti. */
export type DuzenlemeKaydi = { s: number; d: Record<string, { y: string; t: number }> }

export type CanliKayit = {
  pid: number
  oturum: string
  klasor: string
  giris: string
  masaustuKimligi: string
  /** busy | waiting | idle */
  durum: string
  ad: string
  guncellendi: number
}

export type TaramaSonucu = {
  oturumlar: OturumSatiri[]
  /** Bütçe yetmediği için bu turda okunamayan dosya sayısı (açık oturumların düzenlemeleri hariç). */
  kalanIs: number
  /** Açık oturumların düzenlemelerinden okunmayı bekleyen var: adım hemen yinelenmeli (ilk tarama sayılmaz). */
  duzenlemeKaldi: boolean
  hatalar: TaramaHatasi[]
  onbellekDegisti: boolean
  /** Çalışan oturum kayıtlarından biri süreç listesinde yok: liste eski olabilir, yenilenmeli. */
  bilinmeyenPid: boolean
}

/** 4: transkript özetindeki durum nedeni Türkçe yazı yerine kod. 5: dosya düzenlemeleri. */
export const ONBELLEK_SURUMU = 5

/** Bu süreden eski dosya düzenlemeleri çakışma sayılmaz. */
export const CAKISMA_PENCERESI_MS = 3 * 60 * 60_000
/** Açık oturumun transkriptinin ilk okunuşunda sondan en çok bu kadarına bakılır; sonra yalnız eklenen kısım. */
const DUZENLEME_ILK_OKUMA = 2 * 1024 * 1024
/** Dosyayı değiştiren araçlar. */
const DUZENLEME_ARACLARI = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
/** Ön süzgeç: yalnız bu satırlar ayrıştırılır (gerçek transkriptte tam ayrıştırmayla aynı sonuç, ~8 kat hızlı). */
const DUZENLEME_ON_SUZGECI = /"name":"(?:Edit|Write|MultiEdit|NotebookEdit)"/
/** Bir tarama adımında en çok kaç transkriptin düzenlemeleri okunur. */
const DUZENLEME_BUTCESI = 4

/** Arşivlenmiş kayıttan okunan baş: cliSessionId ve lastActivityAt ilk alanlardandır. */
const ARSIV_BAS_UZUNLUGU = 4096

/** Terminalden (ya da VS Code'dan) açılmış sayılan transkript giriş noktaları. */
const TERMINAL_GIRISLERI = new Set(['cli', 'claude-vscode'])

const BAS_UZUNLUGU = 16 * 1024
const KUYRUK_UZUNLUGU = 64 * 1024
const TAM_OKUMA_SINIRI = 128 * 1024
const AZAMI_OKUMA = 4 * 1024 * 1024 - 1
/** İlk istemi aramak için (ilk satırlar 40 KB'ı aşan ekler olabilir). */
const TRANSKRIPT_BAS = 128 * 1024
/** Kuyrukta giriş noktası yoksa başta aranacak uzunluk. */
const TRANSKRIPT_GENIS_BAS = 256 * 1024
const TRANSKRIPT_KUYRUK = 64 * 1024
/** Kuyrukta mesaj satırı yoksa (son satırlar büyük ekler) okunacak geniş kuyruk. */
const TRANSKRIPT_GENIS_KUYRUK = 1024 * 1024
/** Masaüstünün başlattığı oturumların mesaj satırlarında olan alan; gerçek terminal oturumunda yok. */
const MASAUSTU_ISARETI = '"clientPlatform":"'
/** Masaüstünün `cli` giriş noktasıyla başlattığı oturumlar: terminal sayılmaz. */
const MASAUSTU_CLI = 'cli-masaustu'

export function bosOnbellek(): Onbellek {
  return { surum: ONBELLEK_SURUMU, masaustu: {}, transkript: {}, arsiv: {}, arsivCli: {}, duzenleme: {} }
}

/**
 * Depodan okunan önbelleği doğrular; uymayan değer için null (baştan taranır).
 *
 * Sürüm 4 de kabul edilir: 5'ten tek farkı `duzenleme` alanının olmayışıdır. Eski sürümü çalıştıran açık
 * oturumlar aynı anahtara sürüm 4 yazmayı sürdürür; reddedilseydi her yeni oturum ~140 MB'lık soğuk taramayı
 * baştan yapardı. Düzenlemeler boş başlar; yalnız açık oturumların transkriptlerinden yeniden okunur.
 */
export function onbellegiCoz(deger: unknown): Onbellek | null {
  if (deger === null || typeof deger !== 'object') return null
  const o = deger as Partial<Onbellek>
  if (!o.masaustu || !o.transkript || !o.arsiv || !o.arsivCli) return null
  if (o.surum === ONBELLEK_SURUMU && o.duzenleme) return o as Onbellek
  if (o.surum === 4) {
    return { surum: ONBELLEK_SURUMU, masaustu: o.masaustu, transkript: o.transkript, arsiv: o.arsiv, arsivCli: o.arsivCli, duzenleme: {} }
  }
  return null
}

// ---------------------------------------------------------------- yollar

export function birlestir(ayrac: string, ...parcalar: string[]): string {
  return parcalar
    .filter(p => p !== '')
    .map((p, i) => (i === 0 ? p.replace(/[\\/]+$/, '') : p.replace(/^[\\/]+|[\\/]+$/g, '')))
    .join(ayrac)
}

/** Karşılaştırma için: ayraçlar '/', sondaki ayraç yok, küçük harf (Windows yolları). */
function yolAnahtari(yol: string): string {
  return yol.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

const WORKTREE_SONEKI = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+[\\/]?$/i

/** Worktree kökünü (…\.claude\worktrees\<ad>) ana proje klasörüne indirger. */
export function projeKokunuBul(kok: string): string {
  return kok.replace(WORKTREE_SONEKI, '')
}

/** Yol proje klasörünün kendisi ya da altında mı (kardeş klasör sayılmaz). */
export function projeIcinde(yol: string, kok: string): boolean {
  if (!yol || !kok) return false
  const a = yolAnahtari(yol)
  const b = yolAnahtari(kok)
  return a === b || a.startsWith(b + '/')
}

/** Ana klasörde '', worktree'de worktree adı, başka alt klasörde göreli yol. */
export function calismaYeriAdi(yol: string, kok: string): string {
  if (!yol || yolAnahtari(yol) === yolAnahtari(kok)) return ''
  const duz = yol.replace(/\\/g, '/')
  const worktree = /\/\.claude\/worktrees\/([^/]+)/i.exec(duz)
  if (worktree?.[1]) return worktree[1]
  return duz.slice(kok.replace(/\\/g, '/').replace(/\/+$/, '').length + 1)
}

/** Claude Code'un ~/.claude/projects altındaki klasör adı: harf ve rakam dışı her karakter '-'. */
export function projeKlasorAdi(kok: string): string {
  return kok.replace(/[^a-zA-Z0-9]/g, '-')
}

export function sonParca(yol: string): string {
  const parcalar = yol.split(/[\\/]/).filter(Boolean)
  return parcalar[parcalar.length - 1] ?? ''
}

// ---------------------------------------------------------------- masaüstü veri klasörü

/** Windows paketinin ve yeni sürümlerin veri klasörü adı: "Claude_…" / "claude_…". */
const CLAUDE_KLASORU = /^claude_/i

/**
 * Claude Desktop'ın Windows'taki veri klasörü: oturum kayıtları (claude-code-sessions) ve arayüz dili
 * (config.json) bunun altındadır. Yeri kuruluma göre değişir:
 * - %APPDATA%\Claude;
 * - %LOCALAPPDATA%\Packages\Claude_*\LocalCache\Roaming\Claude (Windows paketinin kendi %APPDATA%'sı);
 * - %LOCALAPPDATA%\Claude-Data\claude_* (yeni sürümler).
 * Eski yerde dosya kalmış olabilir: config.json'u en son değişen seçilir, hiçbirinde yoksa %APPDATA%\Claude.
 * Okunamayan yer atlanır, öbürlerine yine bakılır.
 */
export async function masaustuVeriKlasorunuBul(
  listele: Okuyucu['listele'],
  ayrac: string,
  appData: string | undefined,
  yerelAppData: string | undefined,
): Promise<string | null> {
  const bak = (yol: string): Promise<DosyaGirdisi[]> => listele(yol).catch(() => [])
  const claudeKlasorleri = async (ust: string): Promise<string[]> =>
    (await bak(ust)).filter(g => g.tur !== 'dosya' && CLAUDE_KLASORU.test(g.ad)).map(g => birlestir(ayrac, ust, g.ad))

  const varsayilan = appData ? birlestir(ayrac, appData, 'Claude') : null
  const adaylar = varsayilan ? [varsayilan] : []
  if (yerelAppData) {
    const paketler = await claudeKlasorleri(birlestir(ayrac, yerelAppData, 'Packages'))
    adaylar.push(...paketler.map(p => birlestir(ayrac, p, 'LocalCache', 'Roaming', 'Claude')))
    adaylar.push(...(await claudeKlasorleri(birlestir(ayrac, yerelAppData, 'Claude-Data'))))
  }

  let secilen = varsayilan
  let enYeni = -1
  for (const aday of adaylar) {
    const ayar = (await bak(aday)).find(g => g.tur === 'dosya' && g.ad === 'config.json')
    if (!ayar || ayar.degisim <= enYeni) continue
    secilen = aday
    enYeni = ayar.degisim
  }
  return secilen
}

// ---------------------------------------------------------------- JSON parçaları

function bosluguAtla(metin: string, i: number): number {
  while (i < metin.length) {
    const c = metin.charCodeAt(i)
    if (c !== 32 && c !== 9 && c !== 10 && c !== 13) break
    i++
  }
  return i
}

/**
 * metin[i]'de başlayan JSON değerinin bittiği yerin bir sonrası; değer metnin sonunda
 * kesikse -1. Dizgelerdeki kaçışları ve iç içe parantezleri gözetir.
 */
export function jsonDegerSonu(metin: string, i: number): number {
  const c = metin.charCodeAt(i)
  if (c === 34) {
    for (let j = i + 1; j < metin.length; j++) {
      const d = metin.charCodeAt(j)
      if (d === 92) {
        j++
        continue
      }
      if (d === 34) return j + 1
    }
    return -1
  }
  if (c === 123 || c === 91) {
    let derinlik = 0
    for (let j = i; j < metin.length; j++) {
      const d = metin.charCodeAt(j)
      if (d === 34) {
        j++
        while (j < metin.length) {
          const k = metin.charCodeAt(j)
          if (k === 92) {
            j += 2
            continue
          }
          if (k === 34) break
          j++
        }
        if (j >= metin.length) return -1
        continue
      }
      if (d === 123 || d === 91) derinlik++
      else if (d === 125 || d === 93) {
        derinlik--
        if (derinlik === 0) return j + 1
      }
    }
    return -1
  }
  // sayı, true, false, null
  let j = i
  while (j < metin.length) {
    const d = metin.charCodeAt(j)
    const sayiMi = (d >= 48 && d <= 57) || d === 45 || d === 43 || d === 46 || d === 69 || d === 101
    const harfMi = d >= 97 && d <= 122
    if (!sayiMi && !harfMi) break
    j++
  }
  if (j === i || j >= metin.length) return -1
  return j
}

/**
 * Bir JSON nesnesinin baştan okunabilen üst düzey alanları (ham JSON metni olarak).
 * `dur` anahtarına gelince durur ve `durdu` true olur; metin kesikse yarım kalan alandan önce durur.
 */
export function ustDuzeyAlanlar(metin: string, dur?: string): { alanlar: Map<string, string>; durdu: boolean } {
  const alanlar = new Map<string, string>()
  let i = bosluguAtla(metin, 0)
  if (metin[i] !== '{') return { alanlar, durdu: false }
  i++
  while (i < metin.length) {
    i = bosluguAtla(metin, i)
    if (metin[i] !== '"') break
    const anahtarSonu = jsonDegerSonu(metin, i)
    if (anahtarSonu < 0) break
    let anahtar: string
    try {
      anahtar = JSON.parse(metin.slice(i, anahtarSonu)) as string
    } catch {
      break
    }
    i = bosluguAtla(metin, anahtarSonu)
    if (metin[i] !== ':') break
    i = bosluguAtla(metin, i + 1)
    if (anahtar === dur) return { alanlar, durdu: true }
    const degerSonu = jsonDegerSonu(metin, i)
    if (degerSonu < 0) break
    alanlar.set(anahtar, metin.slice(i, degerSonu))
    i = bosluguAtla(metin, degerSonu)
    if (metin[i] === ',') {
      i++
      continue
    }
    break
  }
  return { alanlar, durdu: false }
}

/**
 * Metinde `"anahtar":` deseninin son geçtiği yerdeki değer (önünde ',' ya da '{' olan; dizge içindeki
 * kaçışlı geçişler sayılmaz). Bulunamazsa ya da değer kesikse undefined.
 */
export function sonDeger(metin: string, anahtar: string): unknown {
  const desen = `"${anahtar}":`
  let i = metin.lastIndexOf(desen)
  while (i > 0) {
    const once = metin[i - 1]
    if (once === ',' || once === '{') {
      const bas = bosluguAtla(metin, i + desen.length)
      const son = jsonDegerSonu(metin, bas)
      if (son < 0) return undefined
      try {
        return JSON.parse(metin.slice(bas, son))
      } catch {
        return undefined
      }
    }
    i = metin.lastIndexOf(desen, i - 1)
  }
  return undefined
}

function metinDegeri(deger: unknown): string {
  return typeof deger === 'string' ? deger : ''
}

function sayiDegeri(deger: unknown): number {
  return typeof deger === 'number' && Number.isFinite(deger) ? deger : 0
}

// ---------------------------------------------------------------- masaüstü kaydı

/** Büyük kayıtlarda yalnız kuyruktaki (büyük alandan sonraki) alanlar. */
const KUYRUK_ALANLARI = [
  'postTurnSummary',
  'postTurnSummaryFor',
  'lastAssistantUuid',
  'lastAssistantCliSessionId',
  'lastTurnCutShort',
  'errorAt',
  'turnOpenAt',
]

export function masaustuOzetiYap(id: string, al: (anahtar: string) => unknown): MasaustuOzeti | null {
  const cwd = metinDegeri(al('cwd'))
  const klasor = metinDegeri(al('originCwd')) || cwd
  if (!klasor) return null
  const cli = metinDegeri(al('cliSessionId'))
  const hamOzet = al('postTurnSummary')
  const ozet = hamOzet !== null && typeof hamOzet === 'object' ? (hamOzet as Record<string, unknown>) : null
  const ozetKimin = metinDegeri(al('postTurnSummaryFor'))
  const sonAsistan = metinDegeri(al('lastAssistantUuid'))
  return {
    id,
    cli,
    sonCli: metinDegeri(al('lastAssistantCliSessionId')) || cli,
    klasor,
    calisma: cwd || klasor,
    baslik: metinDegeri(al('title')).trim(),
    arsiv: al('isArchived') === true,
    sonEtkinlik: sayiDegeri(al('lastActivityAt')) || sayiDegeri(al('createdAt')),
    kategori: ozet ? metinDegeri(ozet.status_category) : '',
    ozetAyrinti: ozet ? metinDegeri(ozet.status_detail).trim() : '',
    gereken: ozet ? metinDegeri(ozet.needs_action).trim() : '',
    ozetGuncel: ozet !== null && ozetKimin !== '' && ozetKimin === sonAsistan,
    turAcik: typeof al('turnOpenAt') === 'number',
    hata: typeof al('errorAt') === 'number',
    kesik: al('lastTurnCutShort') === true,
  }
}

/** Baş ve kuyruk parçalarından özet; baş parçası büyük alana ulaşmadan bittiyse null (tamamı okunmalı). */
export function masaustuParcalarindanOzet(id: string, bas: string, kuyruk: string): MasaustuOzeti | null {
  const { alanlar, durdu } = ustDuzeyAlanlar(bas, 'remoteMcpServersConfig')
  if (!durdu) return null
  return masaustuOzetiYap(id, anahtar => {
    const ham = alanlar.get(anahtar)
    if (ham !== undefined) {
      try {
        return JSON.parse(ham)
      } catch {
        return undefined
      }
    }
    return KUYRUK_ALANLARI.includes(anahtar) ? sonDeger(kuyruk, anahtar) : undefined
  })
}

async function masaustuKaydiniOku(
  okuyucu: Okuyucu,
  yol: string,
  id: string,
  boyut: number,
): Promise<{ ozet: MasaustuOzeti | null; okuma: number }> {
  if (boyut > TAM_OKUMA_SINIRI) {
    const bas = await okuyucu.oku(yol, { bas: 0, uzunluk: BAS_UZUNLUGU })
    const kuyruk = await okuyucu.oku(yol, { bas: Math.max(0, boyut - KUYRUK_UZUNLUGU), uzunluk: KUYRUK_UZUNLUGU })
    const ozet = masaustuParcalarindanOzet(id, bas, kuyruk)
    if (ozet || boyut > AZAMI_OKUMA) return { ozet, okuma: 2 }
    const nesne = JSON.parse(await okuyucu.oku(yol)) as Record<string, unknown>
    return { ozet: masaustuOzetiYap(id, k => nesne[k]), okuma: 3 }
  }
  const nesne = JSON.parse(await okuyucu.oku(yol)) as Record<string, unknown>
  return { ozet: masaustuOzetiYap(id, k => nesne[k]), okuma: 1 }
}

// ---------------------------------------------------------------- canlı kayıtlar

export function canliKaydiCoz(metin: string): CanliKayit | null {
  let nesne: Record<string, unknown>
  try {
    nesne = JSON.parse(metin) as Record<string, unknown>
  } catch {
    return null
  }
  const pid = sayiDegeri(nesne.pid)
  const oturum = metinDegeri(nesne.sessionId)
  if (!pid || !oturum) return null
  return {
    pid,
    oturum,
    klasor: metinDegeri(nesne.cwd),
    giris: metinDegeri(nesne.entrypoint),
    masaustuKimligi: metinDegeri(nesne.hostSessionId),
    durum: metinDegeri(nesne.status) || 'idle',
    ad: metinDegeri(nesne.name).trim(),
    guncellendi: sayiDegeri(nesne.statusUpdatedAt) || sayiDegeri(nesne.updatedAt),
  }
}

/** Terminalde (ya da VS Code'da) çalışan oturum mu: masaüstü uygulamasının barındırdığı oturum değil. */
export function terminalKaydiMi(k: CanliKayit): boolean {
  return TERMINAL_GIRISLERI.has(k.giris) && k.masaustuKimligi === ''
}

/** `tasklist /FO CSV /NH` ya da `ps -A -o pid=` çıktısındaki süreç kimlikleri. */
export function pidleriCoz(cikti: string): Set<number> {
  const pidler = new Set<number>()
  for (const satir of cikti.split(/\r?\n/)) {
    const csv = /^"[^"]*","(\d+)"/.exec(satir)
    if (csv?.[1]) {
      pidler.add(Number(csv[1]))
      continue
    }
    const duz = /^\s*(\d+)\s*$/.exec(satir)
    if (duz?.[1]) pidler.add(Number(duz[1]))
  }
  return pidler
}

// ---------------------------------------------------------------- transkript

type TranskriptSatiri = {
  type?: unknown
  entrypoint?: unknown
  cwd?: unknown
  isMeta?: unknown
  isSidechain?: unknown
  customTitle?: unknown
  aiTitle?: unknown
  summary?: unknown
  lastPrompt?: unknown
  message?: { content?: unknown; stop_reason?: unknown }
}

/**
 * Giriş noktası (entrypoint) her mesaj satırında yazılır; satır bütün olmasa da düz metinde aranır.
 * Kaçışlı geçişler (\"entrypoint\":\"…\") desene uymaz.
 */
function girisNoktalari(metin: string): string[] {
  return [...metin.matchAll(/"entrypoint":"([A-Za-z0-9_.-]+)"/g)].map(m => m[1] ?? '').filter(Boolean)
}

function klasorleriBul(metin: string): string[] {
  const sonuc: string[] = []
  for (const m of metin.matchAll(/"cwd":("(?:[^"\\]|\\.)*")/g)) {
    try {
      const deger = JSON.parse(m[1] ?? '""') as unknown
      if (typeof deger === 'string' && deger) sonuc.push(deger)
    } catch {
      // bozuk kaçış: atla
    }
  }
  return sonuc
}

function satirlariCoz(metin: string, basKesik: boolean, sonKesik: boolean): TranskriptSatiri[] {
  const satirlar = metin.split('\n')
  if (basKesik) satirlar.shift()
  if (sonKesik) satirlar.pop()
  const sonuc: TranskriptSatiri[] = []
  for (const satir of satirlar) {
    if (!satir.trim()) continue
    try {
      const nesne = JSON.parse(satir) as unknown
      if (nesne !== null && typeof nesne === 'object') sonuc.push(nesne as TranskriptSatiri)
    } catch {
      // yarım satır: atla
    }
  }
  return sonuc
}

function basligiBul(satir: TranskriptSatiri): string {
  if (satir.type === 'custom-title') return metinDegeri(satir.customTitle).trim()
  if (satir.type === 'ai-title') return metinDegeri(satir.aiTitle).trim()
  if (satir.type === 'summary') return metinDegeri(satir.summary).trim()
  return ''
}

function istemMetni(icerik: unknown): string {
  if (typeof icerik === 'string') return icerik
  if (Array.isArray(icerik)) {
    for (const blok of icerik) {
      if (blok && typeof blok === 'object' && (blok as { type?: unknown }).type === 'text') {
        return metinDegeri((blok as { text?: unknown }).text)
      }
    }
  }
  return ''
}

/** Asistan yanıtındaki son metin bloğu. */
function sonMetin(icerik: unknown): string {
  if (typeof icerik === 'string') return icerik
  if (!Array.isArray(icerik)) return ''
  for (let i = icerik.length - 1; i >= 0; i--) {
    const blok: unknown = icerik[i]
    if (blok && typeof blok === 'object' && (blok as { type?: unknown }).type === 'text') {
      return metinDegeri((blok as { text?: unknown }).text)
    }
  }
  return ''
}

function aracSonucuMu(icerik: unknown): boolean {
  return (
    Array.isArray(icerik) &&
    icerik.some(blok => blok && typeof blok === 'object' && (blok as { type?: unknown }).type === 'tool_result')
  )
}

/** Kullanıcının yazdığı gerçek istem mi (komut kalıbı, araç sonucu, meta satırı değil). */
function gercekIstemMi(satir: TranskriptSatiri): boolean {
  if (satir.type !== 'user' || satir.isMeta === true || satir.isSidechain === true) return false
  const icerik = satir.message?.content
  if (aracSonucuMu(icerik)) return false
  const metin = istemMetni(icerik).trim()
  return metin !== '' && !metin.startsWith('<')
}

export function transkriptBasiniCoz(
  metin: string,
  tamMi: boolean,
): { giris: string; klasor: string; ilkIstem: string; baslik: string; hesap: string } {
  let giris = ''
  let klasor = ''
  let ilkIstem = ''
  let baslik = ''
  let hesap = ''
  for (const satir of satirlariCoz(metin, false, !tamMi)) {
    if (!giris) giris = metinDegeri(satir.entrypoint)
    if (!klasor) klasor = metinDegeri(satir.cwd)
    if (!hesap && satir.type === 'session-owner') hesap = metinDegeri((satir as { accountUuid?: unknown }).accountUuid)
    if (!ilkIstem && gercekIstemMi(satir)) ilkIstem = istemMetni(satir.message?.content).trim().replace(/\s+/g, ' ').slice(0, 120)
    baslik = basligiBul(satir) || baslik
  }
  return { giris, klasor, ilkIstem, baslik, hesap }
}

/**
 * Terminal oturumunun son durumu. Tamamlandı yalnız son tur olağan biçimde bittiyse ve son yanıt
 * soru ile bitmiyorsa; yarıda kalan, soru soran ya da yanıtsız kalan oturum bekliyor sayılır.
 */
export function transkriptSonunuCoz(
  metin: string,
  bastanMi: boolean,
): { durum: OturumDurumu; ayrinti: AyrintiKodu; baslik: string; sonIstem: string; klasor: string; mesajVar: boolean } {
  const satirlar = satirlariCoz(metin, !bastanMi, false)
  let baslik = ''
  let sonIstem = ''
  let klasor = ''
  for (const satir of satirlar) {
    baslik = basligiBul(satir) || baslik
    if (satir.type === 'last-prompt') sonIstem = metinDegeri(satir.lastPrompt).trim().replace(/\s+/g, ' ').slice(0, 120) || sonIstem
    klasor = metinDegeri(satir.cwd) || klasor
  }
  const sonuc = (durum: OturumDurumu, ayrinti: AyrintiKodu, mesajVar = true) => ({ durum, ayrinti, baslik, sonIstem, klasor, mesajVar })
  for (let i = satirlar.length - 1; i >= 0; i--) {
    const satir = satirlar[i]
    if (!satir || satir.isSidechain === true) continue
    if (satir.type === 'assistant') {
      const neden = metinDegeri(satir.message?.stop_reason)
      if (neden === 'end_turn' || neden === 'stop_sequence') {
        const yanit = sonMetin(satir.message?.content).trim()
        return /[?？]\s*$/.test(yanit) ? sonuc('bekliyor', 'soru-sordu') : sonuc('tamamlandi', '')
      }
      if (neden === 'max_tokens') return sonuc('bekliyor', 'sinira-takildi')
      return sonuc('bekliyor', 'tur-yarida')
    }
    if (satir.type === 'user' && satir.isMeta !== true) {
      const icerik = satir.message?.content
      if (/\[Request interrupted by user/.test(istemMetni(icerik))) return sonuc('bekliyor', 'kullanici-durdurdu')
      if (aracSonucuMu(icerik)) return sonuc('bekliyor', 'tur-yarida')
      if (gercekIstemMi(satir)) return sonuc('bekliyor', 'yanitsiz')
    }
  }
  return sonuc('bekliyor', 'mesaj-yok', false)
}

/**
 * Önce kuyruk okunur: giriş noktası orada bulunur (ilk satırlar 40 KB'ı aşan ekler olabildiğinden
 * baş kısım güvenilmez). Masaüstü transkripti burada biter; terminal oturumunun durumu aynı kuyruktan,
 * ilk istemi bir kerelik baş okumasından çıkar.
 */
async function transkriptiOku(
  okuyucu: Okuyucu,
  yol: string,
  boyut: number,
  eski: TranskriptOzeti | undefined,
): Promise<{ ozet: TranskriptOzeti; okuma: number }> {
  let okuma = 1
  const bastanMi = boyut <= TRANSKRIPT_KUYRUK
  const kuyruk = await okuyucu.oku(
    yol,
    bastanMi ? undefined : { bas: boyut - TRANSKRIPT_KUYRUK, uzunluk: TRANSKRIPT_KUYRUK },
  )
  let giris = eski?.giris && eski.giris !== '?' ? eski.giris : (girisNoktalari(kuyruk).at(-1) ?? '')
  let klasor = eski?.klasor || (klasorleriBul(kuyruk).at(-1) ?? '')
  let ilkIstem = eski?.ilkIstem ?? ''
  let baslik = eski?.baslik ?? ''
  let hesap = eski?.hesap ?? ''
  if (!giris && !bastanMi) {
    const bas = await okuyucu.oku(yol, { bas: 0, uzunluk: Math.min(boyut, TRANSKRIPT_GENIS_BAS) })
    okuma++
    giris = girisNoktalari(bas)[0] ?? ''
    klasor = klasor || (klasorleriBul(bas)[0] ?? '')
  }
  giris = giris || '?'
  const masaustuOzeti = (g: string): { ozet: TranskriptOzeti; okuma: number } => ({
    ozet: { giris: g, klasor, baslik, ilkIstem, sonIstem: '', hesap, durum: '', ayrinti: '', mesajVar: false },
    okuma,
  })
  if (!TERMINAL_GIRISLERI.has(giris)) return masaustuOzeti(giris)
  if (kuyruk.includes(MASAUSTU_ISARETI)) return masaustuOzeti(MASAUSTU_CLI)
  if (!eski || !TERMINAL_GIRISLERI.has(eski.giris)) {
    const tamMi = boyut <= TRANSKRIPT_BAS
    const bas = await okuyucu.oku(yol, tamMi ? undefined : { bas: 0, uzunluk: TRANSKRIPT_BAS })
    okuma++
    if (bas.includes(MASAUSTU_ISARETI)) return masaustuOzeti(MASAUSTU_CLI)
    const cozum = transkriptBasiniCoz(bas, tamMi)
    ilkIstem = cozum.ilkIstem
    baslik = cozum.baslik || baslik
    klasor = klasor || cozum.klasor
    hesap = cozum.hesap || hesap
  }
  let son = transkriptSonunuCoz(kuyruk, bastanMi)
  if (!son.mesajVar && !bastanMi) {
    // Son satırlar büyük eklerse mesaj satırı 64 KB'ın gerisinde kalır: daha geniş bir kuyruk okunur.
    const genisBastan = boyut <= TRANSKRIPT_GENIS_KUYRUK
    const genis = await okuyucu.oku(
      yol,
      genisBastan ? undefined : { bas: boyut - TRANSKRIPT_GENIS_KUYRUK, uzunluk: TRANSKRIPT_GENIS_KUYRUK },
    )
    okuma++
    if (genis.includes(MASAUSTU_ISARETI)) return masaustuOzeti(MASAUSTU_CLI)
    son = transkriptSonunuCoz(genis, genisBastan)
  }
  return {
    ozet: {
      giris,
      klasor: klasor || son.klasor,
      baslik: son.baslik || baslik,
      ilkIstem,
      sonIstem: son.sonIstem || eski?.sonIstem || '',
      hesap,
      durum: son.durum,
      ayrinti: son.ayrinti,
      mesajVar: son.mesajVar || ilkIstem !== '',
    },
    okuma,
  }
}

// ---------------------------------------------------------------- dosya düzenlemeleri ve çakışmalar

/** Metnin UTF-8 bayt uzunluğu (okuma konumu bayt cinsindendir). */
export function utf8Uzunlugu(metin: string): number {
  let uzunluk = 0
  for (let i = 0; i < metin.length; i++) {
    const c = metin.charCodeAt(i)
    if (c < 0x80) uzunluk += 1
    else if (c < 0x800) uzunluk += 2
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < metin.length) {
      uzunluk += 4
      i++
    } else uzunluk += 3
  }
  return uzunluk
}

/**
 * Transkript satırlarındaki dosya düzenlemeleri (Edit / Write / MultiEdit / NotebookEdit), `hedef`e eklenir.
 * Yalnız asistan satırları sayılır: `api-request-blob` satırları aynı çağrıların kopyasını taşır.
 */
export function duzenlemeleriCoz(metin: string, hedef: Record<string, { y: string; t: number }>, yedekZaman: number): void {
  for (const satir of metin.split('\n')) {
    if (!satir.includes('"tool_use"') || !satir.includes('"type":"assistant"') || !DUZENLEME_ON_SUZGECI.test(satir)) continue
    let nesne: { type?: unknown; timestamp?: unknown; message?: { content?: unknown } }
    try {
      nesne = JSON.parse(satir) as typeof nesne
    } catch {
      continue
    }
    const icerik = nesne.message?.content
    if (nesne.type !== 'assistant' || !Array.isArray(icerik)) continue
    const zaman = (typeof nesne.timestamp === 'string' ? Date.parse(nesne.timestamp) : NaN) || yedekZaman
    for (const blok of icerik) {
      if (!blok || typeof blok !== 'object') continue
      const arac = blok as { type?: unknown; name?: unknown; input?: { file_path?: unknown; notebook_path?: unknown } }
      if (arac.type !== 'tool_use' || typeof arac.name !== 'string' || !DUZENLEME_ARACLARI.has(arac.name)) continue
      const yol = metinDegeri(arac.input?.file_path) || metinDegeri(arac.input?.notebook_path)
      if (!yol) continue
      const anahtar = yolAnahtari(yol)
      const eski = hedef[anahtar]
      if (!eski || eski.t < zaman) hedef[anahtar] = { y: yol, t: zaman }
    }
  }
}

function yakinDuzenlemeler(d: Record<string, { y: string; t: number }>, simdi: number): Record<string, { y: string; t: number }> {
  const sonuc: Record<string, { y: string; t: number }> = {}
  for (const [anahtar, deger] of Object.entries(d)) {
    if (simdi - deger.t <= CAKISMA_PENCERESI_MS) sonuc[anahtar] = deger
  }
  return sonuc
}

/**
 * Transkriptin yeni eklenen kısmını okur (ilk seferde sondan en çok DUZENLEME_ILK_OKUMA). Okuma bir satır
 * başından başlamıyorsa ilk yarım satır atlanır; sondaki yarım satır bir sonraki okumaya kalır.
 */
async function duzenlemeleriGuncelle(
  okuyucu: Okuyucu,
  yol: string,
  boyut: number,
  degisim: number,
  eski: DuzenlemeKaydi | undefined,
  simdi: number,
): Promise<DuzenlemeKaydi> {
  const sinir = Math.max(0, boyut - DUZENLEME_ILK_OKUMA)
  const devam = eski && eski.s <= boyut && eski.s >= sinir ? eski.s : undefined
  const d = devam !== undefined && eski ? { ...eski.d } : {}
  const bas = devam ?? sinir
  if (bas >= boyut) return { s: boyut, d: yakinDuzenlemeler(d, simdi) }
  const metin = await okuyucu.oku(yol, { bas, uzunluk: boyut - bas })
  const hizali = bas === 0 || (devam !== undefined && metin.startsWith('{'))
  const ilkSatirSonu = metin.indexOf('\n')
  const govde = hizali ? metin : ilkSatirSonu < 0 ? '' : metin.slice(ilkSatirSonu + 1)
  const sonSatirSonu = govde.lastIndexOf('\n')
  const islenen = sonSatirSonu < 0 ? '' : govde.slice(0, sonSatirSonu + 1)
  const kalan = sonSatirSonu < 0 ? govde : govde.slice(sonSatirSonu + 1)
  duzenlemeleriCoz(islenen, d, degisim)
  return { s: Math.max(bas, boyut - utf8Uzunlugu(kalan)), d: yakinDuzenlemeler(d, simdi) }
}

/** Dosyanın bulunduğu çalışma kopyasının kökü: worktree'deyse worktree klasörü, değilse proje kökü. */
export function kopyaKoku(dosya: string, projeKoku: string): string {
  const kok = projeKoku.replace(/[\\/]+$/, '')
  if (!yolAnahtari(dosya).startsWith(`${yolAnahtari(kok)}/`)) return kok
  const goreli = dosya.replace(/\\/g, '/').slice(kok.length + 1)
  const worktree = /^\.claude\/worktrees\/([^/]+)\//i.exec(goreli)
  return worktree?.[1] ? birlestir(kok.includes('\\') ? '\\' : '/', kok, '.claude', 'worktrees', worktree[1]) : kok
}

/**
 * Aynı dosyayı (aynı çalışma kopyasında, tam yolu aynı) yakın zamanda değiştiren birden çok açık oturum.
 * Proje dışındaki dosyalar (hafıza, ayarlar) sayılmaz. Satır anahtarı → o satırın çakışmaları.
 */
export function cakismalariBul(satirlar: readonly OturumSatiri[], projeKoku: string): Map<string, Cakisma[]> {
  const dosyalar = new Map<string, { yol: string; anahtarlar: Set<string> }>()
  for (const s of satirlar) {
    if (!s.canli) continue
    for (const yol of s.duzenlenen) {
      if (!projeIcinde(yol, projeKoku)) continue
      const anahtar = yolAnahtari(yol)
      const kayit = dosyalar.get(anahtar) ?? { yol, anahtarlar: new Set<string>() }
      kayit.anahtarlar.add(s.anahtar)
      dosyalar.set(anahtar, kayit)
    }
  }
  const sonuc = new Map<string, Cakisma[]>()
  for (const { yol, anahtarlar } of dosyalar.values()) {
    if (anahtarlar.size < 2) continue
    for (const anahtar of anahtarlar) {
      const liste = sonuc.get(anahtar) ?? []
      liste.push({ dosya: yol, oturumlar: [...anahtarlar].filter(a => a !== anahtar) })
      sonuc.set(anahtar, liste)
    }
  }
  return sonuc
}

/** `git status --porcelain=v1 -z` çıktısındaki değişmiş dosyaların anahtarları (köke göre tam yol). */
export function kirliDosyalariCoz(cikti: string, kok: string): Set<string> {
  const sonuc = new Set<string>()
  const parcalar = cikti.split('\0')
  for (let i = 0; i < parcalar.length; i++) {
    const parca = parcalar[i] ?? ''
    if (parca.length < 4) continue
    const durum = parca.slice(0, 2)
    sonuc.add(yolAnahtari(`${kok.replace(/[\\/]+$/, '')}/${parca.slice(3)}`))
    // Yeniden adlandırma ve kopyada ardından eski ad gelir: o da değişmiş sayılır.
    if (durum.includes('R') || durum.includes('C')) {
      const eski = parcalar[i + 1]
      if (eski) sonuc.add(yolAnahtari(`${kok.replace(/[\\/]+$/, '')}/${eski}`))
      i++
    }
  }
  return sonuc
}

/** Karşılaştırma anahtarı (ayraçlar '/', küçük harf): `kirliDosyalariCoz` sonucuyla eşleştirmek için. */
export function dosyaAnahtari(yol: string): string {
  return yolAnahtari(yol)
}

// ---------------------------------------------------------------- durum kararları

/** Durum ve nedeni: `ayrinti` uygulamanın yazdığı açıklama (veri), `kod` eklentinin koyduğu neden. */
type DurumKarari = { durum: OturumDurumu; ayrinti: string; kod: AyrintiKodu }

function karar(durum: OturumDurumu, kod: AyrintiKodu, ayrinti = ''): DurumKarari {
  return { durum, ayrinti, kod: ayrinti ? '' : kod }
}

function masaustuDurumu(k: MasaustuOzeti, canli: CanliKayit | undefined, bekleyenGirdi: boolean): DurumKarari {
  if (canli?.durum === 'busy') return karar('calisiyor', 'calisiyor')
  if (canli?.durum === 'waiting') return karar('bekliyor', 'onay-bekliyor')
  if (bekleyenGirdi) return karar('bekliyor', 'gonderilmemis-mesaj')
  if (!canli && k.turAcik) return karar('bekliyor', 'tur-yarida')
  if (k.ozetGuncel && k.kategori === 'completed') return karar('tamamlandi', '', k.ozetAyrinti)
  if (k.ozetGuncel && k.kategori === 'review_ready') return karar('bekliyor', 'inceleme-bekliyor', k.gereken || k.ozetAyrinti)
  if (k.ozetGuncel && k.kategori === 'blocked') return karar('bekliyor', 'sizi-bekliyor', k.gereken || k.ozetAyrinti)
  if (k.hata) return karar('bekliyor', 'hata')
  if (k.kesik) return karar('bekliyor', 'kesildi')
  if (k.ozetGuncel) return karar('bekliyor', '', k.gereken || k.ozetAyrinti)
  return karar('bekliyor', k.kategori ? 'ozet-yok' : 'durum-yok')
}

function terminalDurumu(t: TranskriptOzeti, canli: CanliKayit | undefined): DurumKarari {
  if (canli?.durum === 'busy') return karar('calisiyor', 'calisiyor')
  if (canli?.durum === 'waiting') return karar('bekliyor', 'onay-bekliyor')
  return karar(t.durum || 'bekliyor', t.ayrinti)
}

function hataMetni(hata: unknown): string {
  const metin = hata instanceof Error ? hata.message : String(hata)
  return metin.length > 160 ? `${metin.slice(0, 157)}…` : metin
}

// ---------------------------------------------------------------- tarama

type Is = { oncelik: number; degisim: number; calistir: () => Promise<number> }

/**
 * Bir tarama adımı: klasörleri listeler, değişmiş dosyalardan en çok `okumaButcesi` kadarını okur
 * (önce çalışan oturumlar, sonra en yeniler), önbelleği günceller ve seçili projenin listesini kurar.
 * `kalanIs` > 0 ise ilk tarama sürüyor demektir: adım yeniden çağrılır.
 */
export async function tara(
  okuyucu: Okuyucu,
  ortam: TaramaOrtami,
  onbellek: Onbellek,
  okumaButcesi: number,
): Promise<TaramaSonucu> {
  const { ayrac } = ortam
  const hatalar: TaramaHatasi[] = []
  const isler: Is[] = []
  let degisti = false

  // 1) Çalışan oturumların kayıt dosyaları
  const canlilar: CanliKayit[] = []
  let bilinmeyenPid = false
  const oturumKlasoru = canliKayitKlasoru(ortam)
  try {
    for (const g of await okuyucu.listele(oturumKlasoru)) {
      if (g.tur !== 'dosya' || !g.ad.endsWith('.json')) continue
      try {
        const kayit = canliKaydiCoz(await okuyucu.oku(birlestir(ayrac, oturumKlasoru, g.ad)))
        if (!kayit) continue
        if (ortam.canliPidler === null || ortam.canliPidler.has(kayit.pid)) canlilar.push(kayit)
        else bilinmeyenPid = true
      } catch {
        // dosya o an yazılıyor ya da silindi: bu adımda atla
      }
    }
  } catch (hata) {
    hatalar.push({ kod: 'canli-okunamadi', konum: oturumKlasoru, neden: hataMetni(hata) })
  }
  const canliMasaustu = new Map<string, CanliKayit>()
  const canliOturum = new Map<string, CanliKayit>()
  for (const k of canlilar) {
    if (k.masaustuKimligi) canliMasaustu.set(k.masaustuKimligi, k)
    canliOturum.set(k.oturum, k)
  }

  // 2) Masaüstü kayıtları: her hesap ve kuruluş klasörü
  const masaustuAnahtarlari: { anahtar: string; hesap: string }[] = []
  const bekleyenGirdi = new Set<string>()
  if (ortam.masaustuKlasoru) {
    let hesaplar: DosyaGirdisi[] = []
    try {
      hesaplar = await okuyucu.listele(ortam.masaustuKlasoru)
    } catch (hata) {
      hatalar.push({ kod: 'masaustu-okunamadi', konum: ortam.masaustuKlasoru, neden: hataMetni(hata) })
    }
    for (const hesap of hesaplar) {
      if (hesap.tur !== 'klasor') continue
      const hesapYolu = birlestir(ayrac, ortam.masaustuKlasoru, hesap.ad)
      let orglar: DosyaGirdisi[] = []
      try {
        orglar = await okuyucu.listele(hesapYolu)
      } catch (hata) {
        hatalar.push({ kod: 'hesap-okunamadi', konum: hesap.ad, neden: hataMetni(hata) })
        continue
      }
      for (const org of orglar) {
        if (org.tur !== 'klasor') continue
        const orgYolu = birlestir(ayrac, hesapYolu, org.ad)
        let dosyalar: DosyaGirdisi[]
        try {
          dosyalar = await okuyucu.listele(orgYolu)
        } catch (hata) {
          hatalar.push({ kod: 'kurulus-okunamadi', konum: `${hesap.ad}/${org.ad}`, neden: hataMetni(hata) })
          continue
        }
        const onek = `${hesap.ad}/${org.ad}/`

        // Arşivlenmiş oturumların dizini: bunların kayıtları hiç okunmaz.
        let arsiv = new Set<string>()
        const dizin = dosyalar.find(d => d.tur === 'dosya' && d.ad === 'archived-sessions.idx')
        const eskiDizin = onbellek.arsiv[onek]
        if (!dizin) {
          if (eskiDizin) {
            delete onbellek.arsiv[onek]
            degisti = true
          }
        } else if (eskiDizin && eskiDizin.m === dizin.degisim && eskiDizin.s === dizin.boyut) {
          arsiv = new Set(eskiDizin.idler)
        } else {
          try {
            const nesne = JSON.parse(await okuyucu.oku(birlestir(ayrac, orgYolu, dizin.ad))) as { archived?: unknown }
            const idler = Array.isArray(nesne.archived) ? nesne.archived.filter((x): x is string => typeof x === 'string') : []
            onbellek.arsiv[onek] = { m: dizin.degisim, s: dizin.boyut, idler }
            degisti = true
            arsiv = new Set(idler)
          } catch {
            arsiv = new Set(eskiDizin?.idler ?? [])
          }
        }

        // Kapanırken gönderilemeyen mesajı olan oturumlar.
        if (dosyalar.some(d => d.tur === 'klasor' && d.ad === 'waiting-input')) {
          try {
            for (const d of await okuyucu.listele(birlestir(ayrac, orgYolu, 'waiting-input'))) {
              if (d.tur === 'dosya' && /^local_[^.]+\.json$/.test(d.ad)) bekleyenGirdi.add(d.ad.slice(0, -5))
            }
          } catch {
            // bekleyen mesaj bilgisi yoksa durum yine özetten okunur
          }
        }

        const gorulen = new Set<string>()
        const gorulenArsiv = new Set<string>()
        for (const d of dosyalar) {
          if (d.tur !== 'dosya' || !/^local_[^.]+\.json$/.test(d.ad)) continue
          const id = d.ad.slice(0, -5)
          if (arsiv.has(id)) {
            // Arşivlenmiş: listelenmez; yalnız terminal kimliği (transkriptini ayıklamak için) okunur.
            const anahtar = onek + d.ad
            gorulenArsiv.add(anahtar)
            const eski = onbellek.arsivCli[anahtar]
            if (eski && eski.m === d.degisim && eski.s === d.boyut) continue
            const yol = birlestir(ayrac, orgYolu, d.ad)
            isler.push({
              oncelik: 2,
              degisim: d.degisim,
              calistir: async () => {
                let cli = eski?.cli ?? ''
                let son = eski?.son ?? 0
                try {
                  const bas = await okuyucu.oku(yol, { bas: 0, uzunluk: ARSIV_BAS_UZUNLUGU })
                  const { alanlar } = ustDuzeyAlanlar(bas)
                  const hamCli = alanlar.get('cliSessionId')
                  const degerCli: unknown = hamCli === undefined ? undefined : JSON.parse(hamCli)
                  cli = typeof degerCli === 'string' ? degerCli : cli
                  const hamSon = alanlar.get('lastActivityAt')
                  const degerSon: unknown = hamSon === undefined ? undefined : JSON.parse(hamSon)
                  son = typeof degerSon === 'number' ? degerSon : son
                } catch {
                  // okunamadı: eski değer kalır
                }
                onbellek.arsivCli[anahtar] = { m: d.degisim, s: d.boyut, cli, son }
                degisti = true
                return 1
              },
            })
            continue
          }
          const anahtar = onek + d.ad
          gorulen.add(anahtar)
          masaustuAnahtarlari.push({ anahtar, hesap: hesap.ad })
          const eski = onbellek.masaustu[anahtar]
          if (eski && eski.m === d.degisim && eski.s === d.boyut) continue
          const yol = birlestir(ayrac, orgYolu, d.ad)
          isler.push({
            oncelik: canliMasaustu.has(id) ? 0 : 1,
            degisim: d.degisim,
            calistir: async () => {
              try {
                const { ozet, okuma } = await masaustuKaydiniOku(okuyucu, yol, id, d.boyut)
                onbellek.masaustu[anahtar] = { m: d.degisim, s: d.boyut, o: ozet }
                degisti = true
                return okuma
              } catch {
                // Uygulama dosyayı o an yeniden yazıyor olabilir: eski özet kalır, dosya değişince yeniden okunur.
                onbellek.masaustu[anahtar] = { m: d.degisim, s: d.boyut, o: eski?.o ?? null }
                degisti = true
                return 1
              }
            },
          })
        }
        for (const anahtar of Object.keys(onbellek.masaustu)) {
          if (anahtar.startsWith(onek) && !gorulen.has(anahtar)) {
            delete onbellek.masaustu[anahtar]
            degisti = true
          }
        }
        for (const anahtar of Object.keys(onbellek.arsivCli)) {
          if (anahtar.startsWith(onek) && !gorulenArsiv.has(anahtar)) {
            delete onbellek.arsivCli[anahtar]
            degisti = true
          }
        }
      }
    }
  }

  // 3) Terminal transkriptleri: yalnız bu projenin ve worktree'lerinin klasörleri
  const transkriptAnahtarlari: string[] = []
  /** Oturum kimliği → transkript dosyası (masaüstü oturumlarınınki dahil): açık oturumların düzenlemeleri için. */
  const transkriptDosyalari = new Map<string, { anahtar: string; yol: string; boyut: number; degisim: number }>()
  const projelerKlasoru = birlestir(ayrac, ortam.claudeKlasoru, 'projects')
  const projeAdi = projeKlasorAdi(ortam.projeKoku).toLowerCase()
  let projeKlasorleri: DosyaGirdisi[] = []
  try {
    projeKlasorleri = await okuyucu.listele(projelerKlasoru)
  } catch (hata) {
    hatalar.push({ kod: 'terminal-okunamadi', konum: projelerKlasoru, neden: hataMetni(hata) })
  }
  for (const pk of projeKlasorleri) {
    if (pk.tur !== 'klasor') continue
    const ad = pk.ad.toLowerCase()
    if (ad !== projeAdi && !ad.startsWith(`${projeAdi}--claude-worktrees-`)) continue
    const pkYolu = birlestir(ayrac, projelerKlasoru, pk.ad)
    let dosyalar: DosyaGirdisi[]
    try {
      dosyalar = await okuyucu.listele(pkYolu)
    } catch (hata) {
      hatalar.push({ kod: 'transkript-okunamadi', konum: pk.ad, neden: hataMetni(hata) })
      continue
    }
    const onek = `${pk.ad}/`
    const gorulen = new Set<string>()
    for (const d of dosyalar) {
      if (d.tur !== 'dosya' || !d.ad.endsWith('.jsonl')) continue
      const anahtar = onek + d.ad
      gorulen.add(anahtar)
      transkriptAnahtarlari.push(anahtar)
      transkriptDosyalari.set(d.ad.slice(0, -'.jsonl'.length), {
        anahtar,
        yol: birlestir(ayrac, pkYolu, d.ad),
        boyut: d.boyut,
        degisim: d.degisim,
      })
      const eski = onbellek.transkript[anahtar]
      if (eski && eski.m === d.degisim && eski.s === d.boyut) continue
      if (eski && eski.o.giris && !TERMINAL_GIRISLERI.has(eski.o.giris)) {
        // Giriş noktası değişmez: masaüstü transkripti yeniden okunmaz.
        onbellek.transkript[anahtar] = { m: d.degisim, s: d.boyut, o: eski.o }
        degisti = true
        continue
      }
      const yol = birlestir(ayrac, pkYolu, d.ad)
      isler.push({
        oncelik: 3,
        degisim: d.degisim,
        calistir: async () => {
          try {
            const { ozet, okuma } = await transkriptiOku(okuyucu, yol, d.boyut, eski?.o)
            onbellek.transkript[anahtar] = { m: d.degisim, s: d.boyut, o: ozet }
            degisti = true
            return okuma
          } catch {
            return 1
          }
        },
      })
    }
    for (const anahtar of Object.keys(onbellek.transkript)) {
      if (anahtar.startsWith(onek) && !gorulen.has(anahtar)) {
        delete onbellek.transkript[anahtar]
        degisti = true
      }
    }
  }

  // 4) Değişmiş dosyaları bütçe kadar oku
  isler.sort((a, b) => a.oncelik - b.oncelik || b.degisim - a.degisim)
  let harcanan = 0
  let yapilan = 0
  for (const is of isler) {
    if (harcanan >= okumaButcesi) break
    harcanan += await is.calistir()
    yapilan++
  }

  // 4b) Açık oturumların transkriptlerindeki yeni dosya düzenlemeleri (artımlı)
  let bekleyenDuzenleme = 0
  let okunanDuzenleme = 0
  const acikTranskriptler = new Set<string>()
  for (const k of canlilar) {
    const dosya = transkriptDosyalari.get(k.oturum)
    if (!dosya) continue
    acikTranskriptler.add(dosya.anahtar)
    const eski = onbellek.duzenleme[dosya.anahtar]
    if (eski && eski.s === dosya.boyut) continue
    if (okunanDuzenleme >= DUZENLEME_BUTCESI) {
      bekleyenDuzenleme++
      continue
    }
    okunanDuzenleme++
    try {
      onbellek.duzenleme[dosya.anahtar] = await duzenlemeleriGuncelle(okuyucu, dosya.yol, dosya.boyut, dosya.degisim, eski, ortam.simdi)
      degisti = true
    } catch {
      // okunamadı: bir sonraki adımda yeniden denenir
    }
  }
  for (const anahtar of Object.keys(onbellek.duzenleme)) {
    if (!acikTranskriptler.has(anahtar)) {
      delete onbellek.duzenleme[anahtar]
      degisti = true
    }
  }
  /** Oturum kimliği → yakın zamanda değiştirdiği dosyalar. */
  const duzenlenenler = (oturum: string): string[] => {
    const dosya = transkriptDosyalari.get(oturum)
    const kayit = dosya ? onbellek.duzenleme[dosya.anahtar] : undefined
    if (!kayit) return []
    return Object.values(kayit.d)
      .filter(x => ortam.simdi - x.t <= CAKISMA_PENCERESI_MS)
      .map(x => x.y)
  }

  // 5) Seçili projenin listesi
  const kok = ortam.projeKoku
  const buCanli = canliOturum.get(ortam.buOturumKimligi)
  const buMasaustu = buCanli?.masaustuKimligi ?? ''
  const buHesap = buHesabiBul(masaustuAnahtarlari, onbellek, canlilar, buMasaustu, ortam.buOturumKimligi)

  const satirlar: OturumSatiri[] = []
  const masaustuClileri = new Set<string>()
  for (const { anahtar, hesap } of masaustuAnahtarlari) {
    const k = onbellek.masaustu[anahtar]?.o
    if (!k) continue
    if (k.cli) masaustuClileri.add(k.cli)
    if (k.sonCli) masaustuClileri.add(k.sonCli)
    if (k.arsiv || !projeIcinde(k.klasor, kok)) continue
    const canli = canliMasaustu.get(k.id)
    const { durum, ayrinti, kod } = masaustuDurumu(k, canli, bekleyenGirdi.has(k.id))
    satirlar.push({
      anahtar: `m:${k.id}`,
      kaynak: 'masaustu',
      baslik: k.baslik || canli?.ad || '',
      durum,
      ayrinti,
      ayrintiKodu: kod,
      hesapKimligi: hesap,
      buHesap: buHesap !== '' && hesap === buHesap,
      masaustuKimligi: k.id,
      cliKimligi: k.sonCli || k.cli,
      calismaKlasoru: k.calisma,
      sonEtkinlik: Math.max(k.sonEtkinlik, canli?.guncellendi ?? 0),
      calismaYeri: calismaYeriAdi(k.calisma, kok),
      buOturum: (buMasaustu !== '' && k.id === buMasaustu) || k.cli === ortam.buOturumKimligi,
      ortakHesaplar: [],
      esAnahtarlar: [],
      canli: canli !== undefined,
      durumZamani: canli?.durum === 'waiting' ? canli.guncellendi : 0,
      duzenlenen: canli ? duzenlenenler(canli.oturum) : [],
      cakismalar: [],
    })
  }
  const birlesik = konusmayaGoreBirlestir(satirlar, onbellek.arsivCli)
  satirlar.length = 0
  satirlar.push(...birlesik)
  for (const k of canlilar) {
    if (k.masaustuKimligi) masaustuClileri.add(k.oturum)
  }
  for (const { cli } of Object.values(onbellek.arsivCli)) {
    if (cli) masaustuClileri.add(cli)
  }

  const gorulenTerminal = new Set<string>()
  for (const anahtar of transkriptAnahtarlari) {
    const girdi = onbellek.transkript[anahtar]
    if (!girdi || !TERMINAL_GIRISLERI.has(girdi.o.giris)) continue
    const t = girdi.o
    const id = anahtar.slice(anahtar.lastIndexOf('/') + 1, -'.jsonl'.length)
    if (masaustuClileri.has(id)) continue
    if (t.klasor && !projeIcinde(t.klasor, kok)) continue
    const canli = canliOturum.get(id)
    if (!canli && !t.mesajVar) continue
    gorulenTerminal.add(id)
    const { durum, ayrinti, kod } = terminalDurumu(t, canli)
    satirlar.push({
      anahtar: `t:${id}`,
      kaynak: t.giris === 'claude-vscode' ? 'vscode' : 'terminal',
      baslik: canli?.ad || t.baslik || t.sonIstem || t.ilkIstem || '',
      durum,
      ayrinti,
      ayrintiKodu: kod,
      hesapKimligi: t.hesap,
      buHesap: t.hesap !== '' && t.hesap === buHesap,
      masaustuKimligi: '',
      cliKimligi: id,
      calismaKlasoru: t.klasor || kok,
      sonEtkinlik: Math.max(girdi.m, canli?.guncellendi ?? 0),
      calismaYeri: calismaYeriAdi(t.klasor || kok, kok),
      buOturum: id === ortam.buOturumKimligi,
      ortakHesaplar: [],
      esAnahtarlar: [],
      canli: canli !== undefined,
      durumZamani: canli?.durum === 'waiting' ? canli.guncellendi : 0,
      duzenlenen: canli ? duzenlenenler(id) : [],
      cakismalar: [],
    })
  }
  // Transkripti henüz okunmamış çalışan terminal oturumları
  for (const k of canlilar) {
    if (k.masaustuKimligi || gorulenTerminal.has(k.oturum) || masaustuClileri.has(k.oturum)) continue
    if (!TERMINAL_GIRISLERI.has(k.giris) || !projeIcinde(k.klasor, kok)) continue
    const kaynak: OturumKaynagi = k.giris === 'claude-vscode' ? 'vscode' : 'terminal'
    satirlar.push({
      anahtar: `t:${k.oturum}`,
      kaynak,
      baslik: k.ad,
      durum: k.durum === 'busy' ? 'calisiyor' : 'bekliyor',
      ayrinti: '',
      ayrintiKodu: k.durum === 'busy' ? 'calisiyor' : k.durum === 'waiting' ? 'onay-bekliyor' : 'acik-bekliyor',
      hesapKimligi: '',
      buHesap: false,
      masaustuKimligi: '',
      cliKimligi: k.oturum,
      calismaKlasoru: k.klasor,
      sonEtkinlik: k.guncellendi,
      calismaYeri: calismaYeriAdi(k.klasor, kok),
      buOturum: k.oturum === ortam.buOturumKimligi,
      ortakHesaplar: [],
      esAnahtarlar: [],
      canli: true,
      durumZamani: k.durum === 'waiting' ? k.guncellendi : 0,
      duzenlenen: duzenlenenler(k.oturum),
      cakismalar: [],
    })
  }

  satirlar.sort(
    (a, b) =>
      (a.durum === 'calisiyor' ? 0 : 1) - (b.durum === 'calisiyor' ? 0 : 1) || b.sonEtkinlik - a.sonEtkinlik,
  )

  return {
    oturumlar: satirlar,
    kalanIs: isler.length - yapilan,
    duzenlemeKaldi: bekleyenDuzenleme > 0,
    hatalar,
    onbellekDegisti: degisti,
    bilinmeyenPid,
  }
}

/**
 * "Bu hesap": masaüstü uygulamasının şu an giriş yaptığı hesap. `claude://` bağlantısı yalnız bu hesabın
 * kaydını açar; başka hesabınki "Bu oturum bulunamadı" verir. Sırayla:
 * 1. Bu oturumun masaüstü kaydı: kimliği çalışan sürecin masaüstü kimliğiyle birebir aynı olan. (Aynı
 *    konuşmanın başka hesaptaki kopyası da aynı `cliSessionId`'yi taşır: ona bakılırsa yanlış hesap çıkar.)
 * 2. Yoksa en son güncellenen çalışan masaüstü oturumunun kaydı (uygulama aynı anda tek hesapla açık).
 * 3. Yoksa bu oturumun konuşmasını taşıyan kayıt (eski kural; uygulama açık değilse).
 */
function buHesabiBul(
  masaustuAnahtarlari: readonly { anahtar: string; hesap: string }[],
  onbellek: Onbellek,
  canlilar: readonly CanliKayit[],
  buMasaustu: string,
  buOturumKimligi: string,
): string {
  const hesaplar = new Map<string, string>()
  for (const { anahtar, hesap } of masaustuAnahtarlari) {
    const k = onbellek.masaustu[anahtar]?.o
    if (k && !hesaplar.has(k.id)) hesaplar.set(k.id, hesap)
  }
  const kendi = buMasaustu !== '' ? hesaplar.get(buMasaustu) : undefined
  if (kendi) return kendi
  const enYeni = canlilar
    .filter(k => k.masaustuKimligi !== '' && hesaplar.has(k.masaustuKimligi))
    .sort((a, b) => b.guncellendi - a.guncellendi)[0]
  if (enYeni) return hesaplar.get(enYeni.masaustuKimligi) ?? ''
  for (const { anahtar, hesap } of masaustuAnahtarlari) {
    if (onbellek.masaustu[anahtar]?.o?.cli === buOturumKimligi) return hesap
  }
  return ''
}

/**
 * Aynı konuşma dosyasını (transkripti) gösteren masaüstü kayıtlarını tek satırda birleştirir. Kayıt başka
 * hesaba kopyalanmış ya da oradan alınmış (`--desktop`) olabilir; konuşma ortaktır, hangi kopyada devam
 * edilirse edilsin aynı dosyaya yazılır ve öbürü açılınca görünür.
 * - Bu hesabın kopyası varsa satır ona açılır (uygulamada doğrudan); yoksa en yeni kayda.
 * - Başlık, durum ve zaman en yeni kayıttan gelir; biri çalışıyorsa satır çalışıyor görünür.
 * - Konuşmanın daha yeni bir arşivli kaydı varsa satır gösterilmez: son yapılan iş arşivlemek.
 */
export function konusmayaGoreBirlestir(
  satirlar: readonly OturumSatiri[],
  arsivCli: Onbellek['arsivCli'],
): OturumSatiri[] {
  const arsivSon = new Map<string, number>()
  for (const { cli, son } of Object.values(arsivCli)) {
    if (cli) arsivSon.set(cli, Math.max(arsivSon.get(cli) ?? 0, son ?? 0))
  }
  const sonuc: OturumSatiri[] = []
  const gruplar = new Map<string, OturumSatiri[]>()
  for (const s of satirlar) {
    if (!s.cliKimligi) {
      sonuc.push(s)
      continue
    }
    const grup = gruplar.get(s.cliKimligi)
    if (grup) grup.push(s)
    else gruplar.set(s.cliKimligi, [s])
  }
  for (const [cli, grup] of gruplar) {
    const enYeni = grup.reduce((a, b) => (b.sonEtkinlik > a.sonEtkinlik ? b : a))
    if ((arsivSon.get(cli) ?? 0) > enYeni.sonEtkinlik) continue
    const hedef = grup.find(s => s.buHesap) ?? enYeni
    const durumKaynagi = grup.find(s => s.durum === 'calisiyor') ?? enYeni
    sonuc.push({
      ...hedef,
      baslik: enYeni.baslik || grup.find(s => s.baslik !== '')?.baslik || '',
      durum: durumKaynagi.durum,
      ayrinti: durumKaynagi.ayrinti,
      ayrintiKodu: durumKaynagi.ayrintiKodu,
      durumZamani: durumKaynagi.durumZamani,
      canli: grup.some(s => s.canli),
      duzenlenen: [...new Set(grup.flatMap(s => s.duzenlenen))],
      sonEtkinlik: Math.max(...grup.map(s => s.sonEtkinlik)),
      buOturum: grup.some(s => s.buOturum),
      ortakHesaplar: [...new Set(grup.map(s => s.hesapKimligi).filter(h => h !== '' && h !== hedef.hesapKimligi))],
      esAnahtarlar: [...new Set(grup.map(s => s.anahtar).filter(a => a !== hedef.anahtar))],
    })
  }
  return sonuc
}

/** Çalışan oturumların kayıt klasörü (~/.claude/sessions): her adımda taze listelenmeli. */
export function canliKayitKlasoru(ortam: Pick<TaramaOrtami, 'ayrac' | 'claudeKlasoru'>): string {
  return birlestir(ortam.ayrac, ortam.claudeKlasoru, 'sessions')
}

// ---------------------------------------------------------------- hesap kimlikleri

/**
 * Hesapların e-posta ve adı: Claude Code yapılandırması (`.claude.json`) ve yedekleri giriş yapılmış
 * hesabın `oauthAccount` alanını tutar. Dosyalar sırayla okunur; aynı hesap için ilk bulunan kalır
 * (önce güncel dosya, sonra en yeni yedekler). Yalnız kimlik alanları alınır, gerisi atılır.
 */
export async function hesapBilgileriniOku(
  okuyucu: Okuyucu,
  ayrac: string,
  dosyalar: readonly string[],
  yedekKlasoru: string,
): Promise<Record<string, HesapBilgisi>> {
  const yollar = [...dosyalar]
  try {
    const yedekler = (await okuyucu.listele(yedekKlasoru))
      .filter(g => g.tur === 'dosya' && g.ad.startsWith('.claude.json.backup'))
      .sort((a, b) => b.degisim - a.degisim)
      .slice(0, 8)
    for (const g of yedekler) yollar.push(birlestir(ayrac, yedekKlasoru, g.ad))
  } catch {
    // yedek klasörü yok: yalnız ana dosyalar
  }
  const sonuc: Record<string, HesapBilgisi> = {}
  for (const yol of yollar) {
    let nesne: { oauthAccount?: Record<string, unknown> }
    try {
      nesne = JSON.parse(await okuyucu.oku(yol)) as { oauthAccount?: Record<string, unknown> }
    } catch {
      continue
    }
    const hesap = nesne.oauthAccount
    const kimlik = metinDegeri(hesap?.accountUuid)
    if (!hesap || !kimlik || sonuc[kimlik]) continue
    const eposta = metinDegeri(hesap.emailAddress).trim()
    const ad = (metinDegeri(hesap.displayName) || metinDegeri(hesap.fullName)).trim()
    if (eposta || ad) sonuc[kimlik] = { eposta, ad }
  }
  return sonuc
}

// ---------------------------------------------------------------- arama

/** Türkçe harf ve büyük-küçük harf duyarsız karşılaştırma için: İ/I/ı → i, ş → s, ğ → g, ç → c, ö → o, ü → u. */
export function aramaBicimi(metin: string): string {
  let sonuc = metin.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
  sonuc = sonuc.replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
  try {
    sonuc = sonuc.normalize('NFD').replace(/[̀-ͯ]/g, '')
  } catch {
    // normalize yoksa harfler olduğu gibi kalır
  }
  return sonuc
}

/**
 * Esnek arama: sorgu boşluklarla sözcüklere ayrılır, her sözcük (parçası da olur) metnin herhangi
 * bir yerinde geçmelidir; sıra önemsizdir. Boş sorgu her şeye uyar.
 */
export function aramayaUyar(sorgu: string, metin: string): boolean {
  const sozcukler = aramaBicimi(sorgu).split(/\s+/).filter(Boolean)
  if (sozcukler.length === 0) return true
  const hedef = aramaBicimi(metin)
  return sozcukler.every(s => hedef.includes(s))
}

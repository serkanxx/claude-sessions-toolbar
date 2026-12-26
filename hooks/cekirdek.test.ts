// Tarama çekirdeğinin testleri: bellekte sahte bir diskle (masaüstü kayıtları, çalışan oturum dosyaları,
// terminal transkriptleri) seçili projenin listesi, durumları ve süzgeçleri.

import { expect, test } from 'claude-code/testing'

import {
  aramayaUyar,
  bosOnbellek,
  cakismalariBul,
  dosyaAnahtari,
  duzenlemeleriCoz,
  hesapBilgileriniOku,
  kirliDosyalariCoz,
  konusmayaGoreBirlestir,
  kopyaKoku,
  masaustuOzetiYap,
  masaustuParcalarindanOzet,
  masaustuVeriKlasorunuBul,
  ONBELLEK_SURUMU,
  onbellegiCoz,
  sonDeger,
  tara,
  ustDuzeyAlanlar,
  utf8Uzunlugu,
} from './cekirdek'
import type { DosyaGirdisi, Okuyucu, TaramaOrtami } from './cekirdek'

type Dosya = { metin: string; degisim: number }

function sahteDisk(dosyalar: Record<string, Dosya>, reddedilen: string[] = []): Okuyucu & { okumalar: () => number } {
  let okuma = 0
  return {
    okumalar: () => okuma,
    listele: async yol => {
      if (reddedilen.includes(yol)) throw new Error('EACCES: erişim reddedildi')
      const onek = `${yol.replace(/\/+$/, '')}/`
      const girdiler = new Map<string, DosyaGirdisi>()
      for (const [ad, d] of Object.entries(dosyalar)) {
        if (!ad.startsWith(onek)) continue
        const kalan = ad.slice(onek.length)
        const parca = kalan.split('/')[0] ?? ''
        girdiler.set(
          parca,
          kalan.includes('/')
            ? { ad: parca, tur: 'klasor', boyut: 0, degisim: 0 }
            : { ad: parca, tur: 'dosya', boyut: d.metin.length, degisim: d.degisim },
        )
      }
      return [...girdiler.values()]
    },
    oku: async (yol, aralik) => {
      okuma++
      const d = dosyalar[yol]
      if (!d) throw new Error(`ENOENT: ${yol}`)
      return aralik ? d.metin.slice(aralik.bas, aralik.bas + aralik.uzunluk) : d.metin
    },
  }
}

// Gerçek kayıtlardaki gibi: baş alanlar, ortada çok büyük bir alan, kuyrukta tur özeti.
// Büyük alanın içindeki dizgede kaçışlı bir tuzak var ("postTurnSummary" metni).
const BUYUK_ALAN = [
  {
    uuid: 'u1',
    name: 'sunucu',
    url: 'https://ornek.test',
    tools: Array.from({ length: 1400 }, (_, i) => ({
      name: `arac_${i}`,
      description: `Açıklama: {"postTurnSummary":{"status_category":"completed"},"lastAssistantUuid":"tuzak"} ${'x'.repeat(40)}`,
    })),
  },
]

function kayit(bas: Record<string, unknown>, kuyruk: Record<string, unknown> = {}, buyuk = true): string {
  return JSON.stringify({ recordKind: 'ccd', ...bas, ...(buyuk ? { remoteMcpServersConfig: BUYUK_ALAN } : {}), isStarred: false, ...kuyruk })
}

function ozet(kategori: string, uuid: string, ayrinti = '', gereken = ''): Record<string, unknown> {
  return {
    postTurnSummary: { status_category: kategori, status_detail: ayrinti, needs_action: gereken, summarizes_uuid: uuid },
    postTurnSummaryFor: uuid,
    lastAssistantUuid: uuid,
  }
}

function transkript(satirlar: unknown[]): string {
  return `${satirlar.map(s => JSON.stringify(s)).join('\n')}\n`
}

const HESAP_BU = 'aaaa1111-0000-0000-0000-000000000000'
const HESAP_DIGER = 'bbbb2222-0000-0000-0000-000000000000'
const D = '/ad/Claude/claude-code-sessions'
const C = '/ev/.claude'
const P = `${C}/projects`

function disk(): Record<string, Dosya> {
  const m = (id: string, bas: Record<string, unknown>, kuyruk: Record<string, unknown> = {}, buyuk = true) =>
    kayit({ sessionId: id, cliSessionId: `cli-${id}`, cwd: '/p/proje', originCwd: '/p/proje', isArchived: false, ...bas }, kuyruk, buyuk)
  return {
    // Çalışan oturum kayıtları (pid 300 yaşamıyor)
    [`${C}/sessions/100.json`]: { degisim: 1, metin: JSON.stringify({ pid: 100, sessionId: 'cli-local_a', cwd: '/p/proje', entrypoint: 'claude-desktop', hostSessionId: 'local_a', status: 'busy', name: 'A', updatedAt: 5000 }) },
    [`${C}/sessions/200.json`]: { degisim: 1, metin: JSON.stringify({ pid: 200, sessionId: 't-canli', cwd: '/p/proje', entrypoint: 'cli', status: 'busy', name: 'Terminalde çalışan', updatedAt: 4000 }) },
    [`${C}/sessions/300.json`]: { degisim: 1, metin: JSON.stringify({ pid: 300, sessionId: 't-olu', cwd: '/p/proje', entrypoint: 'cli', status: 'busy', name: 'Ölü süreç', updatedAt: 4500 }) },
    [`${C}/sessions/300.key`]: { degisim: 1, metin: 'anahtar-degil-json' },

    // Bu hesabın masaüstü kayıtları
    [`${D}/${HESAP_BU}/org1/local_a.json`]: { degisim: 10, metin: m('local_a', { title: 'Çalışan oturum', lastActivityAt: 1000, spawnedFrom: { title: 'Yanlış başlık', sessionId: 'yanlis' } }) },
    [`${D}/${HESAP_BU}/org1/local_b.json`]: { degisim: 11, metin: m('local_b', { title: 'Biten iş', lastActivityAt: 900 }, ozet('completed', 'u-b', '3 test geçti')) },
    [`${D}/${HESAP_BU}/org1/local_c.json`]: { degisim: 12, metin: m('local_c', { title: 'Onay bekleyen', lastActivityAt: 800 }, ozet('blocked', 'u-c', 'push bekliyor', 'Push edeyim mi?'), false) },
    [`${D}/${HESAP_BU}/org1/local_d.json`]: { degisim: 13, metin: m('local_d', { title: 'Kardeş klasör', cwd: '/p/proje-eski', originCwd: '/p/proje-eski', lastActivityAt: 700 }) },
    [`${D}/${HESAP_BU}/org1/local_e.json`]: { degisim: 14, metin: m('local_e', { title: 'Worktree işi', cwd: '/p/proje/.claude/worktrees/wt1', lastActivityAt: 600 }, ozet('completed', 'u-e')) },
    [`${D}/${HESAP_BU}/org1/local_f.json`]: { degisim: 15, metin: m('local_f', { title: 'Arşivlenmiş', lastActivityAt: 500 }) },
    [`${D}/${HESAP_BU}/org1/local_g.json`]: { degisim: 16, metin: m('local_g', { title: 'Bayat özet', lastActivityAt: 400 }, { ...ozet('completed', 'eski'), lastAssistantUuid: 'yeni' }) },
    [`${D}/${HESAP_BU}/org1/local_h.json`]: { degisim: 17, metin: m('local_h', { title: 'Gönderilmemiş mesaj', lastActivityAt: 300 }, ozet('completed', 'u-h')) },
    [`${D}/${HESAP_BU}/org1/archived-sessions.idx`]: { degisim: 18, metin: JSON.stringify({ v: 1, archived: ['local_f'] }) },
    [`${D}/${HESAP_BU}/org1/waiting-input/local_h.json`]: { degisim: 19, metin: '{}' },
    // Başka hesabın kaydı
    [`${D}/${HESAP_DIGER}/org9/local_x.json`]: { degisim: 20, metin: m('local_x', { title: 'Diğer hesaptaki iş', lastActivityAt: 200 }, ozet('completed', 'u-x')) },

    // Terminal transkriptleri
    [`${P}/-p-proje/t-bitti.jsonl`]: {
      degisim: 150,
      metin: transkript([
        { type: 'session-owner', accountUuid: HESAP_BU, via: 'login' },
        { type: 'user', entrypoint: 'cli', cwd: '/p/proje', message: { role: 'user', content: 'Testleri çalıştır' } },
        { type: 'assistant', entrypoint: 'cli', cwd: '/p/proje', message: { role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Testler geçti.' }] } },
      ]),
    },
    [`${P}/-p-proje/t-soru.jsonl`]: {
      degisim: 140,
      metin: transkript([
        { type: 'user', entrypoint: 'cli', cwd: '/p/proje', message: { role: 'user', content: 'Dalı birleştir' } },
        { type: 'assistant', entrypoint: 'cli', cwd: '/p/proje', message: { role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Push edeyim mi?' }] } },
        { type: 'last-prompt', lastPrompt: 'Dalı birleştir' },
      ]),
    },
    [`${P}/-p-proje/cli-local_b.jsonl`]: {
      degisim: 130,
      metin: transkript([{ type: 'user', entrypoint: 'claude-desktop', cwd: '/p/proje', message: { role: 'user', content: 'masaüstü' } }]),
    },
    [`${P}/-p-proje/t-masaustu.jsonl`]: {
      degisim: 120,
      metin: transkript([
        { type: 'user', entrypoint: 'cli', clientPlatform: 'desktop_app', cwd: '/p/proje', message: { role: 'user', content: 'yan oturum' } },
        { type: 'assistant', entrypoint: 'cli', clientPlatform: 'desktop_app', message: { role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Tamam.' }] } },
      ]),
    },
    [`${P}/-p-proje-eski/t-kardes.jsonl`]: {
      degisim: 110,
      metin: transkript([{ type: 'user', entrypoint: 'cli', cwd: '/p/proje-eski', message: { role: 'user', content: 'kardeş' } }]),
    },
    [`${P}/-p-proje--claude-worktrees-wt2/t-wt.jsonl`]: {
      degisim: 100,
      metin: transkript([
        { type: 'user', entrypoint: 'cli', cwd: '/p/proje/.claude/worktrees/wt2', message: { role: 'user', content: 'Worktree görevi' } },
        { type: 'assistant', entrypoint: 'cli', message: { role: 'assistant', stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'Bash' }] } },
      ]),
    },
  }
}

const ORTAM: TaramaOrtami = {
  ayrac: '/',
  claudeKlasoru: C,
  masaustuKlasoru: D,
  projeKoku: '/p/proje',
  buOturumKimligi: 'cli-local_a',
  canliPidler: new Set([100, 200]),
  simdi: 10_000,
}

async function tamTara(okuyucu: Okuyucu, butce = 5) {
  const onbellek = bosOnbellek()
  let sonuc = await tara(okuyucu, ORTAM, onbellek, butce)
  let adim = 1
  while (sonuc.kalanIs > 0 && adim < 100) {
    sonuc = await tara(okuyucu, ORTAM, onbellek, butce)
    adim++
  }
  return { sonuc, onbellek, adim }
}

// ---------------------------------------------------------------- masaüstü veri klasörü

const GEZICI = '/ev/Roaming'
const YEREL = '/ev/Local'
const ESKI_YER = `${GEZICI}/Claude`
const PAKET_YERI = `${YEREL}/Packages/Claude_abc123/LocalCache/Roaming/Claude`
const YENI_YER = `${YEREL}/Claude-Data/claude_abc123`

/** Verilen yerlerde config.json bulunan diskte seçilen veri klasörü. */
async function veriKlasoru(
  ayarZamanlari: Record<string, number>,
  { ek = {}, reddedilen = [], gezici = GEZICI }: { ek?: Record<string, Dosya>; reddedilen?: string[]; gezici?: string | null } = {},
): Promise<string | null> {
  const dosyalar: Record<string, Dosya> = { ...ek }
  for (const [yer, degisim] of Object.entries(ayarZamanlari)) dosyalar[`${yer}/config.json`] = { degisim, metin: '{}' }
  return masaustuVeriKlasorunuBul(sahteDisk(dosyalar, reddedilen).listele, '/', gezici ?? undefined, YEREL)
}

test('masaüstü veri klasörü: üç yerden config.json\'u en son değişen seçilir', async () => {
  // Tek yerde varsa orası
  expect(await veriKlasoru({ [ESKI_YER]: 10 })).toBe(ESKI_YER)
  expect(await veriKlasoru({ [PAKET_YERI]: 10 })).toBe(PAKET_YERI)
  expect(await veriKlasoru({ [YENI_YER]: 10 })).toBe(YENI_YER)
  // Üçünde de varsa en yenisi: bakılma sırası sonucu değiştirmez
  expect(await veriKlasoru({ [ESKI_YER]: 30, [PAKET_YERI]: 20, [YENI_YER]: 10 })).toBe(ESKI_YER)
  expect(await veriKlasoru({ [ESKI_YER]: 10, [PAKET_YERI]: 30, [YENI_YER]: 20 })).toBe(PAKET_YERI)
  expect(await veriKlasoru({ [ESKI_YER]: 20, [PAKET_YERI]: 10, [YENI_YER]: 30 })).toBe(YENI_YER)
  // Aynı türden birden çok klasör
  expect(await veriKlasoru({ [YENI_YER]: 10, [`${YEREL}/Claude-Data/claude_def456`]: 20 })).toBe(`${YEREL}/Claude-Data/claude_def456`)
})

test('masaüstü veri klasörü: config.json hiçbirinde yoksa %APPDATA%\\Claude; yalnız oturum klasörü olması seçtirmez', async () => {
  expect(await veriKlasoru({})).toBe(ESKI_YER)
  const kayitli = { [`${YENI_YER}/claude-code-sessions/h/o/local_a.json`]: { degisim: 99, metin: '{}' } }
  expect(await veriKlasoru({}, { ek: kayitli })).toBe(ESKI_YER)
  expect(await veriKlasoru({ [PAKET_YERI]: 1 }, { ek: kayitli })).toBe(PAKET_YERI)
  // %APPDATA% bilinmiyorsa: bulunan öbür yer; o da yoksa masaüstü uygulaması yok sayılır
  expect(await veriKlasoru({ [YENI_YER]: 10 }, { gezici: null })).toBe(YENI_YER)
  expect(await veriKlasoru({}, { gezici: null })).toBeNull()
  // Başka uygulamaların klasörleri ve açıklama dosyası sayılmaz
  const yabanci = {
    [`${YEREL}/Packages/BaskaClaude_x/LocalCache/Roaming/Claude`]: 50,
    [`${YEREL}/Claude-Data/yedek_claude_x`]: 60,
  }
  expect(await veriKlasoru({ ...yabanci, [ESKI_YER]: 10 }, { ek: { [`${YEREL}/Claude-Data/README.txt`]: { degisim: 70, metin: '' } } })).toBe(ESKI_YER)
})

test('masaüstü veri klasörü: okunamayan yer atlanır, öbürlerine yine bakılır', async () => {
  expect(await veriKlasoru({ [YENI_YER]: 10 }, { reddedilen: [`${YEREL}/Packages`, ESKI_YER] })).toBe(YENI_YER)
  expect(await veriKlasoru({ [ESKI_YER]: 10, [YENI_YER]: 20 }, { reddedilen: [YENI_YER] })).toBe(ESKI_YER)
  expect(await veriKlasoru({ [ESKI_YER]: 10 }, { reddedilen: [`${YEREL}/Packages`, `${YEREL}/Claude-Data`] })).toBe(ESKI_YER)
})

// ---------------------------------------------------------------- tarama

test('üst düzey alanlar iç içe nesnelerdeki aynı adlı alanlara karışmaz', () => {
  const metin = kayit({ sessionId: 'local_z', spawnedFrom: { title: 'iç', sessionId: 'iç' }, title: 'dış', folderPlace: { cwd: '/iç' }, cwd: '/dış' })
  const { alanlar, durdu } = ustDuzeyAlanlar(metin, 'remoteMcpServersConfig')
  expect(durdu).toBe(true)
  expect(alanlar.get('title')).toBe('"dış"')
  expect(alanlar.get('cwd')).toBe('"/dış"')
  expect(alanlar.get('sessionId')).toBe('"local_z"')
})

test('kuyruktaki değer okunur, büyük alanın içindeki kaçışlı tuzak okunmaz', () => {
  const metin = kayit({ sessionId: 'local_y', cwd: '/p/proje' }, { lastAssistantUuid: 'gercek' })
  expect(sonDeger(metin, 'lastAssistantUuid')).toBe('gercek')
  expect(sonDeger(kayit({ sessionId: 'local_y' }), 'lastAssistantUuid')).toBe(undefined)
})

test('baş ve kuyruk parçalarından çıkan özet tam ayrıştırmayla aynı', () => {
  const metin = kayit(
    { sessionId: 'local_k', cliSessionId: 'cli-k', cwd: '/p/proje/.claude/worktrees/w', originCwd: '/p/proje', title: ' Başlık ', isArchived: false, lastActivityAt: 42, spawnedFrom: { title: 'yanlış' } },
    { ...ozet('blocked', 'u-k', 'ayrıntı', 'yapılacak'), lastAssistantCliSessionId: 'cli-k2', turnOpenAt: 7, errorAt: 9, lastTurnCutShort: true },
  )
  const parcali = masaustuParcalarindanOzet('local_k', metin.slice(0, 16 * 1024), metin.slice(-64 * 1024))
  const nesne = JSON.parse(metin) as Record<string, unknown>
  expect(parcali).toEqual(masaustuOzetiYap('local_k', k => nesne[k]))
  expect(parcali?.baslik).toBe('Başlık')
  expect(parcali?.ozetGuncel).toBe(true)
  expect(parcali?.sonCli).toBe('cli-k2')
})

test('seçili projenin oturumları: durumlar, hesaplar, worktree, arşiv ve kardeş klasör', async () => {
  const { sonuc, adim } = await tamTara(sahteDisk(disk()))
  expect(adim > 1).toBe(true)
  expect(sonuc.hatalar).toEqual([])
  const durum = Object.fromEntries(sonuc.oturumlar.map(o => [o.anahtar, o.durum]))
  expect(durum).toEqual({
    'm:local_a': 'calisiyor',
    't:t-canli': 'calisiyor',
    'm:local_b': 'tamamlandi',
    'm:local_c': 'bekliyor',
    'm:local_e': 'tamamlandi',
    'm:local_g': 'bekliyor',
    'm:local_h': 'bekliyor',
    'm:local_x': 'tamamlandi',
    't:t-bitti': 'tamamlandi',
    't:t-soru': 'bekliyor',
    't:t-wt': 'bekliyor',
  })
  // Çalışanlar önce, sonra son etkinliğe göre
  expect(sonuc.oturumlar.slice(0, 2).map(o => o.anahtar)).toEqual(['m:local_a', 't:t-canli'])
  const bul = (anahtar: string) => sonuc.oturumlar.find(o => o.anahtar === anahtar)
  expect(bul('m:local_a')?.baslik).toBe('Çalışan oturum')
  expect(bul('m:local_a')?.buOturum).toBe(true)
  expect(bul('m:local_a')?.buHesap).toBe(true)
  expect(bul('m:local_a')?.hesapKimligi).toBe(HESAP_BU)
  expect(bul('m:local_x')?.buHesap).toBe(false)
  expect(bul('m:local_x')?.hesapKimligi).toBe(HESAP_DIGER)
  expect(bul('m:local_b')?.masaustuKimligi).toBe('local_b')
  expect(bul('m:local_b')?.cliKimligi).toBe('cli-local_b')
  expect(bul('m:local_e')?.calismaYeri).toBe('wt1')
  expect(bul('m:local_e')?.calismaKlasoru).toBe('/p/proje/.claude/worktrees/wt1')
  expect(bul('t:t-wt')?.calismaYeri).toBe('wt2')
  // Uygulamanın yazdığı açıklama veridir, olduğu gibi kalır; eklentinin nedenleri koddur (dile çizimde çevrilir).
  expect(bul('m:local_c')?.ayrinti).toBe('Push edeyim mi?')
  expect(bul('m:local_c')?.ayrintiKodu).toBe('')
  expect(bul('m:local_h')?.ayrinti).toBe('')
  expect(bul('m:local_h')?.ayrintiKodu).toBe('gonderilmemis-mesaj')
  expect(bul('m:local_a')?.ayrintiKodu).toBe('calisiyor')
  expect(bul('t:t-soru')?.ayrintiKodu).toBe('soru-sordu')
  expect(bul('t:t-wt')?.ayrintiKodu).toBe('tur-yarida')
  expect(bul('t:t-canli')?.ayrintiKodu).toBe('calisiyor')
  expect(bul('m:local_g')?.ayrintiKodu).toBe('ozet-yok')
  // Hiçbir satırda Türkçe sabit yazı yok
  expect(sonuc.oturumlar.some(o => /[çğıöşü]/i.test(o.ayrintiKodu))).toBe(false)
  expect(bul('t:t-bitti')?.kaynak).toBe('terminal')
  expect(bul('t:t-bitti')?.buHesap).toBe(true)
  expect(bul('t:t-bitti')?.masaustuKimligi).toBe('')
  expect(bul('t:t-bitti')?.cliKimligi).toBe('t-bitti')
  expect(bul('t:t-soru')?.baslik).toBe('Dalı birleştir')
  expect(bul('t:t-canli')?.baslik).toBe('Terminalde çalışan')
})

test('değişmeyen dosyalar ikinci taramada yeniden okunmaz', async () => {
  const okuyucu = sahteDisk(disk())
  const { onbellek } = await tamTara(okuyucu, 1000)
  const once = okuyucu.okumalar()
  const ikinci = await tara(okuyucu, ORTAM, onbellek, 1000)
  // Yalnız çalışan oturum dosyaları (.json) okunur
  expect(okuyucu.okumalar() - once).toBe(3)
  expect(ikinci.kalanIs).toBe(0)
  expect(ikinci.onbellekDegisti).toBe(false)
})

test('aynı konuşmayı paylaşan kayıtlar tek satırda birleşir; bu hesabın kopyası açılır, durum en yeniden gelir', () => {
  const satir = (anahtar: string, hesap: string, buHesap: boolean, cli: string, sonEtkinlik: number, durum: 'calisiyor' | 'bekliyor' | 'tamamlandi', baslik: string) => ({
    anahtar,
    kaynak: 'masaustu' as const,
    baslik,
    durum,
    ayrinti: `${anahtar} ayrıntı`,
    ayrintiKodu: '' as const,
    hesapKimligi: hesap,
    buHesap,
    masaustuKimligi: anahtar.slice(2),
    cliKimligi: cli,
    calismaKlasoru: '/p/proje',
    sonEtkinlik,
    calismaYeri: '',
    buOturum: false,
    ortakHesaplar: [],
    esAnahtarlar: [],
    canli: false,
    durumZamani: 0,
    duzenlenen: [],
    cakismalar: [],
  })
  const sonuc = konusmayaGoreBirlestir(
    [
      // Başka hesaptaki asıl kayıt (daha yeni) ve bu hesaba alınmış kopyası: aynı konuşma
      satir('m:local_asil', 'diger', false, 'c1', 500, 'bekliyor', 'Yeni başlık'),
      satir('m:local_kopya', 'bu', true, 'c1', 100, 'tamamlandi', 'Eski başlık'),
      // Aynı kimlikle iki hesapta kopyalanmış kayıt
      satir('m:local_ikiz', 'a', false, 'c2', 300, 'tamamlandi', 'İkiz'),
      satir('m:local_ikiz', 'b', false, 'c2', 200, 'bekliyor', 'İkiz'),
      // Daha yeni bir arşivli kaydı olan konuşma
      satir('m:local_arsivli', 'a', false, 'c3', 100, 'bekliyor', 'Arşivlenen'),
      // Tek başına kayıt
      satir('m:local_tek', 'a', false, 'c4', 50, 'tamamlandi', 'Tek'),
    ],
    { 'a/org/local_x.json': { m: 1, s: 1, cli: 'c3', son: 900 }, 'a/org/local_y.json': { m: 1, s: 1, cli: 'c4', son: 10 } },
  )
  const bul = (anahtar: string) => sonuc.find(s => s.anahtar === anahtar)
  expect(sonuc.length).toBe(3)
  expect(bul('m:local_kopya')?.baslik).toBe('Yeni başlık')
  expect(bul('m:local_kopya')?.durum).toBe('bekliyor')
  expect(bul('m:local_kopya')?.sonEtkinlik).toBe(500)
  expect(bul('m:local_kopya')?.buHesap).toBe(true)
  expect(bul('m:local_kopya')?.ortakHesaplar).toEqual(['diger'])
  expect(bul('m:local_kopya')?.esAnahtarlar).toEqual(['m:local_asil'])
  expect(bul('m:local_asil')).toBeUndefined()
  expect(sonuc.filter(s => s.anahtar === 'm:local_ikiz').length).toBe(1)
  expect(bul('m:local_ikiz')?.hesapKimligi).toBe('a')
  expect(bul('m:local_arsivli')).toBeUndefined()
  expect(bul('m:local_tek')).toBeDefined()
})

test('esnek arama: Türkçe harf, büyük-küçük harf ve sözcük sırası fark etmez', () => {
  expect(aramayaUyar('', 'her şey')).toBe(true)
  expect(aramayaUyar('ÇALIŞ', 'çalışıyor')).toBe(true)
  expect(aramayaUyar('calis', 'ÇALIŞAN oturum')).toBe(true)
  expect(aramayaUyar('İSTANBUL', 'istanbul şubesi')).toBe(true)
  expect(aramayaUyar('ışık', 'IŞIK ayarı')).toBe(true)
  expect(aramayaUyar('sube istanbul', 'İstanbul şubesi')).toBe(true)
  expect(aramayaUyar('sube ankara', 'İstanbul şubesi')).toBe(false)
  expect(aramayaUyar('gorevlendirme', 'Görevlendirme: aylık liste')).toBe(true)
})

test('hesap kimlikleri yapılandırma dosyası ve yedeklerinden okunur, ilk bulunan kalır', async () => {
  const okuyucu = sahteDisk({
    '/ev/.claude.json': { degisim: 5, metin: JSON.stringify({ oauthAccount: { accountUuid: 'h1', emailAddress: 'bir@ornek.test', displayName: 'Bir' }, mcpServers: { x: { env: { ANAHTAR: 'gizli' } } } }) },
    '/ev/.claude.json.backup': { degisim: 4, metin: JSON.stringify({ oauthAccount: { accountUuid: 'h2', fullName: 'İki Kişi' } }) },
    '/ev/.claude/backups/.claude.json.backup.2': { degisim: 3, metin: JSON.stringify({ oauthAccount: { accountUuid: 'h1', emailAddress: 'eski@ornek.test' } }) },
    '/ev/.claude/backups/.claude.json.backup.1': { degisim: 2, metin: JSON.stringify({ oauthAccount: { accountUuid: 'h3', emailAddress: 'uc@ornek.test' } }) },
    '/ev/.claude/backups/bozuk': { degisim: 1, metin: '{' },
  })
  const bilgiler = await hesapBilgileriniOku(okuyucu, '/', ['/ev/.claude.json', '/ev/.claude.json.backup'], '/ev/.claude/backups')
  expect(bilgiler).toEqual({
    h1: { eposta: 'bir@ornek.test', ad: 'Bir' },
    h2: { eposta: '', ad: 'İki Kişi' },
    h3: { eposta: 'uc@ornek.test', ad: '' },
  })
})

test('okunamayan klasör hata satırı verir, kalan oturumlar yine listelenir', async () => {
  const { sonuc } = await tamTara(sahteDisk(disk(), [D]))
  expect(sonuc.hatalar.length).toBe(1)
  expect(sonuc.hatalar[0]?.kod).toBe('masaustu-okunamadi')
  expect(sonuc.hatalar[0]?.konum).toBe(D)
  expect(sonuc.hatalar[0]?.neden).toContain('EACCES')
  expect(sonuc.oturumlar.some(o => o.anahtar === 't:t-bitti')).toBe(true)
  expect(sonuc.oturumlar.some(o => o.kaynak === 'masaustu')).toBe(false)
})

// ---------------------------------------------------------------- dosya düzenlemeleri ve çakışmalar

const duzenle = (zaman: string, ...dosyalar: string[]) => ({
  type: 'assistant',
  timestamp: zaman,
  message: {
    role: 'assistant',
    content: [
      { type: 'text', text: 'Düzenliyorum: "name":"Edit" ve \\"file_path\\":\\"/p/proje/sahte.ts\\" yazının içinde sayılmaz.' },
      ...dosyalar.map(f => ({ type: 'tool_use', name: f.endsWith('.md') ? 'Write' : 'Edit', input: { file_path: f } })),
    ],
  },
})

test('düzenlemeler yalnız asistan satırlarından okunur; api-request-blob kopyaları ve yazı içindeki geçişler sayılmaz', () => {
  const metin = transkript([
    duzenle('2026-01-01T10:00:00.000Z', '/p/proje/a.ts', '/p/proje/b.md'),
    { type: 'api-request-blob', hash: 'x', sessionId: 's', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: '/p/proje/kopya.ts' } }] } },
    { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', content: '"name":"Edit" "file_path":"/p/proje/sonuc.ts"' }] } },
    duzenle('2026-01-01T11:00:00.000Z', '/p/proje/a.ts'),
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: '/p/proje/okunan.ts' } }] } },
  ])
  const d: Record<string, { y: string; t: number }> = {}
  duzenlemeleriCoz(metin, d, 1)
  expect(Object.values(d).map(x => x.y).sort()).toEqual(['/p/proje/a.ts', '/p/proje/b.md'])
  expect(d[dosyaAnahtari('/p/proje/a.ts')]?.t).toBe(Date.parse('2026-01-01T11:00:00.000Z'))
})

test('açık oturumların düzenlemeleri artımlı okunur; aynı dosyayı değiştiren açık oturumlar çakışır', async () => {
  const T0 = Date.parse('2026-01-01T10:00:00.000Z')
  const dosyalar: Record<string, Dosya> = {
    ...disk(),
    [`${P}/-p-proje/cli-local_a.jsonl`]: {
      degisim: 160,
      metin: transkript([{ type: 'user', entrypoint: 'claude-desktop', cwd: '/p/proje', message: { role: 'user', content: 'iş' } }, duzenle('2026-01-01T10:00:00.000Z', '/p/proje/src/a.ts', '/p/proje/src/b.ts', '/ev/.claude/hafiza.md')]),
    },
    [`${P}/-p-proje/t-canli.jsonl`]: {
      degisim: 170,
      metin: transkript([{ type: 'user', entrypoint: 'cli', cwd: '/p/proje', message: { role: 'user', content: 'terminal işi' } }, duzenle('2026-01-01T10:05:00.000Z', '/p/proje/src/a.ts', '/ev/.claude/hafiza.md')]),
    },
  }
  const okuyucu = sahteDisk(dosyalar)
  const ortam = { ...ORTAM, simdi: T0 + 30 * 60_000 }
  const onbellek = bosOnbellek()
  let sonuc = await tara(okuyucu, ortam, onbellek, 1000)
  while (sonuc.kalanIs > 0 || sonuc.duzenlemeKaldi) sonuc = await tara(okuyucu, ortam, onbellek, 1000)
  const bul = (anahtar: string) => sonuc.oturumlar.find(o => o.anahtar === anahtar)
  expect(bul('m:local_a')?.canli).toBe(true)
  expect([...(bul('m:local_a')?.duzenlenen ?? [])].sort()).toEqual(['/ev/.claude/hafiza.md', '/p/proje/src/a.ts', '/p/proje/src/b.ts'])
  expect(bul('t:t-canli')?.duzenlenen.includes('/p/proje/src/a.ts')).toBe(true)
  expect(bul('m:local_b')?.canli).toBe(false)
  expect(bul('m:local_b')?.duzenlenen).toEqual([])
  // Proje dışındaki dosya (hafıza) çakışma sayılmaz; a.ts iki açık oturumda
  const cakismalar = cakismalariBul(sonuc.oturumlar, '/p/proje')
  expect(cakismalar.get('m:local_a')).toEqual([{ dosya: '/p/proje/src/a.ts', oturumlar: ['t:t-canli'] }])
  expect(cakismalar.get('t:t-canli')).toEqual([{ dosya: '/p/proje/src/a.ts', oturumlar: ['m:local_a'] }])
  // Eklenen satır artımlı okunur
  const eski = dosyalar[`${P}/-p-proje/t-canli.jsonl`]
  const ek = transkript([duzenle('2026-01-01T10:20:00.000Z', '/p/proje/src/c.ts')])
  dosyalar[`${P}/-p-proje/t-canli.jsonl`] = { degisim: 180, metin: (eski?.metin ?? '') + ek }
  sonuc = await tara(okuyucu, ortam, onbellek, 1000)
  expect(bul('t:t-canli')?.duzenlenen.includes('/p/proje/src/c.ts')).toBe(true)
  const anahtar = Object.keys(onbellek.duzenleme).find(a => a.endsWith('t-canli.jsonl')) ?? ''
  expect(onbellek.duzenleme[anahtar]?.s).toBe((eski?.metin ?? '').length + ek.length)
  // Pencereden eski düzenlemeler sayılmaz
  sonuc = await tara(okuyucu, { ...ortam, simdi: T0 + 5 * 60 * 60_000 }, onbellek, 1000)
  expect(bul('t:t-canli')?.duzenlenen).toEqual([])
})

test('git durumu, çalışma kopyası kökü ve UTF-8 uzunluğu', () => {
  const kirli = kirliDosyalariCoz(' M src/a.ts\0?? yeni.ts\0R  yeni-ad.ts\0eski-ad.ts\0', 'C:\\p\\proje')
  expect([...kirli].sort()).toEqual(
    ['src/a.ts', 'yeni.ts', 'yeni-ad.ts', 'eski-ad.ts'].map(f => dosyaAnahtari(`C:\\p\\proje\\${f}`)).sort(),
  )
  expect(kopyaKoku('C:\\p\\proje\\.claude\\worktrees\\wt1\\src\\a.ts', 'C:\\p\\proje')).toBe('C:\\p\\proje\\.claude\\worktrees\\wt1')
  expect(kopyaKoku('C:\\p\\proje\\src\\a.ts', 'C:\\p\\proje')).toBe('C:\\p\\proje')
  expect(kopyaKoku('/p/proje/.claude/worktrees/w/x.ts', '/p/proje')).toBe('/p/proje/.claude/worktrees/w')
  expect(utf8Uzunlugu('aç😀')).toBe(7)
})
test('bu hesap = uygulamanın açık olduğu hesap: aynı konuşmanın listede önce gelen hesaptaki kopyası şaşırtmaz', async () => {
  const H1 = 'aaaa0000-0000-0000-0000-000000000000' // listede önce gelir: konuşmanın eski kopyası burada
  const H2 = 'bbbb0000-0000-0000-0000-000000000000' // uygulamanın şu an açık olduğu hesap
  const masaustuKaydi = (id: string, cli: string, baslik: string, son: number) =>
    kayit({ sessionId: id, cliSessionId: cli, cwd: '/p/proje', originCwd: '/p/proje', isArchived: false, title: baslik, lastActivityAt: son }, ozet('completed', `u-${id}`))
  const dosyalar: Record<string, Dosya> = {
    [`${C}/sessions/100.json`]: { degisim: 1, metin: JSON.stringify({ pid: 100, sessionId: 'cli-bu', cwd: '/p/proje', entrypoint: 'claude-desktop', hostSessionId: 'local_bu', status: 'busy', updatedAt: 5000 }) },
    [`${D}/${H1}/org/local_eski.json`]: { degisim: 1, metin: masaustuKaydi('local_eski', 'cli-bu', 'Bu iş (eski kopya)', 100) },
    [`${D}/${H2}/org/local_bu.json`]: { degisim: 1, metin: masaustuKaydi('local_bu', 'cli-bu', 'Bu iş', 200) },
    [`${D}/${H1}/org/local_baska.json`]: { degisim: 1, metin: masaustuKaydi('local_baska', 'cli-baska', 'Başka hesap işi', 300) },
    [`${D}/${H2}/org/local_ayni.json`]: { degisim: 1, metin: masaustuKaydi('local_ayni', 'cli-ayni', 'Aynı hesap işi', 400) },
  }
  const tamamla = async (ortam: TaramaOrtami) => {
    const onbellek = bosOnbellek()
    let sonuc = await tara(sahteDisk(dosyalar), ortam, onbellek, 1000)
    while (sonuc.kalanIs > 0 || sonuc.duzenlemeKaldi) sonuc = await tara(sahteDisk(dosyalar), ortam, onbellek, 1000)
    return (anahtar: string) => sonuc.oturumlar.find(o => o.anahtar === anahtar)
  }
  const bul = await tamamla({ ...ORTAM, buOturumKimligi: 'cli-bu', canliPidler: new Set([100]) })
  // Konuşmanın iki kaydı tek satır; satır uygulamanın hesabındaki kopyaya açılır
  expect(bul('m:local_bu')?.hesapKimligi).toBe(H2)
  expect(bul('m:local_bu')?.buHesap).toBe(true)
  expect(bul('m:local_bu')?.esAnahtarlar).toEqual(['m:local_eski'])
  expect(bul('m:local_ayni')?.buHesap).toBe(true)
  expect(bul('m:local_baska')?.buHesap).toBe(false)
  // Terminalde çalışan oturum (masaüstü kaydı yok): en son güncellenen çalışan masaüstü oturumunun hesabı
  const terminal = await tamamla({ ...ORTAM, buOturumKimligi: 'terminal-x', canliPidler: new Set([100]) })
  expect(terminal('m:local_ayni')?.buHesap).toBe(true)
  expect(terminal('m:local_baska')?.buHesap).toBe(false)
})

test('depodaki önbellek: sürüm 5 olduğu gibi, eski sürüm 4 boş düzenlemelerle kabul edilir; bozuk ya da başka sürüm reddedilir', async () => {
  const govde = { masaustu: { a: { b: 1, o: null } }, transkript: { t: { b: 2 } }, arsiv: {}, arsivCli: {} }
  const yeni = { surum: ONBELLEK_SURUMU, ...govde, duzenleme: { x: { s: 10, d: {} } } }
  expect(onbellegiCoz(yeni)).toBe(yeni)
  // 0.3.0'ı çalıştıran açık oturumlar sürüm 4 yazmayı sürdürür: her yeni oturum baştan taramasın
  const eski = onbellegiCoz({ surum: 4, ...govde })
  expect(eski?.surum).toBe(ONBELLEK_SURUMU)
  expect(eski?.duzenleme).toEqual({})
  expect(eski?.masaustu).toBe(govde.masaustu)
  expect(eski?.transkript).toBe(govde.transkript)
  expect(onbellegiCoz({ surum: 3, ...govde })).toBeNull()
  expect(onbellegiCoz({ surum: ONBELLEK_SURUMU, ...govde })).toBeNull()
  expect(onbellegiCoz({ surum: 4, masaustu: {}, transkript: {} })).toBeNull()
  expect(onbellegiCoz(undefined)).toBeNull()
  expect(onbellegiCoz('bozuk')).toBeNull()
})
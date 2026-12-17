// Tarama çekirdeğinin testleri: bellekte sahte bir diskle (masaüstü kayıtları, çalışan oturum dosyaları,
// terminal transkriptleri) seçili projenin listesi, durumları ve süzgeçleri.

import { expect, test } from 'claude-code/testing'

import {
  aramayaUyar,
  bosOnbellek,
  hesapBilgileriniOku,
  konusmayaGoreBirlestir,
  masaustuOzetiYap,
  masaustuParcalarindanOzet,
  sonDeger,
  tara,
  ustDuzeyAlanlar,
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

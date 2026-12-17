// Araç çubuğu ve Oturumlar panelinin testleri: sahte bir Windows dosya ağacıyla tarama, çizim ve
// tıklamalar (açılıp kapanan düğme, arama, elle durum, hesap adı, oturum açma) terminal ve masaüstünde;
// sabit yazıların Claude'un arayüz diline göre seçilmesi.

import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { ConfigRow, FsEntry, On } from 'claude-code'

const BANT = {
  plugin: 'arac-cubugu',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

const PANEL = {
  plugin: 'arac-cubugu',
  component: 'Pane',
  requestId: 'oturumlar',
  props: {
    title: 'Oturumlar',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const T = 10_000_000
const HESAP_BU = 'aaaa1111-0000-4000-8000-000000000000'
const HESAP_DIGER = 'bbbb2222-0000-4000-8000-000000000000'
const BU_CLI = 'aaaaaaaa-0000-4000-8000-000000000001'
const L_BU = 'local_11111111-1111-4111-8111-111111111111'
const L_BITTI = 'local_33333333-3333-4333-8333-333333333333'
const L_DIGER1 = 'local_44444444-4444-4444-8444-444444444444'
const L_DIGER2 = 'local_55555555-5555-4555-8555-555555555555'
const CLI_BITTI = '33333333-0000-4000-8000-000000000003'
const CLI_DIGER1 = '44444444-0000-4000-8000-000000000004'
const CLI_DIGER2 = '55555555-0000-4000-8000-000000000005'
const CLI_T = '66666666-0000-4000-8000-000000000006'
const D = '/ev/AppData/Roaming/Claude/claude-code-sessions'
/** Claude Desktop'ın ayar dosyası: arayüz dili `locale` burada (gerçeğinde yanında başka alanlar da var). */
const MASAUSTU_AYARLARI = '/ev/AppData/Roaming/Claude/config.json'
const KLASOR = 'C:\\p\\proje'

const j = (s: unknown) => JSON.stringify(s)

function kayit(id: string, cli: string, baslik: string, sonEtkinlik: number, ek: Record<string, unknown> = {}): string {
  return j({ sessionId: id, cliSessionId: cli, cwd: KLASOR, originCwd: KLASOR, title: baslik, isArchived: false, lastActivityAt: sonEtkinlik, ...ek })
}

function ozet(kategori: string, uuid: string, ayrinti = '', gereken = ''): Record<string, unknown> {
  return {
    postTurnSummary: { status_category: kategori, status_detail: ayrinti, needs_action: gereken },
    postTurnSummaryFor: uuid,
    lastAssistantUuid: uuid,
  }
}

const DOSYALAR: Record<string, string> = {
  '/ev/.claude/sessions/100.json': j({ pid: 100, sessionId: BU_CLI, cwd: KLASOR, entrypoint: 'claude-desktop', hostSessionId: L_BU, status: 'busy', name: 'Bu oturum', updatedAt: T }),
  [`${D}/${HESAP_BU}/org1/${L_BU}.json`]: kayit(L_BU, BU_CLI, 'Bu oturum', T - 1000),
  [`${D}/${HESAP_BU}/org1/${L_BITTI}.json`]: kayit(L_BITTI, CLI_BITTI, 'Biten iş', T - 2000, ozet('completed', 'u1', '3 test geçti')),
  [`${D}/${HESAP_DIGER}/org2/${L_DIGER1}.json`]: kayit(L_DIGER1, CLI_DIGER1, 'Başka hesap işi', T - 3000, ozet('blocked', 'u2', 'push bekliyor', 'Push edeyim mi?')),
  [`${D}/${HESAP_DIGER}/org2/${L_DIGER2}.json`]: kayit(L_DIGER2, CLI_DIGER2, 'Başka hesap ikinci', T - 4000, ozet('completed', 'u3')),
  '/ev/.claude.json': j({ oauthAccount: { accountUuid: HESAP_BU, emailAddress: 'bu@ornek.test', displayName: 'Bu Kişi' }, mcpServers: {} }),
  [`/ev/.claude/projects/C--p-proje/${CLI_T}.jsonl`]: [
    j({ type: 'session-owner', accountUuid: HESAP_BU, via: 'login' }),
    j({ type: 'user', entrypoint: 'cli', cwd: KLASOR, message: { role: 'user', content: 'Testleri çalıştır' } }),
    j({ type: 'assistant', entrypoint: 'cli', message: { role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Testler geçti.' }] } }),
    '',
  ].join('\n'),
}

/** Motor yolları bulunduğu sistemin biçimine çevirir (C:\ev\…): sahte ağaç düz '/' yollarla tutulur. */
function duzYol(yol: string): string {
  return yol.replace(/^[A-Za-z]:/, '').replace(/\\/g, '/')
}

type Kayitlar = {
  calistirilan: { argv: readonly string[]; cwd?: string }[]
  bildirimler: string[]
  acilan: string[]
  /** Panel her açılışta (ya da yeniden başlıklandırmada) hangi başlıkla açıldı. */
  basliklar: string[]
  kapanan: string[]
}

/** Dil kaynakları: değiştirilebilir, sonraki dil okuması yeni değeri görür. */
type DilKaynaklari = {
  /** Claude Desktop'ın ayar dosyası: `locale` Ayarlar'da seçilen dil; null: Claude Desktop kurulu değil. */
  masaustu: { locale?: string } | null
  /** Windows'un tercih edilen dil listesi (`reg query … User Profile /v Languages`). */
  sistemDilleri: string[]
}

type Secenekler = {
  reddedilenKlasor?: string
  masaustu?: { locale?: string } | null
  sistemDilleri?: string[]
  /** Claude Code'un `language` ayarı (/config satırı). */
  dilAyari?: string
  ortamDegiskenleri?: Record<string, string>
}

/** Sahte Windows ortamı: dosya ağacı, ortam değişkenleri, saat, depo, süreç, panel ve bildirimler. */
function ortamKur(on: On, secenek: Secenekler = {}): Kayitlar & { saat: ReturnType<typeof mock.clock>; dil: DilKaynaklari } {
  const kayitlar: Kayitlar = { calistirilan: [], bildirimler: [], acilan: [], basliklar: [], kapanan: [] }
  const dil: DilKaynaklari = {
    masaustu: secenek.masaustu === undefined ? { locale: 'tr' } : secenek.masaustu,
    sistemDilleri: secenek.sistemDilleri ?? ['tr', 'en-US'],
  }
  const saat = mock.clock(on, { now: T })
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\ev', APPDATA: 'C:\\ev\\AppData\\Roaming', ...secenek.ortamDegiskenleri })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'windows' } }))
  on('session.root', () => ({ value: KLASOR }))
  on('session.id', () => ({ value: BU_CLI }))
  on('config.list', () => {
    const satirlar = secenek.dilAyari
      ? [{ key: 'language', label: 'Language', kind: 'text', value: secenek.dilAyari, provider: { plugin: 'engine' }, isLocked: false }]
      : []
    return { value: satirlar as unknown as ConfigRow[] }
  })
  on('ui.open', (_, e) => {
    kayitlar.acilan.push(e.id)
    kayitlar.basliklar.push(e.title ?? '')
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    kayitlar.kapanan.push(e.id)
    return { value: undefined }
  })
  on('process.run', (_, e) => {
    kayitlar.calistirilan.push({ argv: e.argv, cwd: e.init?.cwd })
    const yanit = (exitCode: number, stdout: string) => ({
      value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
    })
    if (e.argv[0] === 'reg') {
      if (e.argv.includes('Languages') && dil.sistemDilleri.length > 0) {
        const deger = dil.sistemDilleri.join('\\0')
        return yanit(0, `\r\nHKEY_CURRENT_USER\\Control Panel\\International\\User Profile\r\n    Languages    REG_MULTI_SZ    ${deger}\r\n\r\n`)
      }
      return yanit(1, '')
    }
    return yanit(0, e.argv[0] === 'tasklist' ? '"claude.exe","100","Console","1","1 K"\r\n' : '')
  })
  on('ui.toast', (_, e) => {
    kayitlar.bildirimler.push(e.text)
    return { value: undefined }
  })
  on('fs.exists', () => ({ value: true }))
  on('fs.list', (_, e) => {
    const klasor = duzYol(e.path).replace(/\/+$/, '')
    if (secenek.reddedilenKlasor && klasor === secenek.reddedilenKlasor) throw new Error('EACCES: erişim reddedildi')
    const onek = `${klasor}/`
    const girdiler = new Map<string, FsEntry>()
    for (const [yol, metin] of Object.entries(DOSYALAR)) {
      if (!yol.startsWith(onek)) continue
      const kalan = yol.slice(onek.length)
      const ad = kalan.split('/')[0] ?? ''
      girdiler.set(
        ad,
        kalan.includes('/')
          ? { name: ad, kind: 'dir', size: 0, mtimeMs: 0, isLink: false }
          : { name: ad, kind: 'file', size: metin.length, mtimeMs: T - 500, isLink: false },
      )
    }
    return { value: [...girdiler.values()] }
  })
  on('fs.read', (_, e) => {
    const yol = duzYol(e.path)
    if (yol === MASAUSTU_AYARLARI) {
      if (dil.masaustu === null) throw new Error(`ENOENT: ${e.path}`)
      return { value: j({ ...dil.masaustu, 'oauth:tokenCache': 'okunmamali', userThemeMode: 'system' }) }
    }
    const metin = DOSYALAR[yol]
    if (metin === undefined) throw new Error(`ENOENT: ${e.path}`)
    return { value: e.offset === undefined ? metin : metin.slice(e.offset, e.offset + (e.length ?? metin.length)) }
  })
  return { ...kayitlar, saat, dil }
}

/** Ortamı kurar ve oturumu başlatır (dil oturum başında bulunur). */
async function kur($: Engine, on: On, secenek: Secenekler = {}) {
  const ortam = ortamKur(on, secenek)
  await $.session.start({ cwd: KLASOR, surface: 'desktop', isInteractive: true })
  return ortam
}

/** Araç çubuğundaki düğmeye basıp paneli açar, taramayı bitirir ve paneli çizer. */
async function paneliAc(
  $: Engine,
  saat: ReturnType<typeof mock.clock>,
  surface: 'terminal' | 'desktop' = 'desktop',
) {
  const bant = await $.ui.mount({ ...BANT, surface })
  await bant.resize({ columns: 80, rows: 1 })
  await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
  await saat.settle()
  const panel = await $.ui.mount({ ...PANEL, surface })
  return { bant, panel }
}

const YAN = {
  plugin: 'arac-cubugu',
  component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 5, floatColumns: 40, isWorking: false, view: {} },
} as const

const MENU = { plugin: 'arac-cubugu', component: 'ContextMenu', props: {} } as const

test('araç çubuğu tek satırlık yazı: "Oturumlar" paneli açar ve kapatır, ▾ en sağda', async ($, on) => {
  const ortam = await kur($, on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const bant = await $.ui.mount({ ...BANT, surface })
    expect(await bant.find({ type: 'Button' })).toBeUndefined()
    const cizim = JSON.stringify(await bant.drawn({ in: 'cubuk' }))
    expect(cizim).toContain('Oturumlar')
    expect(cizim.indexOf('▾')).toBeGreaterThan(cizim.indexOf('Oturumlar'))
    await bant.resize({ columns: 80, rows: 1 })
    await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
    await ortam.saat.settle()
    expect(ortam.acilan.at(-1)).toBe('oturumlar')
    expect(ortam.basliklar.at(-1)).toBe('Oturumlar')
    expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).toContain('claude')
    await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
    expect(ortam.kapanan.at(-1)).toBe('oturumlar')
    await bant.unmount()
  }
})

test('▾ çubuğu tamamen kapatır; istem kutusunun sağında yalnız ▴ kalır, ona basınca çubuk geri gelir', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const yan = await $.ui.mount({ ...YAN, surface: 'desktop' })
  expect(await yan.find({ type: 'Client' })).toBeUndefined()
  await bant.resize({ columns: 80, rows: 1 })
  await bant.pointer({ type: 'up', x: 79, y: 0, button: 'left' })
  expect(await bant.find({ type: 'Client' })).toBeUndefined()
  expect(JSON.stringify(await yan.drawn({ in: 'cubuk-ac' }))).toContain('▴')
  await yan.pointer({ type: 'up', x: 0, y: 0, button: 'left' })
  expect(await yan.find({ type: 'Client' })).toBeUndefined()
  expect(await bant.find({ type: 'Client' })).toBeDefined()
  expect(ortam.acilan).toEqual([])
  await yan.unmount()
  await bant.unmount()
})

test('çubuk kapalıyken sağ tık menüsünde yedek "Oturumlar çubuğunu göster" var', async ($, on) => {
  await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const menu = await $.ui.mount({ ...MENU, surface: 'desktop' })
  expect(await menu.find({ key: 'cubuk-goster' })).toBeUndefined()
  await bant.resize({ columns: 80, rows: 1 })
  await bant.pointer({ type: 'up', x: 79, y: 0, button: 'left' })
  expect((await menu.find({ key: 'cubuk-goster' }))?.props.label).toBe('Oturumlar çubuğunu göster')
  await menu.press({ key: 'cubuk-goster' })
  expect(await bant.find({ type: 'Client' })).toBeDefined()
  await menu.unmount()
  await bant.unmount()
})

test('satırın tamamı oturumu açan tek kart; başlık büyük, alt bilgi küçük yazı', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  const kart = JSON.stringify((await panel.find({ key: `ac-m:${L_BITTI}` }))?.children)
  expect(kart).toContain('Biten iş')
  expect(kart).toContain('bu@ornek.test')
  expect(kart).toContain('3 test geçti')
  expect((await panel.find({ type: 'Text', text: 'Biten iş' }))?.props.size).toBe('heading')
  expect((await panel.find({ type: 'Text', text: /3 test geçti/ }))?.props.size).toBe('caption')
  await panel.unmount()
  await bant.unmount()
})

test('panelde en üstte arama kutusu; durum simgeleri ve renkli hesap adları listelenir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  const agac = JSON.stringify(await panel.drawn())
  expect(agac.indexOf('"arama"')).toBeGreaterThan(-1)
  expect(agac.indexOf('"arama"')).toBeLessThan(agac.indexOf('Biten iş'))
  // Çalışan önce, sonra son etkinliğe göre
  const durumlar = (await panel.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('durum-')).map(b => b.props.label)
  expect(durumlar).toEqual(['Çalışıyor', 'Tamamlandı', 'Tamamlandı', 'Tamamlanmadı', 'Tamamlandı'])
  const buRengi = (await panel.find({ type: 'Text', text: 'bu@ornek.test' }))?.props.color
  const digerRengi = (await panel.find({ type: 'Text', text: 'Diğer hesap bbbb22' }))?.props.color
  expect(typeof buRengi).toBe('string')
  expect(typeof digerRengi).toBe('string')
  expect(buRengi).not.toBe(digerRengi)
  await panel.unmount()
  await bant.unmount()
})

test('e-posta etiketi tıklanamaz; e-postası bulunamayan hesabın etiketi tıklanabilir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  expect(await panel.find({ key: `hesap-${HESAP_BU}` })).toBeUndefined()
  expect(await panel.find({ type: 'Text', text: 'bu@ornek.test' })).toBeDefined()
  expect((await panel.find({ key: `hesap-${HESAP_DIGER}` }))?.type).toBe('Button')
  await panel.unmount()
  await bant.unmount()
})

test('arama Türkçe harf, büyük-küçük harf ve sözcük sırasından bağımsız süzer', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  await panel.input({ key: 'arama', text: 'IKINCI BASKA', kind: 'change' })
  expect(await panel.find({ type: 'Text', text: 'Başka hesap ikinci' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: 'Başka hesap işi' })).toBeUndefined()
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeUndefined()
  await panel.input({ key: 'arama', text: 'tamamlanmadı', kind: 'change' })
  expect(await panel.find({ type: 'Text', text: 'Başka hesap işi' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeUndefined()
  await panel.input({ key: 'arama', text: 'ORNEK.test', kind: 'change' })
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: 'Başka hesap işi' })).toBeUndefined()
  await panel.input({ key: 'arama', text: 'yokböyleoturum', kind: 'change' })
  expect(await panel.find({ type: 'Text', text: /için oturum bulunamadı/ })).toBeDefined()
  await panel.unmount()
  await bant.unmount()
})

test('simgeye tıklamak durumu sırayla değiştirir; otomatik duruma gelince elle işaret kalkar', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  const etiket = async () => (await panel.find({ key: `durum-m:${L_BITTI}` }))?.props.label
  expect(await etiket()).toBe('Tamamlandı')
  await panel.press({ key: `durum-m:${L_BITTI}` })
  expect(await etiket()).toBe('Tamamlanmadı (elle)')
  expect(await panel.find({ type: 'Text', text: /elle işaretlendi/ })).toBeDefined()
  await panel.press({ key: `durum-m:${L_BITTI}` })
  expect(await etiket()).toBe('Çalışıyor (elle)')
  await panel.press({ key: `durum-m:${L_BITTI}` })
  expect(await etiket()).toBe('Tamamlandı')
  expect(await panel.find({ type: 'Text', text: /elle işaretlendi/ })).toBeUndefined()
  await panel.unmount()
  await bant.unmount()
})

test('e-postası bulunamayan hesaba çift tıklayınca ad verilir; ad o hesabın tüm satırlarında görünür', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  // Tek tıklama düzenlemeyi açmaz
  await panel.press({ key: `hesap-${HESAP_DIGER}` })
  await saat.advance(1000)
  expect(await panel.find({ key: 'hesap-adi' })).toBeUndefined()
  // Çift tıklama açar
  await panel.press({ key: `hesap-${HESAP_DIGER}` })
  await panel.press({ key: `hesap-${HESAP_DIGER}` })
  expect(await panel.find({ type: 'Input', key: 'hesap-adi' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: /için yeni ad/ })).toBeDefined()
  await panel.input({ key: 'hesap-adi', text: 'İş hesabı' })
  expect(await panel.find({ key: 'hesap-adi' })).toBeUndefined()
  expect((await panel.find({ key: `hesap-${HESAP_DIGER}` }))?.text).toBe('İş hesabı')
  // Açıklama satırı + o hesabın iki oturum satırı
  expect((await panel.findAll({ type: 'Text', text: 'İş hesabı' })).length).toBe(3)
  expect(await panel.find({ type: 'Text', text: 'bu@ornek.test' })).toBeDefined()
  await panel.unmount()
  await bant.unmount()
})

test('oturuma tıklamak açar: bu hesap ve diğer hesap masaüstünde, terminal oturumu terminalde', async ($, on) => {
  const ortam = await kur($, on)
  const { bant, panel } = await paneliAc($, ortam.saat)
  const islemler = () => ortam.calistirilan.filter(c => c.argv[0] !== 'tasklist')

  await panel.press({ key: `ac-m:${L_BITTI}` })
  expect(islemler().at(-1)?.argv).toEqual(['rundll32.exe', 'url.dll,FileProtocolHandler', `claude://claude.ai/epitaxy/${L_BITTI}`])

  await panel.press({ key: `ac-m:${L_DIGER1}` })
  expect(islemler().at(-1)?.argv).toEqual([
    'cmd.exe',
    '/c',
    'start',
    'Claude Desktop',
    'cmd.exe',
    '/c',
    `claude --resume ${CLI_DIGER1} --desktop || pause`,
  ])
  expect(islemler().at(-1)?.cwd).toBe(KLASOR)
  expect(ortam.bildirimler.at(-1)).toBe("Başka hesabın oturumu Claude Desktop'ta açılıyor; şu anki hesaba eklenecek.")

  await panel.press({ key: `ac-t:${CLI_T}` })
  expect(islemler().at(-1)?.argv).toEqual(['cmd.exe', '/c', 'start', 'Claude oturumu', 'cmd.exe', '/k', 'claude', '--resume', CLI_T])

  const once = islemler().length
  await panel.press({ key: `ac-m:${L_BU}` })
  expect(islemler().length).toBe(once)
  expect(ortam.bildirimler.at(-1)).toBe('Zaten bu oturumdasınız.')
  await panel.unmount()
  await bant.unmount()
})

test('terminal yüzeyinde simgeler işaret olarak çizilir ve tıklanabilir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat, 'terminal')
  expect((await panel.find({ key: `durum-m:${L_BITTI}` }))?.text).toBe('✔')
  expect((await panel.find({ key: `durum-m:${L_DIGER1}` }))?.text).toBe('⌛')
  expect((await panel.find({ key: `durum-m:${L_BU}` }))?.text).toBe('↻')
  expect(await panel.find({ type: 'Svg' })).toBeUndefined()
  await panel.unmount()
  await bant.unmount()
})

test('okunamayan klasör kırmızı hata satırı verir, kalan oturumlar listelenir', async ($, on) => {
  const { saat } = await kur($, on, { reddedilenKlasor: D })
  const { bant, panel } = await paneliAc($, saat)
  const hata = await panel.find({ type: 'Text', text: /Masaüstü oturum kayıtları okunamadı/ })
  expect(hata?.props.color).toBe('error')
  expect(await panel.find({ type: 'Text', text: 'Testleri çalıştır' })).toBeDefined()
  await panel.unmount()
  await bant.unmount()
})

// ---------------------------------------------------------------- dil

test('Claude İngilizceyse sabit yazılar İngilizce; oturum adları ve uygulamanın özetleri çevrilmez', async ($, on) => {
  const ortam = await kur($, on, { masaustu: { locale: 'en-US' } })
  const { bant, panel } = await paneliAc($, ortam.saat)
  expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).toContain('Sessions')
  expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).not.toContain('Oturumlar')
  expect(ortam.basliklar.at(-1)).toBe('Sessions')
  const durumlar = (await panel.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('durum-')).map(b => b.props.label)
  expect(durumlar).toEqual(['Running', 'Finished', 'Finished', 'Not finished', 'Finished'])
  expect((await panel.find({ key: 'filtre-tumu' }))?.props.label).toBe('All 5')
  expect((await panel.find({ key: 'yenile' }))?.props.label).toBe('Refresh')
  expect(await panel.find({ type: 'Text', text: 'Accounts:' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: 'Other account bbbb22' })).toBeDefined()
  // Oturum adları ve uygulamanın yazdığı özet olduğu gibi; eklentinin nedeni İngilizce
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: /3 test geçti/ })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: /Running now/ })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: /Şu an çalışıyor/ })).toBeUndefined()
  // İngilizce durum sözcükleriyle aranır
  await panel.input({ key: 'arama', text: 'completed', kind: 'change' })
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: 'Başka hesap işi' })).toBeUndefined()
  await panel.input({ key: 'arama', text: 'yokböyleoturum', kind: 'change' })
  expect(await panel.find({ type: 'Text', text: 'No sessions found for "yokböyleoturum".' })).toBeDefined()
  await panel.input({ key: 'arama', text: '', kind: 'change' })
  await panel.press({ key: `ac-m:${L_BU}` })
  expect(ortam.bildirimler.at(-1)).toBe('You are already in this session.')
  await panel.unmount()
  await bant.unmount()
})

test('uygulamanın dili değişince yazılar "Yenile"de yeni dile geçer, açık panelin başlığı da değişir', async ($, on) => {
  const ortam = await kur($, on)
  const { bant, panel } = await paneliAc($, ortam.saat)
  expect((await panel.find({ key: 'yenile' }))?.props.label).toBe('Yenile')
  ortam.dil.masaustu = { locale: 'de-DE' }
  await panel.press({ key: 'yenile' })
  await ortam.saat.settle()
  expect((await panel.find({ key: 'yenile' }))?.props.label).toBe('Aktualisieren')
  expect((await panel.find({ key: `durum-m:${L_BITTI}` }))?.props.label).toBe('Abgeschlossen')
  expect(await panel.find({ type: 'Text', text: /Läuft gerade/ })).toBeDefined()
  expect(ortam.basliklar.at(-1)).toBe('Sitzungen')
  expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).toContain('Sitzungen')
  await panel.unmount()
  await bant.unmount()
})

/** Çubuğu çizip yazısını döndürür. */
async function cubukYazisi($: Engine): Promise<string> {
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const cizim = JSON.stringify(await bant.drawn({ in: 'cubuk' }))
  await bant.unmount()
  return cizim
}

/** Oturumu yeniden başlatır: dil kaynakları baştan okunur. */
async function yenidenBaslat($: Engine): Promise<void> {
  await $.session.start({ cwd: KLASOR, surface: 'desktop', isInteractive: true })
}

test('Claude Desktop kuruluysa onun dili: Ayarlar\'da seçilmemişse sistem dillerinden, uygulamanın kuralıyla', async ($, on) => {
  // Türkçe Windows, dil seçilmemiş: uygulama Türkçeyi kendiliğinden seçmez, İngilizce açılır
  const ortam = await kur($, on, { masaustu: {}, sistemDilleri: ['tr', 'en-US'] })
  expect(await cubukYazisi($)).toContain('Sessions')
  expect(ortam.calistirilan.some(c => c.argv[0] === 'reg' && c.argv.includes('Languages'))).toBe(true)
  // Avusturya Almancası: uygulama de-DE'yi seçer
  ortam.dil.sistemDilleri = ['de-AT', 'en-US']
  await yenidenBaslat($)
  expect(await cubukYazisi($)).toContain('Sitzungen')
  // Ayarlar'da Türkçe seçilmişse sistem dillerine bakılmaz
  ortam.dil.masaustu = { locale: 'tr' }
  ortam.dil.sistemDilleri = ['ja-JP']
  await yenidenBaslat($)
  expect(await cubukYazisi($)).toContain('Oturumlar')
})

test('Claude Desktop\'ta seçilen dil sözlükte yoksa İngilizce (Claude Code ayarı ve LANG uygulamanın dilini değiştirmez)', async ($, on) => {
  await kur($, on, { masaustu: { locale: 'am' }, dilAyari: 'japanese', ortamDegiskenleri: { LANG: 'de_DE.UTF-8' } })
  expect(await cubukYazisi($)).toContain('Sessions')
})

test('Claude Desktop yoksa sırayla Claude Code ayarı, LANG, sistem dilleri; hiçbiri yoksa İngilizce', async ($, on) => {
  const ortam = await kur($, on, { masaustu: null, dilAyari: 'japanese', ortamDegiskenleri: { LANG: 'de_DE.UTF-8' }, sistemDilleri: ['tr-TR'] })
  expect(await cubukYazisi($)).toContain('セッション')
  ortam.dil.sistemDilleri = []
  await yenidenBaslat($)
  expect(await cubukYazisi($)).toContain('セッション')
})

test('Claude Desktop ve Claude Code ayarı yoksa LANG okunur', async ($, on) => {
  await kur($, on, { masaustu: null, ortamDegiskenleri: { LANG: 'de_DE.UTF-8' } })
  expect(await cubukYazisi($)).toContain('Sitzungen')
})

test('Claude Desktop, Claude Code ayarı ve LANG yoksa sistem dillerinden sözlükte olan ilki; o da yoksa İngilizce', async ($, on) => {
  const ortam = await kur($, on, { masaustu: null, sistemDilleri: ['tr-TR', 'en-US'] })
  expect(await cubukYazisi($)).toContain('Oturumlar')
  ortam.dil.sistemDilleri = []
  await yenidenBaslat($)
  expect(await cubukYazisi($)).toContain('Sessions')
})

test('yazının tıklanınca sayıldığı genişlik dile göre: geniş harfli Japonca yazıda daha uzun', async ($, on) => {
  const ortam = await kur($, on, { masaustu: { locale: 'ja-JP' } })
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  await bant.resize({ columns: 80, rows: 1 })
  // "セッション": 5 geniş harf = 10 sütun (+3): 12. sütun hâlâ yazının parçası
  await bant.pointer({ type: 'up', x: 12, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  expect(ortam.basliklar.at(-1)).toBe('セッション')
  await bant.unmount()
})

test('Türkçede yazının sağındaki boşluğa basmak paneli açmaz', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  await bant.resize({ columns: 80, rows: 1 })
  // "Oturumlar": 9 sütun (+3): 12. sütun boşluk
  await bant.pointer({ type: 'up', x: 12, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan).toEqual([])
  await bant.unmount()
})

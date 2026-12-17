// Araç çubuğu ve Oturumlar panelinin testleri: sahte bir Windows dosya ağacıyla tarama, çizim ve
// tıklamalar (açılıp kapanan düğme, arama, elle durum, hesap adı, oturum açma) terminal ve masaüstünde.

import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { FsEntry, On } from 'claude-code'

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
  kapanan: string[]
}

/** Sahte Windows ortamı: dosya ağacı, ortam değişkenleri, saat, depo, süreç, panel ve bildirimler. */
function ortamKur(on: On, reddedilenKlasor?: string): Kayitlar & { saat: ReturnType<typeof mock.clock> } {
  const kayitlar: Kayitlar = { calistirilan: [], bildirimler: [], acilan: [], kapanan: [] }
  const saat = mock.clock(on, { now: T })
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\ev', APPDATA: 'C:\\ev\\AppData\\Roaming' })
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'windows' } }))
  on('session.root', () => ({ value: KLASOR }))
  on('session.id', () => ({ value: BU_CLI }))
  on('ui.open', (_, e) => {
    kayitlar.acilan.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    kayitlar.kapanan.push(e.id)
    return { value: undefined }
  })
  on('process.run', (_, e) => {
    kayitlar.calistirilan.push({ argv: e.argv, cwd: e.init?.cwd })
    const stdout = e.argv[0] === 'tasklist' ? '"claude.exe","100","Console","1","1 K"\r\n' : ''
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('ui.toast', (_, e) => {
    kayitlar.bildirimler.push(e.text)
    return { value: undefined }
  })
  on('fs.exists', () => ({ value: true }))
  on('fs.list', (_, e) => {
    const klasor = duzYol(e.path).replace(/\/+$/, '')
    if (reddedilenKlasor && klasor === reddedilenKlasor) throw new Error('EACCES: erişim reddedildi')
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
    const metin = DOSYALAR[duzYol(e.path)]
    if (metin === undefined) throw new Error(`ENOENT: ${e.path}`)
    return { value: e.offset === undefined ? metin : metin.slice(e.offset, e.offset + (e.length ?? metin.length)) }
  })
  return { ...kayitlar, saat }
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
  const ortam = ortamKur(on)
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
    expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).toContain('claude')
    await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
    expect(ortam.kapanan.at(-1)).toBe('oturumlar')
    await bant.unmount()
  }
})

test('▾ çubuğu tamamen kapatır; istem kutusunun sağında yalnız ▴ kalır, ona basınca çubuk geri gelir', async ($, on) => {
  const ortam = ortamKur(on)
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
  ortamKur(on)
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
  const { saat } = ortamKur(on)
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
  const { saat } = ortamKur(on)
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
  const { saat } = ortamKur(on)
  const { bant, panel } = await paneliAc($, saat)
  expect(await panel.find({ key: `hesap-${HESAP_BU}` })).toBeUndefined()
  expect(await panel.find({ type: 'Text', text: 'bu@ornek.test' })).toBeDefined()
  expect((await panel.find({ key: `hesap-${HESAP_DIGER}` }))?.type).toBe('Button')
  await panel.unmount()
  await bant.unmount()
})

test('arama Türkçe harf, büyük-küçük harf ve sözcük sırasından bağımsız süzer', async ($, on) => {
  const { saat } = ortamKur(on)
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
  const { saat } = ortamKur(on)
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
  const { saat } = ortamKur(on)
  const { bant, panel } = await paneliAc($, saat)
  // Tek tıklama düzenlemeyi açmaz
  await panel.press({ key: `hesap-${HESAP_DIGER}` })
  await saat.advance(1000)
  expect(await panel.find({ key: 'hesap-adi' })).toBeUndefined()
  // Çift tıklama açar
  await panel.press({ key: `hesap-${HESAP_DIGER}` })
  await panel.press({ key: `hesap-${HESAP_DIGER}` })
  expect(await panel.find({ type: 'Input', key: 'hesap-adi' })).toBeDefined()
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
  const ortam = ortamKur(on)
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
  const { saat } = ortamKur(on)
  const { bant, panel } = await paneliAc($, saat, 'terminal')
  expect((await panel.find({ key: `durum-m:${L_BITTI}` }))?.text).toBe('✔')
  expect((await panel.find({ key: `durum-m:${L_DIGER1}` }))?.text).toBe('⌛')
  expect((await panel.find({ key: `durum-m:${L_BU}` }))?.text).toBe('↻')
  expect(await panel.find({ type: 'Svg' })).toBeUndefined()
  await panel.unmount()
  await bant.unmount()
})

test('okunamayan klasör kırmızı hata satırı verir, kalan oturumlar listelenir', async ($, on) => {
  const { saat } = ortamKur(on, D)
  const { bant, panel } = await paneliAc($, saat)
  const hata = await panel.find({ type: 'Text', text: /Masaüstü oturum kayıtları okunamadı/ })
  expect(hata?.props.color).toBe('error')
  expect(await panel.find({ type: 'Text', text: 'Testleri çalıştır' })).toBeDefined()
  await panel.unmount()
  await bant.unmount()
})

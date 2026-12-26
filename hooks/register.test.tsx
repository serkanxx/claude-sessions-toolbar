// Araç çubuğu ve Oturumlar panelinin testleri: sahte bir Windows dosya ağacıyla tarama, çizim ve
// tıklamalar (açılıp kapanan düğme, sayaç, arama, elle durum, hesap adı, oturum açma, sabitle / not /
// gizle, gruplama) terminal ve masaüstünde; durum satırı, bildirim, takılma, çakışma, `/oturumlar`;
// sabit yazıların Claude'un arayüz diline göre seçilmesi.

import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { ConfigRow, FsEntry, On, RenderSurface } from 'claude-code'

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
const DK = 60_000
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
const L_ESKI = 'local_77777777-7777-4777-8777-777777777777'
const CLI_ESKI = '77777777-0000-4000-8000-000000000007'
/** Claude Desktop'ın veri klasörü kuruluma göre üç yerden birinde; testlerin çoğu ilkini kullanır. */
const MASAUSTU = '/ev/AppData/Roaming/Claude'
const MASAUSTU_PAKET = '/ev/AppData/Local/Packages/Claude_abc123/LocalCache/Roaming/Claude'
const MASAUSTU_YENI = '/ev/AppData/Local/Claude-Data/claude_abc123'
const D = `${MASAUSTU}/claude-code-sessions`
/** Claude Desktop'ın ayar dosyası: arayüz dili `locale` burada (gerçeğinde yanında başka alanlar da var). */
const MASAUSTU_AYARLARI = `${MASAUSTU}/config.json`
const TERMINAL_CANLI = '/ev/.claude/sessions/200.json'
const KLASOR = 'C:\\p\\proje'
const ORTAK_DOSYA = 'C:\\p\\proje\\src\\ortak.ts'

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

/** Asistanın bir dosyayı düzenlediği transkript satırı. */
function duzenlemeSatiri(dosya: string, zaman: number): string {
  return j({
    type: 'assistant',
    timestamp: new Date(zaman).toISOString(),
    message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Edit', input: { file_path: dosya } }] },
  })
}

const TERMINAL_TRANSKRIPT = [
  j({ type: 'session-owner', accountUuid: HESAP_BU, via: 'login' }),
  j({ type: 'user', entrypoint: 'cli', cwd: KLASOR, message: { role: 'user', content: 'Testleri çalıştır' } }),
  j({ type: 'assistant', entrypoint: 'cli', message: { role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Testler geçti.' }] } }),
  '',
].join('\n')

/** Ortak ağaç; masaüstü oturum kayıtları `masaustu` veri klasöründe. */
function temelDosyalar(masaustu: string): Record<string, string> {
  const kayitlar = `${masaustu}/claude-code-sessions`
  return {
    '/ev/.claude/sessions/100.json': j({ pid: 100, sessionId: BU_CLI, cwd: KLASOR, entrypoint: 'claude-desktop', hostSessionId: L_BU, status: 'busy', name: 'Bu oturum', updatedAt: T }),
    [`${kayitlar}/${HESAP_BU}/org1/${L_BU}.json`]: kayit(L_BU, BU_CLI, 'Bu oturum', T - 1000),
    [`${kayitlar}/${HESAP_BU}/org1/${L_BITTI}.json`]: kayit(L_BITTI, CLI_BITTI, 'Biten iş', T - 2000, ozet('completed', 'u1', '3 test geçti')),
    [`${kayitlar}/${HESAP_DIGER}/org2/${L_DIGER1}.json`]: kayit(L_DIGER1, CLI_DIGER1, 'Başka hesap işi', T - 3000, ozet('blocked', 'u2', 'push bekliyor', 'Push edeyim mi?')),
    [`${kayitlar}/${HESAP_DIGER}/org2/${L_DIGER2}.json`]: kayit(L_DIGER2, CLI_DIGER2, 'Başka hesap ikinci', T - 4000, ozet('completed', 'u3')),
    '/ev/.claude.json': j({ oauthAccount: { accountUuid: HESAP_BU, emailAddress: 'bu@ornek.test', displayName: 'Bu Kişi' }, mcpServers: {} }),
    [`/ev/.claude/projects/C--p-proje/${CLI_T}.jsonl`]: TERMINAL_TRANSKRIPT,
  }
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
  /** Durum satırına yazılanlar (undefined: temizlendi). */
  durumSatirlari: (string | undefined)[]
  /** Yerel bildirimler: başlık ve metin. */
  yerelBildirimler: { metin: string; baslik?: string; anahtar?: string }[]
  sesler: string[]
  komutlar: { name: string; description?: string }[]
  /** Eklentinin çağırdığı MCP araçları (uygulamanın görünüm aracı dahil). */
  mcpCagrilari: { server: string; tool: string; args: Record<string, unknown> }[]
}

/** Dil kaynakları: değiştirilebilir, sonraki dil okuması yeni değeri görür. */
type DilKaynaklari = {
  /** %APPDATA%\Claude\config.json: `locale` Ayarlar'da seçilen dil; null: dosya orada yok. */
  masaustu: { locale?: string } | null
  /** Windows'un tercih edilen dil listesi (`reg query … User Profile /v Languages`). */
  sistemDilleri: string[]
}

type Secenekler = {
  reddedilenKlasor?: string
  masaustu?: { locale?: string } | null
  /** Masaüstü oturum kayıtlarının bulunduğu veri klasörü; varsayılan %APPDATA%\Claude. */
  masaustuYeri?: string
  /** Ağaca eklenen dosyalar: yol → metin. */
  ekDosyalar?: Record<string, string>
  /** Dosyaların değişim zamanı: yol → epoch ms; verilmeyende sabit. */
  zamanlar?: Record<string, number>
  sistemDilleri?: string[]
  /** Claude Code'un `language` ayarı (/config satırı). */
  dilAyari?: string
  ortamDegiskenleri?: Record<string, string>
  /** Depoda baştan duranlar (önceki oturumların kalıcı tercihleri). */
  depo?: Record<string, unknown>
  /** Oturumun çizildiği yüzeyler (`$.session.surfaces()`); varsayılan masaüstü. */
  yuzeyler?: RenderSurface[]
}

/** Sahte Windows ortamı: dosya ağacı, ortam değişkenleri, saat, depo, süreç, panel, bildirimler ve ses. */
function ortamKur(on: On, secenek: Secenekler = {}) {
  const kayitlar: Kayitlar = {
    calistirilan: [],
    bildirimler: [],
    acilan: [],
    basliklar: [],
    kapanan: [],
    durumSatirlari: [],
    yerelBildirimler: [],
    sesler: [],
    komutlar: [],
    mcpCagrilari: [],
  }
  const dil: DilKaynaklari = {
    masaustu: secenek.masaustu === undefined ? { locale: 'tr' } : secenek.masaustu,
    sistemDilleri: secenek.sistemDilleri ?? ['tr', 'en-US'],
  }
  /** Değiştirilebilir dosya ağacı ve `git status` çıktısı. */
  const dosyalar = { ...temelDosyalar(secenek.masaustuYeri ?? MASAUSTU), ...secenek.ekDosyalar }
  const zamanlar = { ...secenek.zamanlar }
  const agac = (): Record<string, string> =>
    dil.masaustu === null
      ? dosyalar
      : { ...dosyalar, [MASAUSTU_AYARLARI]: j({ ...dil.masaustu, 'oauth:tokenCache': 'okunmamali', userThemeMode: 'system' }) }
  const git = { cikti: '' }
  const saat = mock.clock(on, { now: T })
  mock.store(on, secenek.depo)
  mock.env(on, {
    USERPROFILE: 'C:\\ev',
    APPDATA: 'C:\\ev\\AppData\\Roaming',
    LOCALAPPDATA: 'C:\\ev\\AppData\\Local',
    ...secenek.ortamDegiskenleri,
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'windows' } }))
  on('session.root', () => ({ value: KLASOR }))
  on('session.id', () => ({ value: BU_CLI }))
  on('session.surfaces', () => ({ value: secenek.yuzeyler ?? ['desktop'] }))
  on('command.register', (_, e) => {
    kayitlar.komutlar.push({ name: e.name, description: e.description })
    return { value: { command: e.name } }
  })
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
  on('ui.status', (_, e) => {
    kayitlar.durumSatirlari.push(e.text)
    return { value: undefined }
  })
  on('mcp.call', (_, e) => {
    kayitlar.mcpCagrilari.push({ server: e.server, tool: e.tool, args: e.args })
    return { value: { content: [], isError: false } }
  })
  on('ui.notify', (_, e) => {
    kayitlar.yerelBildirimler.push({ metin: e.text, baslik: e.title, anahtar: e.key })
    return { value: { isSent: true, channel: 'client' } }
  })
  on('audio.play', (_, e) => {
    const klip = e.clip as { asset?: string }
    kayitlar.sesler.push(klip.asset ?? '')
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
    if (e.argv[0] === 'git') return yanit(0, git.cikti)
    return yanit(0, e.argv[0] === 'tasklist' ? '"claude.exe","100","Console","1","1 K"\r\n"claude.exe","200","Console","1","1 K"\r\n"claude.exe","300","Console","1","1 K"\r\n' : '')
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
    for (const [yol, metin] of Object.entries(agac())) {
      if (!yol.startsWith(onek)) continue
      const kalan = yol.slice(onek.length)
      const ad = kalan.split('/')[0] ?? ''
      girdiler.set(
        ad,
        kalan.includes('/')
          ? { name: ad, kind: 'dir', size: 0, mtimeMs: 0, isLink: false }
          : { name: ad, kind: 'file', size: metin.length, mtimeMs: zamanlar[yol] ?? T - 500 + metin.length, isLink: false },
      )
    }
    // Olmayan klasör gerçek motorda da hatadır
    if (girdiler.size === 0) throw new Error(`ENOENT: ${e.path}`)
    return { value: [...girdiler.values()] }
  })
  on('fs.read', (_, e) => {
    const metin = agac()[duzYol(e.path)]
    if (metin === undefined) throw new Error(`ENOENT: ${e.path}`)
    return { value: e.offset === undefined ? metin : metin.slice(e.offset, e.offset + (e.length ?? metin.length)) }
  })
  return { ...kayitlar, saat, dil, dosyalar, zamanlar, git }
}

/** Terminal oturumunu (CLI_T) çalışır gösterir: kaydı `~/.claude/sessions` altında. */
function terminalCalisiyor(dosyalar: Record<string, string>, durum: 'busy' | 'idle' | 'waiting', zaman = T): void {
  dosyalar[TERMINAL_CANLI] = j({ pid: 200, sessionId: CLI_T, cwd: KLASOR, entrypoint: 'cli', status: durum, name: '', updatedAt: zaman, statusUpdatedAt: zaman })
}

/** Başka bir masaüstü oturumunu (Biten iş) çalışır gösterir. */
function masaustuCalisiyor(dosyalar: Record<string, string>, durum: 'busy' | 'idle' | 'waiting', zaman = T): void {
  dosyalar['/ev/.claude/sessions/300.json'] = j({ pid: 300, sessionId: CLI_BITTI, cwd: KLASOR, entrypoint: 'claude-desktop', hostSessionId: L_BITTI, status: durum, name: '', updatedAt: zaman, statusUpdatedAt: zaman })
}

/** Ortamı kurar ve oturumu başlatır (dil oturum başında bulunur; tarama ve izleme başlar). */
async function kur($: Engine, on: On, secenek: Secenekler = {}) {
  const ortam = ortamKur(on, secenek)
  await $.session.start({ cwd: KLASOR, surface: 'desktop', isInteractive: true })
  return ortam
}

/** Araç çubuğundaki düğmeye basıp paneli açar (masaüstünde düğme, terminalde yazı), taramayı bitirir ve paneli çizer. */
async function paneliAc(
  $: Engine,
  saat: ReturnType<typeof mock.clock>,
  surface: 'terminal' | 'desktop' = 'desktop',
) {
  const bant = await $.ui.mount({ ...BANT, surface })
  if (surface === 'desktop') {
    await bant.press({ key: 'cubuk-oturumlar' })
  } else {
    await bant.resize({ columns: 80, rows: 1 })
    await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
  }
  await saat.settle()
  const panel = await $.ui.mount({ ...PANEL, surface })
  return { bant, panel }
}

/** Panelde görünen oturumların (kart düğmeleri) sırası. */
async function kartlar(panel: Awaited<ReturnType<typeof paneliAc>>['panel']): Promise<string[]> {
  return (await panel.findAll({ type: 'Button' })).map(b => b.key ?? '').filter(k => k.startsWith('ac-'))
}

const YAN = {
  plugin: 'arac-cubugu',
  component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 5, floatColumns: 40, isWorking: false, view: {} },
} as const

const MENU = { plugin: 'arac-cubugu', component: 'ContextMenu', props: {} } as const

/** İstem kutusunun altındaki satırın sağı (uygulamanın mod etiketleri). */
const ALT = { plugin: 'arac-cubugu', component: 'SessionMode', props: { modes: [] } } as const

/**
 * Durum yazısı (uygulamanın alt satırı kullanılmıyor) yalnız çubuk kapalıyken masaüstü alt satırındaki ▴
 * düğmesinin adında: çubuğu kapatıp adı okur, sonra geri açar.
 */
async function kapaliCipAdi($: Engine): Promise<unknown> {
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const alt = await $.ui.mount({ ...ALT, surface: 'desktop' })
  await bant.press({ key: 'cubuk-ok' })
  const ad = (await alt.find({ key: 'cubuk-ac' }))?.props.label
  await alt.press({ key: 'cubuk-ac' })
  await alt.unmount()
  await bant.unmount()
  return ad
}

test('masaüstünde çubuk: tek alçak "Oturumlar" düğmesi, aç-kapa anahtarı içinde; paneli açar/kapatır, açıkken vurgulu', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  expect(await bant.find({ type: 'Client' })).toBeUndefined()
  // Anahtar ayrı düğme değil (üzerine gelince oynuyordu): düğmenin içinde, durumunu adıyla söyler
  expect(await bant.find({ key: 'cubuk-anahtar' })).toBeUndefined()
  const dugmeler = (await bant.findAll({ type: 'Button' })).map(b => b.key)
  expect(dugmeler).toEqual(['cubuk-oturumlar', 'cubuk-ok'])
  const anahtar = async () => JSON.stringify((await bant.find({ key: 'cubuk-oturumlar' }))?.children)
  expect(await anahtar()).toContain('"alt":"Panel kapalı"')
  const cizim = JSON.stringify(await bant.drawn())
  expect(cizim).toContain('Oturumlar')
  expect(cizim.indexOf('▾')).toBeGreaterThan(cizim.indexOf('Oturumlar'))
  // Çerçevesiz (çerçeve yükseklik ekliyor), dikey iç boşluk yok
  expect(cizim).not.toContain('"borderStyle"')
  expect(cizim).toContain('"paddingY":0')
  await bant.press({ key: 'cubuk-oturumlar' })
  await ortam.saat.settle()
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  expect(ortam.basliklar.at(-1)).toBe('Oturumlar')
  expect(await anahtar()).toContain('"alt":"Panel açık"')
  // Açıkken de turuncu zemin ve turuncu yazı yok (yazı temanın rengi: açık temada siyah); durumu anahtar gösterir
  expect(await anahtar()).not.toContain('rgba(215,119,87')
  expect((await bant.find({ type: 'Text', text: 'Oturumlar' }))?.props.color).toBeUndefined()
  // Değiştiği an topuz kayarak çizilir; sonra durağan
  expect(await anahtar()).toContain('animate')
  await ortam.saat.advance(1000)
  await bant.redraw()
  expect(await anahtar()).not.toContain('animate')
  await bant.press({ key: 'cubuk-oturumlar' })
  expect(ortam.kapanan.at(-1)).toBe('oturumlar')
  expect(await anahtar()).toContain('"alt":"Panel kapalı"')
  await bant.unmount()
})

test('terminalde çubuk tek satırlık yazı: basınca ters renk; yazı paneli açar/kapatır; anahtar duruma göre', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'terminal' })
  expect(await bant.find({ type: 'Button' })).toBeUndefined()
  const cizim = JSON.stringify(await bant.drawn({ in: 'cubuk' }))
  expect(cizim).toContain('Oturumlar')
  expect(cizim).toContain('(○  )')
  expect(cizim.indexOf('▾')).toBeGreaterThan(cizim.indexOf('Oturumlar'))
  await bant.resize({ columns: 80, rows: 1 })
  await bant.pointer({ type: 'down', x: 2, y: 0, button: 'left' })
  expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).toContain('"inverse":true')
  await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  const acikCizim = JSON.stringify(await bant.drawn({ in: 'cubuk' }))
  expect(acikCizim).toContain('claude')
  expect(acikCizim).toContain('(  ●)')
  expect(acikCizim).not.toContain('"inverse":true')
  await bant.pointer({ type: 'up', x: 2, y: 0, button: 'left' })
  expect(ortam.kapanan.at(-1)).toBe('oturumlar')
  await bant.unmount()
})

test('masaüstünde sembolün üzerine gelince anlamı hapın yanında belirir: sembol düğmede, açıklama dışında', async ($, on) => {
  const ortam = await kur($, on)
  await ortam.saat.settle()
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  // Sembol düğmenin içinde, yalnız `scope` ile işaretli (motor düğme içinde açılan kutuyu reddediyor)
  const dugme = JSON.stringify((await bant.find({ key: 'cubuk-oturumlar' }))?.children)
  expect(dugme).toContain('"scope":"oturumlar-ipucu-calisan"')
  expect(dugme).toContain('"scope":"oturumlar-ipucu-anahtar"')
  expect(dugme).not.toContain('"display"')
  expect(dugme).not.toContain('oturum çalışıyor')
  // Açıklama düğmenin dışında, gizli; aynı gruptaki sembolün üzerine gelince görünür
  const agac = JSON.stringify(await bant.drawn())
  expect(agac).toContain('"hover":{"scope":"oturumlar-ipucu-calisan","display":"flex"}')
  expect(await bant.find({ type: 'Text', text: '1 oturum çalışıyor' })).toBeDefined()
  expect(await bant.find({ type: 'Text', text: 'Panel kapalı: tıklayınca açılır' })).toBeDefined()
  // Sayaç olmayan sembolün açıklaması da yok
  expect(await bant.find({ type: 'Text', text: /takıldı \(uzun/ })).toBeUndefined()
  await bant.unmount()
})

test('masaüstünde anahtar kapanınca panel kapanır ve yan panelin tamamı gizlenir; açınca panel geri gelir', async ($, on) => {
  const ortam = await kur($, on)
  await ortam.saat.settle()
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  await bant.press({ key: 'cubuk-oturumlar' })
  expect(ortam.acilan).toEqual(['oturumlar'])
  // Açarken uygulamanın görünüm aracı çağrılmaz (uygulama yan paneli kendisi açar)
  expect(ortam.mcpCagrilari).toEqual([])
  await bant.press({ key: 'cubuk-oturumlar' })
  expect(ortam.kapanan).toEqual(['oturumlar'])
  expect(ortam.mcpCagrilari).toEqual([{ server: 'ccd_view', tool: 'close_pane', args: { pane: 'all' } }])
  // Yeniden açınca panel gelir; yan panel için ek çağrı yok
  await bant.press({ key: 'cubuk-oturumlar' })
  expect(ortam.acilan).toEqual(['oturumlar', 'oturumlar'])
  expect(ortam.mcpCagrilari.length).toBe(1)
  await bant.unmount()
})

test('terminal oturumunda anahtar kapanınca yalnız panel kapanır; uygulamanın görünüm aracı çağrılmaz', async ($, on) => {
  const ortam = await kur($, on, { yuzeyler: ['terminal'] })
  const { bant, panel } = await paneliAc($, ortam.saat, 'terminal')
  await panel.unmount()
  await $.command.run({ command: 'oturumlar', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(ortam.kapanan).toEqual(['oturumlar'])
  expect(ortam.mcpCagrilari).toEqual([])
  await bant.unmount()
})

test('masaüstünde ▾ çubuğu tamamen kapatır: bant hiç çizilmez, alt satırda yalnız renkli ▴ kalır; masaüstünde Client yok', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const yan = await $.ui.mount({ ...YAN, surface: 'desktop' })
  const alt = await $.ui.mount({ ...ALT, surface: 'desktop' })
  await ortam.saat.settle()
  expect(await yan.find({ type: 'Client' })).toBeUndefined()
  expect(await alt.find({ key: 'cubuk-ac' })).toBeUndefined()
  await bant.press({ key: 'cubuk-ok' })
  // Bant boş: hiçbir şey çizilmez
  expect(await bant.find({ type: 'Button' })).toBeUndefined()
  expect(JSON.stringify(await bant.drawn())).not.toContain('Oturumlar')
  // Alt satırda (uygulamanın mod etiketlerinin yanında) ▴ ve durum yazısı tek düğme: uygulama orada düğmenin
  // yalnız adını yazıyor; yazının neresine basılırsa çubuk açılır. Uygulamanın (tıklanmayan) durum satırı boş.
  const ok = await alt.find({ key: 'cubuk-ac' })
  expect(ok?.props.label).toBe('▴ Oturumlar: 1 çalışıyor')
  expect(ok?.props.variant).toBe('primary')
  expect(ok?.props.plain).toBeUndefined()
  expect(await alt.find({ type: 'Client' })).toBeUndefined()
  expect(await yan.find({ type: 'Client' })).toBeUndefined()
  await alt.press({ key: 'cubuk-ac' })
  expect(await alt.find({ key: 'cubuk-ac' })).toBeUndefined()
  expect(await bant.find({ key: 'cubuk-oturumlar' })).toBeDefined()
  // Uygulamanın alt satırına hiç yazı gitmez (önüne "arac-cubugu" ekleniyordu; 17 Ara kararı)
  expect(ortam.durumSatirlari.filter(Boolean)).toEqual([])
  expect(ortam.acilan).toEqual([])
  await alt.unmount()
  await yan.unmount()
  await bant.unmount()
})

test('terminalde ▾ çubuğu tamamen kapatır; istem kutusunun sağında yalnız ▴ kalır, ona basınca çubuk geri gelir', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'terminal' })
  const yan = await $.ui.mount({ ...YAN, surface: 'terminal' })
  expect(await yan.find({ type: 'Client' })).toBeUndefined()
  await bant.resize({ columns: 80, rows: 1 })
  await bant.pointer({ type: 'up', x: 79, y: 0, button: 'left' })
  expect(await bant.find({ type: 'Client' })).toBeUndefined()
  expect(JSON.stringify(await bant.drawn())).not.toContain('▴')
  expect(JSON.stringify(await yan.drawn({ in: 'cubuk-ac' }))).toContain('▴')
  await yan.pointer({ type: 'up', x: 0, y: 0, button: 'left' })
  expect(await yan.find({ type: 'Client' })).toBeUndefined()
  expect(JSON.stringify(await bant.drawn({ in: 'cubuk' }))).toContain('Oturumlar')
  expect(ortam.acilan).toEqual([])
  await yan.unmount()
  await bant.unmount()
})

test('çubuk kapalıyken sağ tık menüsünde yedek "Oturumlar çubuğunu göster" var', async ($, on) => {
  await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const menu = await $.ui.mount({ ...MENU, surface: 'desktop' })
  expect(await menu.find({ key: 'cubuk-goster' })).toBeUndefined()
  await bant.press({ key: 'cubuk-ok' })
  expect((await menu.find({ key: 'cubuk-goster' }))?.props.label).toBe('Oturumlar çubuğunu göster')
  await menu.press({ key: 'cubuk-goster' })
  expect(await bant.find({ key: 'cubuk-oturumlar' })).toBeDefined()
  await menu.unmount()
  await bant.unmount()
})

test('çubukta sayaç: çalışan ve tamamlanmayan; terminalde yazı, sayaç ve anahtar birlikte tıklanır', async ($, on) => {
  const ortam = await kur($, on)
  await ortam.saat.settle()
  const masaustu = await $.ui.mount({ ...BANT, surface: 'desktop' })
  expect((await masaustu.find({ key: 'cubuk-oturumlar' }))?.props.label).toBe('Oturumlar ↻1 ⌛1')
  const cizim = JSON.stringify(await masaustu.drawn())
  expect(cizim).toContain('↻1')
  expect(cizim).toContain('⌛1')
  expect(cizim).not.toContain('⚠')
  await masaustu.unmount()
  const bant = await $.ui.mount({ ...BANT, surface: 'terminal' })
  await bant.resize({ columns: 80, rows: 1 })
  // "Oturumlar  ↻1  ⌛1  (○  )" = 25 sütun (⌛ iki sütun) + 3: 27. sütun tıklama alanında, 30. değil
  await bant.pointer({ type: 'up', x: 30, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan).toEqual([])
  await bant.pointer({ type: 'up', x: 27, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  await bant.unmount()
})
test('satırın tamamı oturumu açan tek kart; başlık büyük, alt bilgi küçük yazı', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  const kart = JSON.stringify((await panel.find({ key: `ac-m:${L_BITTI}` }))?.children)
  expect(kart).toContain('Biten iş')
  // Hesap e-postası satırda yalnız @ öncesiyle
  expect(kart).toContain('"bu"')
  expect(kart).not.toContain('ornek.test')
  expect(kart).toContain('3 test geçti')
  // "title" aşırı büyük bulundu (17 Ara): bir boy küçük
  expect((await panel.find({ type: 'Text', text: 'Biten iş' }))?.props.size).toBe('heading')
  // Satır işlemleri masaüstünde iç boşluksuz kart: birbirine yakın, az yer kaplar
  for (const anahtar of [`sabit-m:${L_BITTI}`, `not-ac-m:${L_BITTI}`, `gizle-m:${L_BITTI}`]) {
    expect(JSON.stringify((await panel.find({ key: anahtar }))?.children)).toContain('"paddingX":0')
  }
  expect((await panel.find({ type: 'Text', text: /3 test geçti/ }))?.props.size).toBe('caption')
  await panel.unmount()
  await bant.unmount()
})

test('panelde en üstte arama kutusu; çip süzgeçler, durum simgeleri ve renkli hesap adları', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  const agac = JSON.stringify(await panel.drawn())
  expect(agac.indexOf('"arama"')).toBeGreaterThan(-1)
  expect(agac.indexOf('"arama"')).toBeLessThan(agac.indexOf('Biten iş'))
  expect((await panel.find({ key: 'filtre-tumu' }))?.props.label).toBe('Tümü 5')
  expect((await panel.find({ key: 'filtre-bekliyor' }))?.props.label).toBe('Tamamlanmayan 1')
  // Çalışan önce, sonra son etkinliğe göre (hepsi "Bugün" grubunda)
  const durumlar = (await panel.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('durum-')).map(b => b.props.label)
  expect(durumlar).toEqual(['Çalışıyor', 'Tamamlandı', 'Tamamlandı', 'Tamamlanmadı', 'Tamamlandı'])
  expect(await panel.find({ type: 'Text', text: /Bugün/ })).toBeDefined()
  const buRengi = (await panel.find({ type: 'Text', text: /^bu$/ }))?.props.color
  const digerRengi = (await panel.find({ type: 'Text', text: 'Diğer hesap bbbb22' }))?.props.color
  expect(typeof buRengi).toBe('string')
  expect(typeof digerRengi).toBe('string')
  expect(buRengi).not.toBe(digerRengi)
  // En altta soluk sürüm yazısı: hangi kopyanın çalıştığı belli olsun
  expect((await panel.find({ type: 'Text', text: /^arac-cubugu \d+\.\d+\.\d+$/ }))?.props.dimColor).toBe(true)
  await panel.unmount()
  await bant.unmount()
})

test('e-posta etiketi tıklanamaz; e-postası bulunamayan hesabın etiketi tıklanabilir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  expect(await panel.find({ key: `hesap-${HESAP_BU}` })).toBeUndefined()
  expect(await panel.find({ type: 'Text', text: /^bu$/ })).toBeDefined()
  expect((await panel.find({ key: `hesap-${HESAP_DIGER}` }))?.type).toBe('Button')
  await panel.unmount()
  await bant.unmount()
})

test('hesap e-postası yalnız @ öncesiyle yazılır; Hesaplar açıklamasında @ sonrası fare üzerine gelince belirir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  // Hesaplar açıklaması: "bu" yazılı, "@ornek.test" gizli kutuda; kutu anahtarlı, üzerine gelince görünür
  const kutu = await panel.find({ key: `hesap-yazi-${HESAP_BU}` })
  expect(kutu?.type).toBe('Box')
  const govde = JSON.stringify(kutu?.children)
  expect(govde).toContain('"display":"none"')
  expect(govde).toContain('"hover":{"display":"flex"}')
  expect(govde.indexOf('"bu"')).toBeGreaterThan(-1)
  expect(govde.indexOf('"bu"')).toBeLessThan(govde.indexOf('"@ornek.test"'))
  expect(await panel.find({ type: 'Text', text: 'bu@ornek.test' })).toBeUndefined()
  // Tam adres yalnız açıklamada (satırlar tek düğme: içinde açılan kutu yok)
  expect((await panel.findAll({ type: 'Text', text: /^@ornek\.test$/ })).length).toBe(1)
  // Hesaba göre gruplamada başlık da kısa ad
  await panel.press({ key: 'grup-modu-hesap' })
  expect((await panel.find({ key: `grup-baslik-${HESAP_BU}` }))?.props.label).toMatch(/^bu \(\d+\)$/)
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

test('arama kutusunda yazı varken sonunda ✕: basınca arama silinir, liste geri gelir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  expect(await panel.find({ key: 'arama-temizle' })).toBeUndefined()
  await panel.input({ key: 'arama', text: 'IKINCI', kind: 'change' })
  const temizle = await panel.find({ key: 'arama-temizle' })
  expect(temizle?.props.label).toBe('Aramayı temizle')
  expect(JSON.stringify(temizle?.children)).toContain('✕')
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeUndefined()
  await panel.press({ key: 'arama-temizle' })
  expect((await panel.find({ key: 'arama' }))?.props.value).toBe('')
  expect(await panel.find({ key: 'arama-temizle' })).toBeUndefined()
  expect(await panel.find({ type: 'Text', text: 'Biten iş' })).toBeDefined()
  await panel.unmount()
  await bant.unmount()
})

test('simgeye tıklamak durumu sırayla değiştirir; otomatik duruma gelince elle işaret kalkar', async ($, on) => {
  const { saat, bildirimler } = await kur($, on)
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
  expect(bildirimler).toEqual([])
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
  expect(await panel.find({ type: 'Text', text: /^bu$/ })).toBeDefined()
  await panel.unmount()
  await bant.unmount()
})

test('oturuma tıklamak açar: bu hesap ve diğer hesap masaüstünde, terminal oturumu terminalde', async ($, on) => {
  const ortam = await kur($, on)
  const { bant, panel } = await paneliAc($, ortam.saat)
  const islemler = () => ortam.calistirilan.filter(c => c.argv[0] !== 'tasklist' && c.argv[0] !== 'git')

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

// ---------------------------------------------------------------- sabitle, not, gizle, grupla

test('sabitlenen oturum en üstteki "Sabitlenenler" grubunda; ikinci basış sabitlemeyi kaldırır', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  expect(await panel.find({ key: 'grup-baslik-sabit' })).toBeUndefined()
  await panel.press({ key: `sabit-m:${L_DIGER2}` })
  expect(await panel.find({ key: 'grup-baslik-sabit' })).toBeDefined()
  expect((await kartlar(panel))[0]).toBe(`ac-m:${L_DIGER2}`)
  expect((await panel.find({ key: `sabit-m:${L_DIGER2}` }))?.props.label).toBe('Sabitlemeyi kaldır')
  await panel.press({ key: `sabit-m:${L_DIGER2}` })
  expect(await panel.find({ key: 'grup-baslik-sabit' })).toBeUndefined()
  await panel.unmount()
  await bant.unmount()
})

test('not ve #etiket eklenir, satırda görünür ve aramada bulunur; boş not siler', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  await panel.press({ key: `not-ac-m:${L_BITTI}` })
  expect(await panel.find({ type: 'Input', key: `not-m:${L_BITTI}` })).toBeDefined()
  await panel.input({ key: `not-m:${L_BITTI}`, text: 'yarın bak #acil' })
  expect(await panel.find({ type: 'Input', key: `not-m:${L_BITTI}` })).toBeUndefined()
  expect((await panel.find({ type: 'Text', text: '#acil' }))?.props.color).toBe('suggestion')
  await panel.input({ key: 'arama', text: '#acil', kind: 'change' })
  expect(await kartlar(panel)).toEqual([`ac-m:${L_BITTI}`])
  await panel.input({ key: 'arama', text: '', kind: 'change' })
  await panel.press({ key: `not-ac-m:${L_BITTI}` })
  await panel.input({ key: `not-m:${L_BITTI}`, text: '  ' })
  expect(await panel.find({ type: 'Text', text: '#acil' })).toBeUndefined()
  await panel.unmount()
  await bant.unmount()
})

test('"Tamamlananları gizle" anahtarı: açıkken tamamlananlar ve gizlenenler yok; kapalıyken gizlenen soluk, ↺ geri getirir', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  // Eski "Gizlenenleri göster/sakla" düğmesi yok
  expect(await panel.find({ key: 'gizlenenler' })).toBeUndefined()
  expect((await panel.find({ key: 'tamamlananlari-gizle' }))?.props.label).toBe('Tamamlananları gizle')
  // Anahtar kapalıyken gizlenen satır yerinde kalır, soluk; işlemi "Listede göster" olur
  await panel.press({ key: `gizle-m:${L_BITTI}` })
  expect((await panel.find({ key: 'filtre-tumu' }))?.props.label).toBe('Tümü 5')
  expect((await panel.find({ type: 'Text', text: 'Biten iş' }))?.props.dimColor).toBe(true)
  expect((await panel.find({ key: `gizle-m:${L_BITTI}` }))?.props.label).toBe('Listede göster')
  // Açık: tamamlananlar ve gizlenenler listede yok
  await panel.press({ key: 'tamamlananlari-gizle' })
  expect(await kartlar(panel)).toEqual([`ac-m:${L_BU}`, `ac-m:${L_DIGER1}`])
  expect((await panel.find({ key: 'filtre-tumu' }))?.props.label).toBe('Tümü 2')
  // Kapalı: hepsi geri; ↺ gizlemeyi kaldırır
  await panel.press({ key: 'tamamlananlari-gizle' })
  expect((await panel.find({ key: 'filtre-tumu' }))?.props.label).toBe('Tümü 5')
  await panel.press({ key: `gizle-m:${L_BITTI}` })
  expect((await panel.find({ type: 'Text', text: 'Biten iş' }))?.props.dimColor).not.toBe(true)
  await panel.unmount()
  await bant.unmount()
})

test('"Tamamlananları gizle" kalıcı: yeni oturumda da açık gelir', async ($, on) => {
  const { saat } = await kur($, on, { depo: { 'tamamlananlari-gizle': true } })
  const { bant, panel } = await paneliAc($, saat)
  expect(await kartlar(panel)).toEqual([`ac-m:${L_BU}`, `ac-m:${L_DIGER1}`])
  await panel.unmount()
  await bant.unmount()
})

test('gruplama hesaba göre; başlığa basmak grubu kapatır', async ($, on) => {
  const { saat } = await kur($, on)
  const { bant, panel } = await paneliAc($, saat)
  await panel.press({ key: 'grup-modu-hesap' })
  expect(await panel.find({ key: `grup-baslik-${HESAP_BU}` })).toBeDefined()
  expect(await panel.find({ key: `grup-baslik-${HESAP_DIGER}` })).toBeDefined()
  expect((await kartlar(panel)).length).toBe(5)
  await panel.press({ key: `grup-baslik-${HESAP_DIGER}` })
  expect(await kartlar(panel)).toEqual([`ac-m:${L_BU}`, `ac-t:${CLI_T}`, `ac-m:${L_BITTI}`])
  await panel.press({ key: 'grup-modu-yok' })
  expect(await panel.find({ key: `grup-baslik-${HESAP_BU}` })).toBeUndefined()
  expect((await kartlar(panel)).length).toBe(5)
  await panel.unmount()
  await bant.unmount()
})

test('/oturumlar komutu kayıtlı; paneli açar ve kapatır', async ($, on) => {
  const ortam = await kur($, on)
  expect(ortam.komutlar).toEqual([{ name: 'oturumlar', description: 'Oturumlar panelini açar ya da kapatır' }])
  const acilis = await $.command.run({ command: 'oturumlar', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(acilis.text).toBe('Oturumlar paneli açıldı.')
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  const kapanis = await $.command.run({ command: 'oturumlar', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(kapanis.text).toBe('Oturumlar paneli kapandı.')
  expect(ortam.kapanan.at(-1)).toBe('oturumlar')
})

test('çubuk kapalıyken /oturumlar çubuğu da geri getirir (▴ görünmezse yedek yol)', async ($, on) => {
  const ortam = await kur($, on)
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  await bant.press({ key: 'cubuk-ok' })
  expect(await bant.find({ key: 'cubuk-oturumlar' })).toBeUndefined()
  await $.command.run({ command: 'oturumlar', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  await ortam.saat.settle()
  expect(await bant.find({ key: 'cubuk-oturumlar' })).toBeDefined()
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  await bant.unmount()
})

// ---------------------------------------------------------------- durum satırı, bildirim, takılma, çakışma

test('alt satıra yazı gitmez, önceki sürümün satırı bir kez silinir; sayım panel kapalıyken de ▴ düğmesinde', async ($, on) => {
  const ortam = await kur($, on)
  await ortam.saat.settle()
  await ortam.saat.advance(60_000)
  await ortam.saat.settle()
  expect(ortam.durumSatirlari).toEqual([undefined])
  expect(await kapaliCipAdi($)).toBe('▴ Oturumlar: 1 çalışıyor')
})

test('terminal oturumu bitince ve onay isteyince bildirim gelir (sesli); kapalıyken gelmez', async ($, on) => {
  const ortam = await kur($, on)
  terminalCalisiyor(ortam.dosyalar, 'busy')
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  expect(ortam.yerelBildirimler).toEqual([])
  terminalCalisiyor(ortam.dosyalar, 'idle', T + 5000)
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  expect(ortam.yerelBildirimler.map(b => b.metin)).toEqual(['✓ Testleri çalıştır bitti'])
  expect(ortam.yerelBildirimler[0]?.baslik).toBe('Oturumlar')
  expect(ortam.sesler).toEqual(['sesler/bildirim.wav'])
  terminalCalisiyor(ortam.dosyalar, 'waiting', T + 9000)
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  expect(ortam.yerelBildirimler.map(b => b.metin).at(-1)).toBe('⌛ Testleri çalıştır onay bekliyor')
  // Bildirim kapalı: yeni olay bildirilmez
  const { bant, panel } = await paneliAc($, ortam.saat)
  await panel.press({ key: 'bildirim' })
  await panel.press({ key: 'bildirim' })
  expect((await panel.find({ key: 'bildirim' }))?.props.label).toMatch(/^Bildirim: kapalı/)
  terminalCalisiyor(ortam.dosyalar, 'busy', T + 20_000)
  await ortam.saat.advance(3000)
  terminalCalisiyor(ortam.dosyalar, 'idle', T + 25_000)
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  expect(ortam.yerelBildirimler.length).toBe(2)
  await panel.unmount()
  await bant.unmount()
})

test('masaüstü oturumu bitince uygulama içinde kısa bildirim; yerel bildirim ve ses yok (uygulama kendisi verir)', async ($, on) => {
  const ortam = await kur($, on)
  masaustuCalisiyor(ortam.dosyalar, 'busy')
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  masaustuCalisiyor(ortam.dosyalar, 'idle', T + 5000)
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  expect(ortam.bildirimler).toEqual(['✓ Biten iş bitti'])
  expect(ortam.yerelBildirimler).toEqual([])
  expect(ortam.sesler).toEqual([])
})

test('10 dakikadan uzun onay bekleyen oturum takıldı: kırmızı işaret, çubukta ⚠ ve kapalı çubuğun ▴ düğmesinde', async ($, on) => {
  const ortam = await kur($, on)
  terminalCalisiyor(ortam.dosyalar, 'waiting', T - 15 * DK)
  await ortam.saat.advance(3000)
  await ortam.saat.settle()
  const { bant, panel } = await paneliAc($, ortam.saat)
  expect((await panel.find({ key: `durum-t:${CLI_T}` }))?.props.label).toBe('Takıldı · Tamamlanmadı')
  expect((await panel.find({ type: 'Text', text: /⚠ Takıldı · 15 dk/ }))?.props.color).toBe('error')
  expect(JSON.stringify(await bant.drawn())).toContain('⚠1')
  expect(await kapaliCipAdi($)).toBe('▴ Oturumlar: 1 çalışıyor · 1 onay bekliyor · 1 takıldı')
  await panel.unmount()
  await bant.unmount()
})

test('aynı commit\'lenmemiş dosyayı değiştiren açık oturumlar çakışma uyarısı alır; commit\'lenince kalkar', async ($, on) => {
  const ortam = await kur($, on)
  terminalCalisiyor(ortam.dosyalar, 'idle')
  ortam.dosyalar[`/ev/.claude/projects/C--p-proje/${BU_CLI}.jsonl`] = `${[
    j({ type: 'user', entrypoint: 'claude-desktop', cwd: KLASOR, message: { role: 'user', content: 'iş' } }),
    duzenlemeSatiri(ORTAK_DOSYA, T - 2 * DK),
  ].join('\n')}\n`
  ortam.dosyalar[`/ev/.claude/projects/C--p-proje/${CLI_T}.jsonl`] = `${TERMINAL_TRANSKRIPT}${duzenlemeSatiri(ORTAK_DOSYA, T - DK)}\n`
  ortam.git.cikti = ' M src/ortak.ts\0'
  const { bant, panel } = await paneliAc($, ortam.saat)
  await panel.press({ key: 'yenile' })
  await ortam.saat.settle()
  expect(await panel.find({ type: 'Text', text: '⚠ ortak.ts · başka oturum da değiştirdi: Testleri çalıştır' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: '⚠ ortak.ts · başka oturum da değiştirdi: Bu oturum' })).toBeDefined()
  expect(await kapaliCipAdi($)).toBe('▴ Oturumlar: 1 çalışıyor · 1 dosyada çakışma')
  // Commit'lenince (git temiz) uyarı kalkar
  ortam.git.cikti = ''
  await panel.press({ key: 'yenile' })
  await ortam.saat.settle()
  expect(await panel.find({ type: 'Text', text: /başka oturum da değiştirdi/ })).toBeUndefined()
  await panel.unmount()
  await bant.unmount()
})

// ---------------------------------------------------------------- masaüstü veri klasörünün yeri

const ayarMetni = (locale: string): string => j({ locale, 'oauth:tokenCache': 'okunmamali' })

for (const [ad, yer] of [
  ['Claude-Data', MASAUSTU_YENI],
  ['Windows paketinin klasörü', MASAUSTU_PAKET],
] as const) {
  test(`Claude Desktop verisi ${ad} altındaysa bütün hesapların oturumları ve arayüz dili oradan okunur`, async ($, on) => {
    const ortam = await kur($, on, { masaustu: null, masaustuYeri: yer, ekDosyalar: { [`${yer}/config.json`]: ayarMetni('de-DE') } })
    const { bant, panel } = await paneliAc($, ortam.saat)
    expect((await kartlar(panel)).sort()).toEqual(
      [`ac-m:${L_BU}`, `ac-m:${L_BITTI}`, `ac-m:${L_DIGER1}`, `ac-m:${L_DIGER2}`, `ac-t:${CLI_T}`].sort(),
    )
    // Sistem dilleri Türkçe ve İngilizce: Almanca yalnız bu klasördeki config.json'dan gelebilir
    expect(JSON.stringify(await bant.drawn())).toContain('Sitzungen')
    await panel.unmount()
    await bant.unmount()
  })
}

test('iki yerde de config.json varsa en son değişen kullanılır: oturumlar da dil de oradan; öbürü değişince ona geçilir', async ($, on) => {
  const yeniAyar = `${MASAUSTU_YENI}/config.json`
  const ortam = await kur($, on, {
    masaustu: { locale: 'tr' },
    masaustuYeri: MASAUSTU_YENI,
    ekDosyalar: {
      [yeniAyar]: ayarMetni('de-DE'),
      [`${D}/${HESAP_DIGER}/org2/${L_ESKI}.json`]: kayit(L_ESKI, CLI_ESKI, 'Eski yerde kalan', T - 5000, ozet('completed', 'u9')),
    },
    zamanlar: { [MASAUSTU_AYARLARI]: T - 2000, [yeniAyar]: T - 1000 },
  })
  const { bant, panel } = await paneliAc($, ortam.saat)
  expect(await kartlar(panel)).toContain(`ac-m:${L_DIGER1}`)
  expect(await kartlar(panel)).not.toContain(`ac-m:${L_ESKI}`)
  expect(JSON.stringify(await bant.drawn())).toContain('Sitzungen')
  ortam.zamanlar[MASAUSTU_AYARLARI] = T
  await panel.press({ key: 'yenile' })
  await ortam.saat.settle()
  expect((await kartlar(panel)).sort()).toEqual([`ac-m:${L_ESKI}`, `ac-t:${CLI_T}`])
  expect(JSON.stringify(await bant.drawn())).toContain('Oturumlar')
  await panel.unmount()
  await bant.unmount()
})

test('config.json hiçbir yerde yoksa oturumlar %APPDATA%\\Claude altından okunur', async ($, on) => {
  const ortam = await kur($, on, { masaustu: null })
  const { bant, panel } = await paneliAc($, ortam.saat)
  expect(await kartlar(panel)).toContain(`ac-m:${L_BITTI}`)
  expect(await kartlar(panel)).toContain(`ac-m:${L_DIGER1}`)
  await panel.unmount()
  await bant.unmount()
})

// ---------------------------------------------------------------- dil

test('Claude İngilizceyse sabit yazılar İngilizce; oturum adları ve uygulamanın özetleri çevrilmez', async ($, on) => {
  const ortam = await kur($, on, { masaustu: { locale: 'en-US' } })
  const { bant, panel } = await paneliAc($, ortam.saat)
  expect(JSON.stringify(await bant.drawn())).toContain('Sessions')
  expect(JSON.stringify(await bant.drawn())).not.toContain('Oturumlar')
  expect(ortam.basliklar.at(-1)).toBe('Sessions')
  expect(ortam.komutlar[0]?.description).toBe('Opens or closes the Sessions panel')
  const durumlar = (await panel.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('durum-')).map(b => b.props.label)
  expect(durumlar).toEqual(['Running', 'Finished', 'Finished', 'Not finished', 'Finished'])
  expect((await panel.find({ key: 'filtre-tumu' }))?.props.label).toBe('All 5')
  expect((await panel.find({ key: 'yenile' }))?.props.label).toBe('Refresh')
  expect(await panel.find({ type: 'Text', text: 'Accounts:' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: 'Other account bbbb22' })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: /Today/ })).toBeDefined()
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
  expect(await kapaliCipAdi($)).toBe('▴ Sessions: 1 running')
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
  expect(JSON.stringify(await bant.drawn())).toContain('Sitzungen')
  await panel.unmount()
  await bant.unmount()
})

/** Çubuğu çizip yazısını döndürür. */
async function cubukYazisi($: Engine): Promise<string> {
  const bant = await $.ui.mount({ ...BANT, surface: 'desktop' })
  const cizim = JSON.stringify(await bant.drawn())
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

test('terminalde tıklama alanı dile göre: geniş harfli Japonca yazıda bir sütun daha uzun', async ($, on) => {
  const ortam = await kur($, on, { masaustu: { locale: 'ja-JP' } })
  await ortam.saat.settle()
  const bant = await $.ui.mount({ ...BANT, surface: 'terminal' })
  await bant.resize({ columns: 80, rows: 1 })
  // "セッション  ↻1  ⌛1  (○  )": 10 + 4 + 5 + 7 = 26 sütun (+3): 28. sütun hâlâ tıklama alanında
  // (Türkçe "Oturumlar" 9 sütun: orada 28. sütun dışarıda kalır)
  await bant.pointer({ type: 'up', x: 28, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan.at(-1)).toBe('oturumlar')
  expect(ortam.basliklar.at(-1)).toBe('セッション')
  await bant.unmount()
})

test('terminalde Türkçe yazı alanının dışına basmak paneli açmaz', async ($, on) => {
  const ortam = await kur($, on)
  await ortam.saat.settle()
  const bant = await $.ui.mount({ ...BANT, surface: 'terminal' })
  await bant.resize({ columns: 80, rows: 1 })
  await bant.pointer({ type: 'up', x: 28, y: 0, button: 'left' })
  await ortam.saat.settle()
  expect(ortam.acilan).toEqual([])
  await bant.unmount()
})

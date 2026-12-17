// Araç çubuğunun yüzey modülü (Client): düğme yerine tek satırlık yazı çizer, tıklamayı konumundan ayırt
// edip eklentiye bildirir. Düğmelerin kendi iç boşluğu olmadığından çubuk olabildiğince alçak kalır.
//
// - tur "bant": solda "Oturumlar" ve sayaç (↻ çalışan, ⌛ tamamlanmayan, ⚠ takılan; paneli açar/kapatır),
//   en sağda ▾ (çubuğu tamamen kapatır).
// - tur "ok": çubuk kapalıyken istem kutusunun sağındaki boşlukta duran ▴ (çubuğu yeniden açar).
//
// Yazı, sayaç ve tıklanınca sayıldığı genişlik eklentiden gelir: Claude'un arayüz dilindedir (bkz. ./metinler.ts).

import type { ClientModule } from 'claude-code'

type Ozellikler = {
  tur: 'bant' | 'ok'
  acik?: boolean
  /** Soldaki yazı (seçili dilde). */
  etiket?: string
  /** Yazının ve sayacın tıklanınca sayıldığı sütun sayısı (bandın sol ucundan). */
  yaziGenisligi?: number
  /** Sayaç: sıfırlar çizilmez. */
  sayac?: { calisan: number; bekleyen: number; takilan: number }
}

/** Sağdaki okun tıklanınca sayıldığı sütun sayısı (bandın sağ ucundan). */
const OK_GENISLIGI = 3
/** Eklenti genişlik vermezse yazının tıklanınca sayıldığı sütun sayısı. */
const VARSAYILAN_YAZI_GENISLIGI = 12

const CubukIstemci: ClientModule<Ozellikler> = (ozellikler, yuzey) => {
  const { Box, Text } = yuzey.elements
  yuzey.onPointer(olay => {
    if (olay.type !== 'up' || olay.button !== 'left') return
    if (ozellikler.tur === 'ok') {
      yuzey.post({ eylem: 'ac' })
      return
    }
    const genislik = yuzey.columns
    if (genislik > 0 && olay.x >= genislik - OK_GENISLIGI) yuzey.post({ eylem: 'kapat' })
    else if (olay.x < (ozellikler.yaziGenisligi ?? VARSAYILAN_YAZI_GENISLIGI)) yuzey.post({ eylem: 'panel' })
  })
  if (ozellikler.tur === 'ok') return <Text dimColor>▴</Text>
  const sayac = ozellikler.sayac
  return (
    <Box flexDirection="row">
      <Text bold color={ozellikler.acik ? 'claude' : undefined}>
        {ozellikler.etiket ?? 'Sessions'}
      </Text>
      {sayac !== undefined && sayac.calisan > 0 && <Text color="suggestion">{`  ↻${sayac.calisan}`}</Text>}
      {sayac !== undefined && sayac.bekleyen > 0 && <Text color="warning">{`  ⌛${sayac.bekleyen}`}</Text>}
      {sayac !== undefined && sayac.takilan > 0 && (
        <Text color="error" bold>
          {`  ⚠${sayac.takilan}`}
        </Text>
      )}
      <Box flexGrow={1} />
      <Text dimColor>▾</Text>
    </Box>
  )
}

export default CubukIstemci

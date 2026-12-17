// Araç çubuğunun yüzey modülü (Client): düğme yerine tek satırlık yazı çizer, tıklamayı konumundan ayırt
// edip eklentiye bildirir. Düğmelerin kendi iç boşluğu olmadığından çubuk olabildiğince alçak kalır.
//
// - tur "bant": solda "Oturumlar" (paneli açar/kapatır), en sağda ▾ (çubuğu tamamen kapatır).
// - tur "ok": çubuk kapalıyken istem kutusunun sağındaki boşlukta duran ▴ (çubuğu yeniden açar).
//
// Yazı ve tıklanınca sayıldığı genişlik eklentiden gelir: Claude'un arayüz dilindedir (bkz. ./metinler.ts).

import type { ClientModule } from 'claude-code'

type Ozellikler = {
  tur: 'bant' | 'ok'
  acik?: boolean
  /** Soldaki yazı (seçili dilde). */
  etiket?: string
  /** Yazının tıklanınca sayıldığı sütun sayısı (bandın sol ucundan). */
  yaziGenisligi?: number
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
  return (
    <Box flexDirection="row">
      <Text bold color={ozellikler.acik ? 'claude' : undefined}>
        {ozellikler.etiket ?? 'Sessions'}
      </Text>
      <Box flexGrow={1} />
      <Text dimColor>▾</Text>
    </Box>
  )
}

export default CubukIstemci

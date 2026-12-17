// Araç çubuğunun terminal yüzey modülü (Client): düğme yerine tek satırlık yazı çizer, tıklamayı konumundan
// ayırt edip eklentiye bildirir. Düğmelerin kendi iç boşluğu olmadığından çubuk olabildiğince alçak kalır.
// (Masaüstünde çubuk çerçeveli düğme ve SVG anahtarla çizilir; bkz. ./register.tsx.)
//
// - tur "bant": solda "Oturumlar", sayaç (↻ çalışan, ⌛ tamamlanmayan, ⚠ takılan) ve panelin aç-kapa anahtarı
//   (hepsi paneli açar/kapatır); en sağda ▾ (çubuğu tamamen kapatır). Basınca yazı ters renk, üzerine gelince
//   altı çizili: tepki eklentiye gidip gelmeden, yerel durumla anında çizilir.
// - tur "ok": çubuk kapalıyken istem kutusunun sağındaki boşlukta duran ▴ (çubuğu yeniden açar).
//
// Yazı, sayaç ve tıklanınca sayıldığı genişlik eklentiden gelir: Claude'un arayüz dilindedir (bkz. ./metinler.ts).

import type { ClientModule } from 'claude-code'

type Ozellikler = {
  tur: 'bant' | 'ok'
  acik?: boolean
  /** Soldaki yazı (seçili dilde). */
  etiket?: string
  /** Yazının, sayacın ve anahtarın tıklanınca sayıldığı sütun sayısı (bandın sol ucundan). */
  yaziGenisligi?: number
  /** Sayaç: sıfırlar çizilmez. */
  sayac?: { calisan: number; bekleyen: number; takilan: number }
}

/** Yerel durum: işaretçi düğmenin üstünde mi, basılı mı. */
type Durum = { uzerinde: boolean; basili: boolean }

/** Sağdaki okun tıklanınca sayıldığı sütun sayısı (bandın sağ ucundan). */
const OK_GENISLIGI = 3
/** Eklenti genişlik vermezse yazının tıklanınca sayıldığı sütun sayısı. */
const VARSAYILAN_YAZI_GENISLIGI = 12

const CubukIstemci: ClientModule<Ozellikler, Durum> = (ozellikler, yuzey) => {
  const { Box, Text } = yuzey.elements
  const durum: Durum = yuzey.state ?? { uzerinde: false, basili: false }
  const dugmede = (x: number) => x >= 0 && x < (ozellikler.yaziGenisligi ?? VARSAYILAN_YAZI_GENISLIGI)
  const yaz = (yeni: Durum) => {
    if (yeni.uzerinde !== durum.uzerinde || yeni.basili !== durum.basili) yuzey.setState(yeni)
  }
  yuzey.onPointer(olay => {
    if (ozellikler.tur === 'ok') {
      if (olay.type === 'up' && olay.button === 'left') yuzey.post({ eylem: 'ac' })
      return
    }
    if (olay.type === 'leave') {
      yaz({ uzerinde: false, basili: false })
      return
    }
    if (olay.type === 'enter' || olay.type === 'move') {
      yaz({ uzerinde: dugmede(olay.x), basili: durum.basili && dugmede(olay.x) })
      return
    }
    if (olay.button !== 'left') return
    if (olay.type === 'down') {
      yaz({ uzerinde: dugmede(olay.x), basili: dugmede(olay.x) })
      return
    }
    // up
    yaz({ uzerinde: dugmede(olay.x), basili: false })
    const genislik = yuzey.columns
    if (genislik > 0 && olay.x >= genislik - OK_GENISLIGI) yuzey.post({ eylem: 'kapat' })
    else if (dugmede(olay.x)) yuzey.post({ eylem: 'panel' })
  })
  if (ozellikler.tur === 'ok') {
    return (
      <Text color="claude" bold>
        ▴
      </Text>
    )
  }
  const sayac = ozellikler.sayac
  const acik = ozellikler.acik === true
  return (
    <Box flexDirection="row">
      <Text bold inverse={durum.basili} underline={durum.uzerinde && !durum.basili} color={acik ? 'claude' : undefined}>
        {ozellikler.etiket ?? 'Sessions'}
      </Text>
      {sayac !== undefined && sayac.calisan > 0 && <Text color="suggestion">{`  ↻${sayac.calisan}`}</Text>}
      {sayac !== undefined && sayac.bekleyen > 0 && <Text color="warning">{`  ⌛${sayac.bekleyen}`}</Text>}
      {sayac !== undefined && sayac.takilan > 0 && (
        <Text color="error" bold>
          {`  ⚠${sayac.takilan}`}
        </Text>
      )}
      <Text color={acik ? 'claude' : undefined} dimColor={!acik} bold={acik}>
        {acik ? '  (  ●)' : '  (○  )'}
      </Text>
      <Box flexGrow={1} />
      <Text dimColor>▾</Text>
    </Box>
  )
}

export default CubukIstemci

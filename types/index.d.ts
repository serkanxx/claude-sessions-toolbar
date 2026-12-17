// arac-cubugu modunun $.state sözleşmesi: araç çubuğundaki Oturumlar akordiyonunun çizdiği değerler.

/** Çalışıyor (dönen simge), bekliyor (kum saati), tamamlandı (yeşil tik). */
export type OturumDurumu = 'calisiyor' | 'bekliyor' | 'tamamlandi'

/** Oturumun açıldığı yer. */
export type OturumKaynagi = 'masaustu' | 'terminal' | 'vscode'

/** Süzgeç düğmeleri. */
export type OturumFiltresi = 'tumu' | OturumDurumu

/** Bir hesabın yerelde bulunabilen kimliği (CLI yapılandırması ve yedeklerinden). */
export type HesapBilgisi = { eposta: string; ad: string }

/** Kullanıcının simgeye tıklayarak verdiği durum: otomatik durumun yerine geçer. */
export type DurumIsareti = { durum: OturumDurumu; zaman: number }

/** Listedeki bir satır. */
export type OturumSatiri = {
  /** 'm:<masaüstü kimliği>' ya da 't:<terminal oturum kimliği>' */
  anahtar: string
  kaynak: OturumKaynagi
  baslik: string
  /** Kayıtlardan çıkan (otomatik) durum; elle işaret ayrıca tutulur. */
  durum: OturumDurumu
  /** Kısa açıklama: uygulamanın tur özeti, beklenen adım ya da durma nedeni. */
  ayrinti: string
  /** Hesabın tam kimliği; bilinmiyorsa boş. */
  hesapKimligi: string
  /** Bu oturumun (araç çubuğunun çalıştığı oturumun) hesabı mı. */
  buHesap: boolean
  /** Masaüstü oturum kimliği (local_…); terminal oturumunda boş. */
  masaustuKimligi: string
  /** Transkript kimliği: terminalde `claude --resume` ile açılır. */
  cliKimligi: string
  /** Oturumun çalıştığı klasör (worktree olabilir). */
  calismaKlasoru: string
  /** Son etkinlik, epoch milisaniye. */
  sonEtkinlik: number
  /** Ana klasörde boş, worktree'de worktree adı. */
  calismaYeri: string
  buOturum: boolean
  /** Aynı konuşmayı paylaşan kaydı olan diğer hesaplar (kopyalanmış ya da alınmış oturum). */
  ortakHesaplar: string[]
  /** Birleştirilen öbür kayıtların satır anahtarları: elle işaret onlarda da aranır. */
  esAnahtarlar: string[]
}

/** Taramanın son sonucu. */
export type OturumListesi = {
  /** Seçili projenin klasörü (özgün yazım). */
  proje: string
  oturumlar: OturumSatiri[]
  /** Son tarama anı, epoch milisaniye; 0 henüz taranmadı. */
  guncellendi: number
  /** İlk taramada okunmayı bekleyen kayıt sayısı. */
  kalanIs: number
  /** Okunamayan klasör ya da dosyaların kısa açıklaması. */
  hatalar: string[]
  /** Hesap kimliği → yerelde bulunan e-posta ve ad. */
  hesaplar: Record<string, HesapBilgisi>
}

declare module 'claude-code' {
  interface PluginState {
    'arac-cubugu': {
      liste: Shaped<OturumListesi>
      filtre: OturumFiltresi
      gosterilen: number
      /** Akordiyon açık mı. */
      acik: boolean
      arama: string
      /** Satır anahtarı → elle verilen durum. $.store'da da tutulur (oturumlar arası). */
      isaretler: Record<string, DurumIsareti>
      /** Hesap kimliği → kullanıcının verdiği ad. $.store'da da tutulur. */
      hesapAdlari: Record<string, string>
      /** Adı düzenlenen hesabın kimliği; düzenleme yoksa boş. */
      duzenlenenHesap: string
      /** Araç çubuğu küçültülmüş mü (yalnız sağdaki ok görünür). $.store'da da tutulur. */
      kucuk: boolean
    }
  }
}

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

/** Eklentinin sabit yazılarının dili (bkz. hooks/metinler.ts). */
export type Dil = 'en' | 'tr' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'nl' | 'ru' | 'uk' | 'ja' | 'ko' | 'zh-Hans' | 'zh-Hant' | 'hi' | 'id'

/**
 * Durumun eklentinin kendi koyduğu nedeni; çizilirken seçili dile çevrilir. Boş: neden yok ya da
 * uygulamanın kendi yazdığı açıklama (`ayrinti`) var.
 */
export type AyrintiKodu =
  | ''
  | 'calisiyor'
  | 'onay-bekliyor'
  | 'gonderilmemis-mesaj'
  | 'tur-yarida'
  | 'inceleme-bekliyor'
  | 'sizi-bekliyor'
  | 'hata'
  | 'kesildi'
  | 'ozet-yok'
  | 'durum-yok'
  | 'soru-sordu'
  | 'sinira-takildi'
  | 'kullanici-durdurdu'
  | 'yanitsiz'
  | 'mesaj-yok'
  | 'acik-bekliyor'

/** Okunamayan yerin türü; çizilirken seçili dile çevrilir. */
export type HataKodu =
  | 'canli-okunamadi'
  | 'masaustu-okunamadi'
  | 'hesap-okunamadi'
  | 'kurulus-okunamadi'
  | 'terminal-okunamadi'
  | 'transkript-okunamadi'
  | 'tarama'

/** Taramada okunamayan klasör ya da dosya: tür, yer ve sistemin verdiği neden (çevrilmez). */
export type TaramaHatasi = { kod: HataKodu; konum: string; neden: string }

/** Listedeki bir satır. */
export type OturumSatiri = {
  /** 'm:<masaüstü kimliği>' ya da 't:<terminal oturum kimliği>' */
  anahtar: string
  kaynak: OturumKaynagi
  /** Oturumun adı (veri, çevrilmez); boşsa "Başlıksız oturum" seçili dilde yazılır. */
  baslik: string
  /** Kayıtlardan çıkan (otomatik) durum; elle işaret ayrıca tutulur. */
  durum: OturumDurumu
  /** Uygulamanın yazdığı kısa açıklama (tur özeti ya da beklenen adım; veri, çevrilmez). */
  ayrinti: string
  /** `ayrinti` boşsa gösterilen, eklentinin koyduğu neden. */
  ayrintiKodu: AyrintiKodu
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
  /** Oturumun süreci şu an çalışıyor mu (açık oturum). */
  canli: boolean
  /** Çalışan oturumun şu anki durumuna geçtiği an (onay beklemeye başlama), epoch ms; bilinmiyorsa 0. */
  durumZamani: number
  /** Açık oturumun yakın zamanda değiştirdiği dosyalar (tam yol). */
  duzenlenen: string[]
  /** Başka açık oturumların da değiştirdiği, henüz commit'lenmemiş dosyalar. */
  cakismalar: Cakisma[]
}

/** Bir dosyayı bu oturumla birlikte değiştiren öbür oturumlar. */
export type Cakisma = {
  /** Dosyanın tam yolu (özgün yazım). */
  dosya: string
  /** Öbür oturumların satır anahtarları. */
  oturumlar: string[]
}

/** Not, etiket ve sabitleme: satır anahtarına göre, $.store'da (oturumlar arası). */
export type OturumNotu = {
  /** Serbest not; içindeki #sözcükler etiket olarak çizilir. */
  not?: string
  /** Sabitlendiği an, epoch ms; sabit değilse yok. */
  sabit?: number
}

/** Liste gruplaması. */
export type GrupModu = 'yok' | 'tarih' | 'worktree' | 'hesap'

/** Tarih grupları (yerel saate göre). */
export type TarihGrubu = 'bugun' | 'dun' | 'buHafta' | 'buAy' | 'eski'

/**
 * Bildirim: sesli, sessiz ya da kapalı. Terminal oturumlarında sistem bildirimi (+ ses); masaüstü oturumlarında
 * yalnız uygulama içi kısa bildirim (sistem bildirimini uygulama kendisi verir).
 */
export type BildirimModu = 'sesli' | 'sessiz' | 'kapali'

/** Taramanın son sonucu. */
export type OturumListesi = {
  /** Seçili projenin klasörü (özgün yazım). */
  proje: string
  oturumlar: OturumSatiri[]
  /** Son tarama anı, epoch milisaniye; 0 henüz taranmadı. */
  guncellendi: number
  /** İlk taramada okunmayı bekleyen kayıt sayısı. */
  kalanIs: number
  /** Okunamayan klasör ya da dosyalar. */
  hatalar: TaramaHatasi[]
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
      /** Sabit yazıların dili: Claude'un arayüz dilinden (oturum başında, panel açılınca ve taramada). */
      dil: Dil
      /** Satır anahtarı → not ve sabitleme. $.store'da da tutulur. */
      notlar: Record<string, OturumNotu>
      /** Satır anahtarı → gizlendiği andaki son etkinlik; sonra yeni etkinlik olursa satır geri gelir. $.store'da da. */
      gizlenenler: Record<string, number>
      /** Gizlenenler listede (soluk) gösterilsin mi. */
      tamamlananGizle: boolean
      durumMetni: string
      /** Not düzenlenen satırın anahtarı; düzenleme yoksa boş. */
      duzenlenenNot: string
      /** Gruplama; $.store'da da tutulur. */
      grupModu: GrupModu
      /** Kapalı grup başlıkları (`<mod>:<grup>`). */
      kapaliGruplar: string[]
      /** Bildirim; $.store'da da tutulur. */
      bildirimModu: BildirimModu
    }
  }
}

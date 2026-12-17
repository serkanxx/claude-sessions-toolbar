// Eklentinin sabit yazıları, Claude'un arayüz diline göre. Oturum adları ve uygulamanın kendi yazdığı
// özetler çevrilmez (veridir); yalnız eklentinin ürettiği düğme, başlık, durum ve bildirim yazıları.
//
// Dil sırası: Claude Desktop'ın arayüz dili (config.json `locale`) → Claude Code `language` ayarı →
// LC_ALL / LANG → İngilizce. Sözlükte olmayan dil İngilizce görünür.
//
// Tipli sözlük: bir dilde eksik anahtar derlemede hata verir. tr ve en dışındaki çeviriler gözden
// geçirilmedi.

import type { AyrintiKodu, Dil, HataKodu, OturumDurumu, OturumFiltresi, OturumKaynagi } from '../types'

type Zaman = {
  az: string
  dk: (n: number) => string
  sa: (n: number) => string
  gun: (n: number) => string
  ay: (n: number) => string
  yil: (n: number) => string
}

export type Metinler = {
  oturumlar: string
  cubuguKapat: string
  cubuguGoster: string
  aramaIpucu: string
  ara: string
  ozet: (calisan: number, bekleyen: number, biten: number) => string
  taraniyor: (kalan: number) => string
  yenile: string
  filtre: Record<OturumFiltresi, string>
  hesaplar: string
  buHesap: string
  digerHesap: (kisaKimlik: string) => string
  /** Ad verme satırı: [hesap adından önce, hesap adından sonra] (sözcük sırası dile göre). */
  yeniAd: readonly [string, string]
  adOrnegi: string
  kaydet: string
  vazgec: string
  bosTaraniyor: string
  bulunamadi: (sorgu: string) => string
  acikOturumYok: string
  suzgecteYok: (suzgec: string) => string
  dahaFazla: (gosterilen: number, toplam: number) => string
  durum: Record<OturumDurumu, string>
  elle: string
  elleIsaretlendi: string
  kaynak: Record<OturumKaynagi, string>
  ortakKonusma: (adlar: string) => string
  worktree: (ad: string) => string
  zaman: Zaman
  buOturum: string
  basliksiz: string
  /** Aramada durum için eşleşen sözcükler. */
  durumSozcukleri: Record<OturumDurumu, string>
  ayrinti: Record<Exclude<AyrintiKodu, ''>, string>
  hata: Record<HataKodu, (konum: string, neden: string) => string>
  bildirim: {
    panelAcilamadi: (neden: string) => string
    panelHatasi: (neden: string) => string
    cubukHatasi: (neden: string) => string
    durumHatasi: (neden: string) => string
    adHatasi: (neden: string) => string
    zatenBurada: string
    kimlikYok: string
    panoya: (komut: string) => string
    digerHesapAciliyor: string
    terminalAciliyor: (komut: string) => string
    acilamadi: (neden: string) => string
  }
}

const en: Metinler = {
  oturumlar: 'Sessions',
  cubuguKapat: 'Close toolbar',
  cubuguGoster: 'Show Sessions toolbar',
  aramaIpucu: 'Search: title, status, account, email, worktree… (any word order)',
  ara: 'Search',
  ozet: (c, b, t) => `${c} running · ${b} not finished · ${t} finished`,
  taraniyor: n => `scanning… ${n} records left`,
  yenile: 'Refresh',
  filtre: { tumu: 'All', calisiyor: 'Running', bekliyor: 'Not finished', tamamlandi: 'Finished' },
  hesaplar: 'Accounts:',
  buHesap: 'This account',
  digerHesap: k => `Other account ${k}`,
  yeniAd: ['New name for', '(leave empty to show the default name):'],
  adOrnegi: 'e.g. Work account',
  kaydet: 'Save',
  vazgec: 'Cancel',
  bosTaraniyor: 'Scanning sessions…',
  bulunamadi: q => `No sessions found for "${q}".`,
  acikOturumYok: 'No open sessions in this project.',
  suzgecteYok: f => `No sessions in this filter (${f}).`,
  dahaFazla: (a, b) => `Show more (${a}/${b})`,
  durum: { calisiyor: 'Running', bekliyor: 'Not finished', tamamlandi: 'Finished' },
  elle: '(manual)',
  elleIsaretlendi: 'marked manually',
  kaynak: { masaustu: 'Desktop', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `shared conversation: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'just now', dk: n => `${n} min ago`, sa: n => `${n} h ago`, gun: n => `${n} d ago`, ay: n => `${n} mo ago`, yil: n => `${n} y ago` },
  buOturum: 'this session',
  basliksiz: 'Untitled session',
  durumSozcukleri: { calisiyor: 'running active busy loading', bekliyor: 'not finished unfinished waiting pending', tamamlandi: 'finished done completed' },
  ayrinti: {
    calisiyor: 'Running now',
    'onay-bekliyor': 'Waiting for approval or a reply',
    'gonderilmemis-mesaj': 'Has an unsent message',
    'tur-yarida': 'Turn left unfinished',
    'inceleme-bekliyor': 'Waiting for your review',
    'sizi-bekliyor': 'Waiting for you',
    hata: 'Stopped with an error',
    kesildi: 'Cut short',
    'ozet-yok': 'No summary of the last turn yet',
    'durum-yok': 'No status information',
    'soru-sordu': 'Asked a question, waiting for a reply',
    'sinira-takildi': 'Reply hit the length limit',
    'kullanici-durdurdu': 'Stopped by the user',
    yanitsiz: 'Last message has no reply',
    'mesaj-yok': 'No messages',
    'acik-bekliyor': 'Open, waiting for a message',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Could not read running session records (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Could not read desktop session records (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Could not read account folder (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Could not read organization folder (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Could not read terminal sessions (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Could not read transcript folder (${k}): ${n}`,
    tarama: (_k, n) => `Scan failed: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Could not open the Sessions panel: ${n}`,
    panelHatasi: n => `Sessions panel: ${n}`,
    cubukHatasi: n => `Toolbar: ${n}`,
    durumHatasi: n => `Could not change the status: ${n}`,
    adHatasi: n => `Could not save the account name: ${n}`,
    zatenBurada: 'You are already in this session.',
    kimlikYok: "This session's ID was not found; it cannot be opened.",
    panoya: c => `Command copied to the clipboard to run in a terminal: ${c}`,
    digerHesapAciliyor: "Opening the other account's session in Claude Desktop; it will be added to the current account.",
    terminalAciliyor: c => `Opening the terminal session in a new window: ${c}`,
    acilamadi: n => `Could not open the session: ${n}`,
  },
}

const tr: Metinler = {
  oturumlar: 'Oturumlar',
  cubuguKapat: 'Araç çubuğunu kapat',
  cubuguGoster: 'Oturumlar çubuğunu göster',
  aramaIpucu: 'Ara: başlık, durum, hesap, e-posta, worktree… (Türkçe harf ve sıra duyarsız)',
  ara: 'Ara',
  ozet: (c, b, t) => `${c} çalışıyor · ${b} tamamlanmadı · ${t} tamamlandı`,
  taraniyor: n => `taranıyor… ${n} kayıt kaldı`,
  yenile: 'Yenile',
  filtre: { tumu: 'Tümü', calisiyor: 'Çalışan', bekliyor: 'Tamamlanmayan', tamamlandi: 'Tamamlanan' },
  hesaplar: 'Hesaplar:',
  buHesap: 'Bu hesap',
  digerHesap: k => `Diğer hesap ${k}`,
  yeniAd: ['', 'için yeni ad (boş bırakılırsa varsayılan ad görünür):'],
  adOrnegi: 'Ör. İş hesabı',
  kaydet: 'Kaydet',
  vazgec: 'Vazgeç',
  bosTaraniyor: 'Oturumlar taranıyor…',
  bulunamadi: q => `"${q}" için oturum bulunamadı.`,
  acikOturumYok: 'Bu projede açık oturum yok.',
  suzgecteYok: f => `Bu süzgeçte oturum yok (${f}).`,
  dahaFazla: (a, b) => `Daha fazla göster (${a}/${b})`,
  durum: { calisiyor: 'Çalışıyor', bekliyor: 'Tamamlanmadı', tamamlandi: 'Tamamlandı' },
  elle: '(elle)',
  elleIsaretlendi: 'elle işaretlendi',
  kaynak: { masaustu: 'Masaüstü', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `ortak konuşma: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'az önce', dk: n => `${n} dk önce`, sa: n => `${n} sa önce`, gun: n => `${n} gün önce`, ay: n => `${n} ay önce`, yil: n => `${n} yıl önce` },
  buOturum: 'bu oturum',
  basliksiz: 'Başlıksız oturum',
  durumSozcukleri: {
    calisiyor: 'çalışıyor çalışan aktif yükleniyor',
    bekliyor: 'tamamlanmadı tamamlanmayan bitmemiş bekliyor bekleyen yarım',
    tamamlandi: 'tamamlandı tamamlanan bitti biten tamam',
  },
  ayrinti: {
    calisiyor: 'Şu an çalışıyor',
    'onay-bekliyor': 'Onay ya da yanıt bekliyor',
    'gonderilmemis-mesaj': 'Gönderilmemiş bir mesaj var',
    'tur-yarida': 'Tur yarıda kaldı',
    'inceleme-bekliyor': 'İncelemenizi bekliyor',
    'sizi-bekliyor': 'Sizi bekliyor',
    hata: 'Hata ile durdu',
    kesildi: 'Yarıda kesildi',
    'ozet-yok': 'Son turun özeti henüz yok',
    'durum-yok': 'Durum bilgisi yok',
    'soru-sordu': 'Soru sordu, yanıt bekliyor',
    'sinira-takildi': 'Yanıt sınıra takıldı',
    'kullanici-durdurdu': 'Kullanıcı durdurdu',
    yanitsiz: 'Son mesaj yanıtsız',
    'mesaj-yok': 'Mesaj yok',
    'acik-bekliyor': 'Açık, mesaj bekliyor',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Çalışan oturum kayıtları okunamadı (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Masaüstü oturum kayıtları okunamadı (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Hesap klasörü okunamadı (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Kuruluş klasörü okunamadı (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Terminal oturumları okunamadı (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Transkript klasörü okunamadı (${k}): ${n}`,
    tarama: (_k, n) => `Tarama yapılamadı: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Oturumlar paneli açılamadı: ${n}`,
    panelHatasi: n => `Oturumlar paneli: ${n}`,
    cubukHatasi: n => `Araç çubuğu: ${n}`,
    durumHatasi: n => `Durum değiştirilemedi: ${n}`,
    adHatasi: n => `Hesap adı kaydedilemedi: ${n}`,
    zatenBurada: 'Zaten bu oturumdasınız.',
    kimlikYok: 'Bu oturumun kimliği bulunamadı; açılamıyor.',
    panoya: c => `Terminalde çalıştırmak için komut panoya kopyalandı: ${c}`,
    digerHesapAciliyor: "Başka hesabın oturumu Claude Desktop'ta açılıyor; şu anki hesaba eklenecek.",
    terminalAciliyor: c => `Terminal oturumu yeni pencerede açılıyor: ${c}`,
    acilamadi: n => `Oturum açılamadı: ${n}`,
  },
}

const de: Metinler = {
  oturumlar: 'Sitzungen',
  cubuguKapat: 'Symbolleiste schließen',
  cubuguGoster: 'Sitzungsleiste anzeigen',
  aramaIpucu: 'Suchen: Titel, Status, Konto, E-Mail, Worktree… (beliebige Wortreihenfolge)',
  ara: 'Suchen',
  ozet: (c, b, t) => `${c} aktiv · ${b} nicht abgeschlossen · ${t} abgeschlossen`,
  taraniyor: n => `wird durchsucht… noch ${n} Einträge`,
  yenile: 'Aktualisieren',
  filtre: { tumu: 'Alle', calisiyor: 'Aktiv', bekliyor: 'Nicht abgeschlossen', tamamlandi: 'Abgeschlossen' },
  hesaplar: 'Konten:',
  buHesap: 'Dieses Konto',
  digerHesap: k => `Anderes Konto ${k}`,
  yeniAd: ['Neuer Name für', '(leer lassen für den Standardnamen):'],
  adOrnegi: 'z. B. Arbeitskonto',
  kaydet: 'Speichern',
  vazgec: 'Abbrechen',
  bosTaraniyor: 'Sitzungen werden durchsucht…',
  bulunamadi: q => `Keine Sitzungen für „${q}“ gefunden.`,
  acikOturumYok: 'Keine offenen Sitzungen in diesem Projekt.',
  suzgecteYok: f => `Keine Sitzungen in diesem Filter (${f}).`,
  dahaFazla: (a, b) => `Mehr anzeigen (${a}/${b})`,
  durum: { calisiyor: 'Läuft', bekliyor: 'Nicht abgeschlossen', tamamlandi: 'Abgeschlossen' },
  elle: '(manuell)',
  elleIsaretlendi: 'manuell markiert',
  kaynak: { masaustu: 'Desktop', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `gemeinsame Unterhaltung: ${a}`,
  worktree: a => `Worktree ${a}`,
  zaman: { az: 'gerade eben', dk: n => `vor ${n} Min.`, sa: n => `vor ${n} Std.`, gun: n => `vor ${n} T.`, ay: n => `vor ${n} Mon.`, yil: n => `vor ${n} J.` },
  buOturum: 'diese Sitzung',
  basliksiz: 'Unbenannte Sitzung',
  durumSozcukleri: { calisiyor: 'läuft aktiv', bekliyor: 'nicht abgeschlossen offen wartet', tamamlandi: 'abgeschlossen fertig erledigt' },
  ayrinti: {
    calisiyor: 'Läuft gerade',
    'onay-bekliyor': 'Wartet auf Freigabe oder Antwort',
    'gonderilmemis-mesaj': 'Hat eine nicht gesendete Nachricht',
    'tur-yarida': 'Durchgang unvollständig',
    'inceleme-bekliyor': 'Wartet auf Ihre Prüfung',
    'sizi-bekliyor': 'Wartet auf Sie',
    hata: 'Mit Fehler beendet',
    kesildi: 'Abgebrochen',
    'ozet-yok': 'Noch keine Zusammenfassung des letzten Durchgangs',
    'durum-yok': 'Keine Statusinformationen',
    'soru-sordu': 'Hat eine Frage gestellt, wartet auf Antwort',
    'sinira-takildi': 'Antwort hat das Längenlimit erreicht',
    'kullanici-durdurdu': 'Vom Benutzer gestoppt',
    yanitsiz: 'Letzte Nachricht unbeantwortet',
    'mesaj-yok': 'Keine Nachrichten',
    'acik-bekliyor': 'Geöffnet, wartet auf eine Nachricht',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Laufende Sitzungsdaten konnten nicht gelesen werden (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Desktop-Sitzungsdaten konnten nicht gelesen werden (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Kontoordner konnte nicht gelesen werden (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Organisationsordner konnte nicht gelesen werden (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Terminal-Sitzungen konnten nicht gelesen werden (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Transkriptordner konnte nicht gelesen werden (${k}): ${n}`,
    tarama: (_k, n) => `Durchsuchen fehlgeschlagen: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Sitzungsbereich konnte nicht geöffnet werden: ${n}`,
    panelHatasi: n => `Sitzungsbereich: ${n}`,
    cubukHatasi: n => `Symbolleiste: ${n}`,
    durumHatasi: n => `Status konnte nicht geändert werden: ${n}`,
    adHatasi: n => `Kontoname konnte nicht gespeichert werden: ${n}`,
    zatenBurada: 'Sie sind bereits in dieser Sitzung.',
    kimlikYok: 'Die ID dieser Sitzung wurde nicht gefunden; sie kann nicht geöffnet werden.',
    panoya: c => `Befehl zum Ausführen im Terminal in die Zwischenablage kopiert: ${c}`,
    digerHesapAciliyor: 'Die Sitzung des anderen Kontos wird in Claude Desktop geöffnet; sie wird dem aktuellen Konto hinzugefügt.',
    terminalAciliyor: c => `Terminal-Sitzung wird in einem neuen Fenster geöffnet: ${c}`,
    acilamadi: n => `Sitzung konnte nicht geöffnet werden: ${n}`,
  },
}

const fr: Metinler = {
  oturumlar: 'Sessions',
  cubuguKapat: 'Fermer la barre',
  cubuguGoster: 'Afficher la barre des sessions',
  aramaIpucu: 'Rechercher : titre, statut, compte, e-mail, worktree… (ordre des mots libre)',
  ara: 'Rechercher',
  ozet: (c, b, t) => `${c} en cours · ${b} non terminées · ${t} terminées`,
  taraniyor: n => `analyse… ${n} éléments restants`,
  yenile: 'Actualiser',
  filtre: { tumu: 'Toutes', calisiyor: 'En cours', bekliyor: 'Non terminées', tamamlandi: 'Terminées' },
  hesaplar: 'Comptes :',
  buHesap: 'Ce compte',
  digerHesap: k => `Autre compte ${k}`,
  yeniAd: ['Nouveau nom pour', '(laisser vide pour le nom par défaut) :'],
  adOrnegi: 'ex. Compte pro',
  kaydet: 'Enregistrer',
  vazgec: 'Annuler',
  bosTaraniyor: 'Analyse des sessions…',
  bulunamadi: q => `Aucune session trouvée pour « ${q} ».`,
  acikOturumYok: 'Aucune session ouverte dans ce projet.',
  suzgecteYok: f => `Aucune session dans ce filtre (${f}).`,
  dahaFazla: (a, b) => `Afficher plus (${a}/${b})`,
  durum: { calisiyor: 'En cours', bekliyor: 'Non terminée', tamamlandi: 'Terminée' },
  elle: '(manuel)',
  elleIsaretlendi: 'marquée manuellement',
  kaynak: { masaustu: 'Bureau', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `conversation partagée : ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'à l’instant', dk: n => `il y a ${n} min`, sa: n => `il y a ${n} h`, gun: n => `il y a ${n} j`, ay: n => `il y a ${n} mois`, yil: n => `il y a ${n} an${n > 1 ? 's' : ''}` },
  buOturum: 'cette session',
  basliksiz: 'Session sans titre',
  durumSozcukleri: { calisiyor: 'en cours active', bekliyor: 'non terminée en attente inachevée', tamamlandi: 'terminée finie' },
  ayrinti: {
    calisiyor: 'En cours d’exécution',
    'onay-bekliyor': 'En attente d’approbation ou de réponse',
    'gonderilmemis-mesaj': 'Message non envoyé',
    'tur-yarida': 'Tour inachevé',
    'inceleme-bekliyor': 'En attente de votre revue',
    'sizi-bekliyor': 'En attente de vous',
    hata: 'Arrêtée sur une erreur',
    kesildi: 'Interrompue',
    'ozet-yok': 'Pas encore de résumé du dernier tour',
    'durum-yok': 'Aucune information de statut',
    'soru-sordu': 'A posé une question, attend une réponse',
    'sinira-takildi': 'Réponse coupée à la limite de longueur',
    'kullanici-durdurdu': 'Arrêtée par l’utilisateur',
    yanitsiz: 'Dernier message sans réponse',
    'mesaj-yok': 'Aucun message',
    'acik-bekliyor': 'Ouverte, en attente d’un message',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Impossible de lire les sessions en cours (${k}) : ${n}`,
    'masaustu-okunamadi': (k, n) => `Impossible de lire les sessions du bureau (${k}) : ${n}`,
    'hesap-okunamadi': (k, n) => `Impossible de lire le dossier du compte (${k}) : ${n}`,
    'kurulus-okunamadi': (k, n) => `Impossible de lire le dossier de l’organisation (${k}) : ${n}`,
    'terminal-okunamadi': (k, n) => `Impossible de lire les sessions du terminal (${k}) : ${n}`,
    'transkript-okunamadi': (k, n) => `Impossible de lire le dossier des transcriptions (${k}) : ${n}`,
    tarama: (_k, n) => `Échec de l’analyse : ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Impossible d’ouvrir le panneau des sessions : ${n}`,
    panelHatasi: n => `Panneau des sessions : ${n}`,
    cubukHatasi: n => `Barre d’outils : ${n}`,
    durumHatasi: n => `Impossible de changer le statut : ${n}`,
    adHatasi: n => `Impossible d’enregistrer le nom du compte : ${n}`,
    zatenBurada: 'Vous êtes déjà dans cette session.',
    kimlikYok: 'Identifiant de session introuvable ; impossible de l’ouvrir.',
    panoya: c => `Commande copiée dans le presse-papiers pour le terminal : ${c}`,
    digerHesapAciliyor: 'Ouverture de la session de l’autre compte dans Claude Desktop ; elle sera ajoutée au compte actuel.',
    terminalAciliyor: c => `Ouverture de la session du terminal dans une nouvelle fenêtre : ${c}`,
    acilamadi: n => `Impossible d’ouvrir la session : ${n}`,
  },
}

const es: Metinler = {
  oturumlar: 'Sesiones',
  cubuguKapat: 'Cerrar barra',
  cubuguGoster: 'Mostrar barra de sesiones',
  aramaIpucu: 'Buscar: título, estado, cuenta, correo, worktree… (cualquier orden de palabras)',
  ara: 'Buscar',
  ozet: (c, b, t) => `${c} en curso · ${b} sin terminar · ${t} terminadas`,
  taraniyor: n => `analizando… quedan ${n} registros`,
  yenile: 'Actualizar',
  filtre: { tumu: 'Todas', calisiyor: 'En curso', bekliyor: 'Sin terminar', tamamlandi: 'Terminadas' },
  hesaplar: 'Cuentas:',
  buHesap: 'Esta cuenta',
  digerHesap: k => `Otra cuenta ${k}`,
  yeniAd: ['Nuevo nombre para', '(déjalo vacío para usar el nombre predeterminado):'],
  adOrnegi: 'p. ej. Cuenta de trabajo',
  kaydet: 'Guardar',
  vazgec: 'Cancelar',
  bosTaraniyor: 'Analizando sesiones…',
  bulunamadi: q => `No se encontraron sesiones para «${q}».`,
  acikOturumYok: 'No hay sesiones abiertas en este proyecto.',
  suzgecteYok: f => `No hay sesiones en este filtro (${f}).`,
  dahaFazla: (a, b) => `Mostrar más (${a}/${b})`,
  durum: { calisiyor: 'En curso', bekliyor: 'Sin terminar', tamamlandi: 'Terminada' },
  elle: '(manual)',
  elleIsaretlendi: 'marcada manualmente',
  kaynak: { masaustu: 'Escritorio', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `conversación compartida: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'ahora mismo', dk: n => `hace ${n} min`, sa: n => `hace ${n} h`, gun: n => `hace ${n} d`, ay: n => `hace ${n} ${n === 1 ? 'mes' : 'meses'}`, yil: n => `hace ${n} ${n === 1 ? 'año' : 'años'}` },
  buOturum: 'esta sesión',
  basliksiz: 'Sesión sin título',
  durumSozcukleri: { calisiyor: 'en curso activa', bekliyor: 'sin terminar pendiente esperando', tamamlandi: 'terminada completada hecha' },
  ayrinti: {
    calisiyor: 'Ejecutándose ahora',
    'onay-bekliyor': 'Esperando aprobación o respuesta',
    'gonderilmemis-mesaj': 'Tiene un mensaje sin enviar',
    'tur-yarida': 'Turno sin terminar',
    'inceleme-bekliyor': 'Esperando tu revisión',
    'sizi-bekliyor': 'Esperándote',
    hata: 'Detenida por un error',
    kesildi: 'Interrumpida',
    'ozet-yok': 'Aún no hay resumen del último turno',
    'durum-yok': 'Sin información de estado',
    'soru-sordu': 'Hizo una pregunta, espera respuesta',
    'sinira-takildi': 'La respuesta llegó al límite de longitud',
    'kullanici-durdurdu': 'Detenida por el usuario',
    yanitsiz: 'Último mensaje sin respuesta',
    'mesaj-yok': 'Sin mensajes',
    'acik-bekliyor': 'Abierta, esperando un mensaje',
  },
  hata: {
    'canli-okunamadi': (k, n) => `No se pudieron leer los registros de sesiones en curso (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `No se pudieron leer los registros de sesiones de escritorio (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `No se pudo leer la carpeta de la cuenta (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `No se pudo leer la carpeta de la organización (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `No se pudieron leer las sesiones de terminal (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `No se pudo leer la carpeta de transcripciones (${k}): ${n}`,
    tarama: (_k, n) => `Falló el análisis: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `No se pudo abrir el panel de sesiones: ${n}`,
    panelHatasi: n => `Panel de sesiones: ${n}`,
    cubukHatasi: n => `Barra de herramientas: ${n}`,
    durumHatasi: n => `No se pudo cambiar el estado: ${n}`,
    adHatasi: n => `No se pudo guardar el nombre de la cuenta: ${n}`,
    zatenBurada: 'Ya estás en esta sesión.',
    kimlikYok: 'No se encontró el ID de esta sesión; no se puede abrir.',
    panoya: c => `Comando copiado al portapapeles para ejecutarlo en una terminal: ${c}`,
    digerHesapAciliyor: 'Abriendo la sesión de la otra cuenta en Claude Desktop; se añadirá a la cuenta actual.',
    terminalAciliyor: c => `Abriendo la sesión de terminal en una ventana nueva: ${c}`,
    acilamadi: n => `No se pudo abrir la sesión: ${n}`,
  },
}

const it: Metinler = {
  oturumlar: 'Sessioni',
  cubuguKapat: 'Chiudi barra',
  cubuguGoster: 'Mostra barra delle sessioni',
  aramaIpucu: 'Cerca: titolo, stato, account, email, worktree… (qualsiasi ordine delle parole)',
  ara: 'Cerca',
  ozet: (c, b, t) => `${c} in corso · ${b} non completate · ${t} completate`,
  taraniyor: n => `analisi… ${n} voci rimanenti`,
  yenile: 'Aggiorna',
  filtre: { tumu: 'Tutte', calisiyor: 'In corso', bekliyor: 'Non completate', tamamlandi: 'Completate' },
  hesaplar: 'Account:',
  buHesap: 'Questo account',
  digerHesap: k => `Altro account ${k}`,
  yeniAd: ['Nuovo nome per', '(lascia vuoto per il nome predefinito):'],
  adOrnegi: 'es. Account di lavoro',
  kaydet: 'Salva',
  vazgec: 'Annulla',
  bosTaraniyor: 'Analisi delle sessioni…',
  bulunamadi: q => `Nessuna sessione trovata per «${q}».`,
  acikOturumYok: 'Nessuna sessione aperta in questo progetto.',
  suzgecteYok: f => `Nessuna sessione in questo filtro (${f}).`,
  dahaFazla: (a, b) => `Mostra altro (${a}/${b})`,
  durum: { calisiyor: 'In corso', bekliyor: 'Non completata', tamamlandi: 'Completata' },
  elle: '(manuale)',
  elleIsaretlendi: 'segnata manualmente',
  kaynak: { masaustu: 'Desktop', terminal: 'Terminale', vscode: 'VS Code' },
  ortakKonusma: a => `conversazione condivisa: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'proprio ora', dk: n => `${n} min fa`, sa: n => `${n} h fa`, gun: n => `${n} g fa`, ay: n => `${n} ${n === 1 ? 'mese' : 'mesi'} fa`, yil: n => `${n} ${n === 1 ? 'anno' : 'anni'} fa` },
  buOturum: 'questa sessione',
  basliksiz: 'Sessione senza titolo',
  durumSozcukleri: { calisiyor: 'in corso attiva', bekliyor: 'non completata in attesa', tamamlandi: 'completata finita' },
  ayrinti: {
    calisiyor: 'In esecuzione ora',
    'onay-bekliyor': 'In attesa di approvazione o risposta',
    'gonderilmemis-mesaj': 'Ha un messaggio non inviato',
    'tur-yarida': 'Turno non completato',
    'inceleme-bekliyor': 'In attesa della tua revisione',
    'sizi-bekliyor': 'In attesa di te',
    hata: 'Interrotta per un errore',
    kesildi: 'Interrotta',
    'ozet-yok': 'Nessun riepilogo dell’ultimo turno',
    'durum-yok': 'Nessuna informazione sullo stato',
    'soru-sordu': 'Ha fatto una domanda, attende risposta',
    'sinira-takildi': 'La risposta ha raggiunto il limite di lunghezza',
    'kullanici-durdurdu': 'Interrotta dall’utente',
    yanitsiz: 'Ultimo messaggio senza risposta',
    'mesaj-yok': 'Nessun messaggio',
    'acik-bekliyor': 'Aperta, in attesa di un messaggio',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Impossibile leggere le sessioni in esecuzione (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Impossibile leggere le sessioni desktop (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Impossibile leggere la cartella dell’account (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Impossibile leggere la cartella dell’organizzazione (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Impossibile leggere le sessioni del terminale (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Impossibile leggere la cartella delle trascrizioni (${k}): ${n}`,
    tarama: (_k, n) => `Analisi non riuscita: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Impossibile aprire il pannello delle sessioni: ${n}`,
    panelHatasi: n => `Pannello delle sessioni: ${n}`,
    cubukHatasi: n => `Barra degli strumenti: ${n}`,
    durumHatasi: n => `Impossibile cambiare lo stato: ${n}`,
    adHatasi: n => `Impossibile salvare il nome dell’account: ${n}`,
    zatenBurada: 'Sei già in questa sessione.',
    kimlikYok: 'ID della sessione non trovato; impossibile aprirla.',
    panoya: c => `Comando copiato negli appunti da eseguire in un terminale: ${c}`,
    digerHesapAciliyor: 'Apertura della sessione dell’altro account in Claude Desktop; verrà aggiunta all’account attuale.',
    terminalAciliyor: c => `Apertura della sessione del terminale in una nuova finestra: ${c}`,
    acilamadi: n => `Impossibile aprire la sessione: ${n}`,
  },
}

const pt: Metinler = {
  oturumlar: 'Sessões',
  cubuguKapat: 'Fechar barra',
  cubuguGoster: 'Mostrar barra de sessões',
  aramaIpucu: 'Pesquisar: título, status, conta, e-mail, worktree… (qualquer ordem de palavras)',
  ara: 'Pesquisar',
  ozet: (c, b, t) => `${c} em andamento · ${b} não concluídas · ${t} concluídas`,
  taraniyor: n => `verificando… faltam ${n} registros`,
  yenile: 'Atualizar',
  filtre: { tumu: 'Todas', calisiyor: 'Em andamento', bekliyor: 'Não concluídas', tamamlandi: 'Concluídas' },
  hesaplar: 'Contas:',
  buHesap: 'Esta conta',
  digerHesap: k => `Outra conta ${k}`,
  yeniAd: ['Novo nome para', '(deixe vazio para o nome padrão):'],
  adOrnegi: 'ex.: Conta de trabalho',
  kaydet: 'Salvar',
  vazgec: 'Cancelar',
  bosTaraniyor: 'Verificando sessões…',
  bulunamadi: q => `Nenhuma sessão encontrada para "${q}".`,
  acikOturumYok: 'Nenhuma sessão aberta neste projeto.',
  suzgecteYok: f => `Nenhuma sessão neste filtro (${f}).`,
  dahaFazla: (a, b) => `Mostrar mais (${a}/${b})`,
  durum: { calisiyor: 'Em andamento', bekliyor: 'Não concluída', tamamlandi: 'Concluída' },
  elle: '(manual)',
  elleIsaretlendi: 'marcada manualmente',
  kaynak: { masaustu: 'Desktop', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `conversa compartilhada: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'agora mesmo', dk: n => `há ${n} min`, sa: n => `há ${n} h`, gun: n => `há ${n} d`, ay: n => `há ${n} ${n === 1 ? 'mês' : 'meses'}`, yil: n => `há ${n} ${n === 1 ? 'ano' : 'anos'}` },
  buOturum: 'esta sessão',
  basliksiz: 'Sessão sem título',
  durumSozcukleri: { calisiyor: 'em andamento ativa', bekliyor: 'não concluída pendente aguardando', tamamlandi: 'concluída finalizada feita' },
  ayrinti: {
    calisiyor: 'Em execução agora',
    'onay-bekliyor': 'Aguardando aprovação ou resposta',
    'gonderilmemis-mesaj': 'Tem uma mensagem não enviada',
    'tur-yarida': 'Turno não concluído',
    'inceleme-bekliyor': 'Aguardando sua revisão',
    'sizi-bekliyor': 'Aguardando você',
    hata: 'Parou com um erro',
    kesildi: 'Interrompida',
    'ozet-yok': 'Ainda sem resumo do último turno',
    'durum-yok': 'Sem informações de status',
    'soru-sordu': 'Fez uma pergunta, aguardando resposta',
    'sinira-takildi': 'A resposta atingiu o limite de tamanho',
    'kullanici-durdurdu': 'Interrompida pelo usuário',
    yanitsiz: 'Última mensagem sem resposta',
    'mesaj-yok': 'Sem mensagens',
    'acik-bekliyor': 'Aberta, aguardando uma mensagem',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Não foi possível ler as sessões em execução (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Não foi possível ler as sessões do desktop (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Não foi possível ler a pasta da conta (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Não foi possível ler a pasta da organização (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Não foi possível ler as sessões do terminal (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Não foi possível ler a pasta de transcrições (${k}): ${n}`,
    tarama: (_k, n) => `Falha na verificação: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Não foi possível abrir o painel de sessões: ${n}`,
    panelHatasi: n => `Painel de sessões: ${n}`,
    cubukHatasi: n => `Barra de ferramentas: ${n}`,
    durumHatasi: n => `Não foi possível alterar o status: ${n}`,
    adHatasi: n => `Não foi possível salvar o nome da conta: ${n}`,
    zatenBurada: 'Você já está nesta sessão.',
    kimlikYok: 'ID da sessão não encontrado; não é possível abri-la.',
    panoya: c => `Comando copiado para a área de transferência para executar em um terminal: ${c}`,
    digerHesapAciliyor: 'Abrindo a sessão da outra conta no Claude Desktop; ela será adicionada à conta atual.',
    terminalAciliyor: c => `Abrindo a sessão do terminal em uma nova janela: ${c}`,
    acilamadi: n => `Não foi possível abrir a sessão: ${n}`,
  },
}

const nl: Metinler = {
  oturumlar: 'Sessies',
  cubuguKapat: 'Werkbalk sluiten',
  cubuguGoster: 'Sessiebalk tonen',
  aramaIpucu: 'Zoeken: titel, status, account, e-mail, worktree… (willekeurige woordvolgorde)',
  ara: 'Zoeken',
  ozet: (c, b, t) => `${c} actief · ${b} niet voltooid · ${t} voltooid`,
  taraniyor: n => `bezig met scannen… nog ${n} items`,
  yenile: 'Vernieuwen',
  filtre: { tumu: 'Alle', calisiyor: 'Actief', bekliyor: 'Niet voltooid', tamamlandi: 'Voltooid' },
  hesaplar: 'Accounts:',
  buHesap: 'Dit account',
  digerHesap: k => `Ander account ${k}`,
  yeniAd: ['Nieuwe naam voor', '(leeg laten voor de standaardnaam):'],
  adOrnegi: 'bijv. Werkaccount',
  kaydet: 'Opslaan',
  vazgec: 'Annuleren',
  bosTaraniyor: 'Sessies worden gescand…',
  bulunamadi: q => `Geen sessies gevonden voor "${q}".`,
  acikOturumYok: 'Geen open sessies in dit project.',
  suzgecteYok: f => `Geen sessies in dit filter (${f}).`,
  dahaFazla: (a, b) => `Meer tonen (${a}/${b})`,
  durum: { calisiyor: 'Actief', bekliyor: 'Niet voltooid', tamamlandi: 'Voltooid' },
  elle: '(handmatig)',
  elleIsaretlendi: 'handmatig gemarkeerd',
  kaynak: { masaustu: 'Desktop', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `gedeeld gesprek: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'zojuist', dk: n => `${n} min geleden`, sa: n => `${n} u geleden`, gun: n => `${n} d geleden`, ay: n => `${n} mnd geleden`, yil: n => `${n} jr geleden` },
  buOturum: 'deze sessie',
  basliksiz: 'Naamloze sessie',
  durumSozcukleri: { calisiyor: 'actief bezig', bekliyor: 'niet voltooid wachtend open', tamamlandi: 'voltooid klaar' },
  ayrinti: {
    calisiyor: 'Nu actief',
    'onay-bekliyor': 'Wacht op goedkeuring of antwoord',
    'gonderilmemis-mesaj': 'Heeft een niet-verzonden bericht',
    'tur-yarida': 'Beurt niet afgerond',
    'inceleme-bekliyor': 'Wacht op je beoordeling',
    'sizi-bekliyor': 'Wacht op jou',
    hata: 'Gestopt met een fout',
    kesildi: 'Onderbroken',
    'ozet-yok': 'Nog geen samenvatting van de laatste beurt',
    'durum-yok': 'Geen statusinformatie',
    'soru-sordu': 'Heeft een vraag gesteld, wacht op antwoord',
    'sinira-takildi': 'Antwoord bereikte de lengtelimiet',
    'kullanici-durdurdu': 'Gestopt door de gebruiker',
    yanitsiz: 'Laatste bericht onbeantwoord',
    'mesaj-yok': 'Geen berichten',
    'acik-bekliyor': 'Open, wacht op een bericht',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Kan actieve sessies niet lezen (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Kan desktopsessies niet lezen (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Kan accountmap niet lezen (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Kan organisatiemap niet lezen (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Kan terminalsessies niet lezen (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Kan transcriptmap niet lezen (${k}): ${n}`,
    tarama: (_k, n) => `Scannen mislukt: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Kan het sessiepaneel niet openen: ${n}`,
    panelHatasi: n => `Sessiepaneel: ${n}`,
    cubukHatasi: n => `Werkbalk: ${n}`,
    durumHatasi: n => `Kan de status niet wijzigen: ${n}`,
    adHatasi: n => `Kan de accountnaam niet opslaan: ${n}`,
    zatenBurada: 'Je bent al in deze sessie.',
    kimlikYok: 'ID van deze sessie niet gevonden; kan niet worden geopend.',
    panoya: c => `Opdracht naar het klembord gekopieerd om in een terminal uit te voeren: ${c}`,
    digerHesapAciliyor: 'De sessie van het andere account wordt geopend in Claude Desktop; deze wordt aan het huidige account toegevoegd.',
    terminalAciliyor: c => `Terminalsessie wordt in een nieuw venster geopend: ${c}`,
    acilamadi: n => `Kan de sessie niet openen: ${n}`,
  },
}

const ru: Metinler = {
  oturumlar: 'Сеансы',
  cubuguKapat: 'Закрыть панель',
  cubuguGoster: 'Показать панель сеансов',
  aramaIpucu: 'Поиск: название, статус, аккаунт, почта, worktree… (любой порядок слов)',
  ara: 'Найти',
  ozet: (c, b, t) => `выполняется: ${c} · не завершено: ${b} · завершено: ${t}`,
  taraniyor: n => `сканирование… осталось записей: ${n}`,
  yenile: 'Обновить',
  filtre: { tumu: 'Все', calisiyor: 'Выполняются', bekliyor: 'Не завершены', tamamlandi: 'Завершены' },
  hesaplar: 'Аккаунты:',
  buHesap: 'Этот аккаунт',
  digerHesap: k => `Другой аккаунт ${k}`,
  yeniAd: ['Новое имя для', '(оставьте пустым для имени по умолчанию):'],
  adOrnegi: 'напр. Рабочий аккаунт',
  kaydet: 'Сохранить',
  vazgec: 'Отмена',
  bosTaraniyor: 'Сканирование сеансов…',
  bulunamadi: q => `По запросу «${q}» сеансы не найдены.`,
  acikOturumYok: 'В этом проекте нет открытых сеансов.',
  suzgecteYok: f => `Нет сеансов в этом фильтре (${f}).`,
  dahaFazla: (a, b) => `Показать ещё (${a}/${b})`,
  durum: { calisiyor: 'Выполняется', bekliyor: 'Не завершён', tamamlandi: 'Завершён' },
  elle: '(вручную)',
  elleIsaretlendi: 'отмечен вручную',
  kaynak: { masaustu: 'Десктоп', terminal: 'Терминал', vscode: 'VS Code' },
  ortakKonusma: a => `общий диалог: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'только что', dk: n => `${n} мин назад`, sa: n => `${n} ч назад`, gun: n => `${n} дн. назад`, ay: n => `${n} мес. назад`, yil: n => `${n} г. назад` },
  buOturum: 'этот сеанс',
  basliksiz: 'Сеанс без названия',
  durumSozcukleri: { calisiyor: 'выполняется активен', bekliyor: 'не завершён ожидает', tamamlandi: 'завершён готово' },
  ayrinti: {
    calisiyor: 'Выполняется сейчас',
    'onay-bekliyor': 'Ждёт одобрения или ответа',
    'gonderilmemis-mesaj': 'Есть неотправленное сообщение',
    'tur-yarida': 'Ход не завершён',
    'inceleme-bekliyor': 'Ждёт вашей проверки',
    'sizi-bekliyor': 'Ждёт вас',
    hata: 'Остановлен из-за ошибки',
    kesildi: 'Прерван',
    'ozet-yok': 'Сводки последнего хода пока нет',
    'durum-yok': 'Нет сведений о статусе',
    'soru-sordu': 'Задал вопрос, ждёт ответа',
    'sinira-takildi': 'Ответ упёрся в ограничение длины',
    'kullanici-durdurdu': 'Остановлен пользователем',
    yanitsiz: 'Последнее сообщение без ответа',
    'mesaj-yok': 'Нет сообщений',
    'acik-bekliyor': 'Открыт, ждёт сообщения',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Не удалось прочитать записи выполняющихся сеансов (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Не удалось прочитать записи сеансов приложения (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Не удалось прочитать папку аккаунта (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Не удалось прочитать папку организации (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Не удалось прочитать сеансы терминала (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Не удалось прочитать папку расшифровок (${k}): ${n}`,
    tarama: (_k, n) => `Сканирование не удалось: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Не удалось открыть панель сеансов: ${n}`,
    panelHatasi: n => `Панель сеансов: ${n}`,
    cubukHatasi: n => `Панель инструментов: ${n}`,
    durumHatasi: n => `Не удалось изменить статус: ${n}`,
    adHatasi: n => `Не удалось сохранить имя аккаунта: ${n}`,
    zatenBurada: 'Вы уже в этом сеансе.',
    kimlikYok: 'ID сеанса не найден; открыть нельзя.',
    panoya: c => `Команда для терминала скопирована в буфер обмена: ${c}`,
    digerHesapAciliyor: 'Сеанс другого аккаунта открывается в Claude Desktop; он будет добавлен в текущий аккаунт.',
    terminalAciliyor: c => `Сеанс терминала открывается в новом окне: ${c}`,
    acilamadi: n => `Не удалось открыть сеанс: ${n}`,
  },
}

const uk: Metinler = {
  oturumlar: 'Сеанси',
  cubuguKapat: 'Закрити панель',
  cubuguGoster: 'Показати панель сеансів',
  aramaIpucu: 'Пошук: назва, статус, акаунт, пошта, worktree… (будь-який порядок слів)',
  ara: 'Знайти',
  ozet: (c, b, t) => `виконуються: ${c} · не завершено: ${b} · завершено: ${t}`,
  taraniyor: n => `сканування… залишилось записів: ${n}`,
  yenile: 'Оновити',
  filtre: { tumu: 'Усі', calisiyor: 'Виконуються', bekliyor: 'Не завершені', tamamlandi: 'Завершені' },
  hesaplar: 'Акаунти:',
  buHesap: 'Цей акаунт',
  digerHesap: k => `Інший акаунт ${k}`,
  yeniAd: ['Нова назва для', '(залиште порожнім для назви за замовчуванням):'],
  adOrnegi: 'напр. Робочий акаунт',
  kaydet: 'Зберегти',
  vazgec: 'Скасувати',
  bosTaraniyor: 'Сканування сеансів…',
  bulunamadi: q => `За запитом «${q}» сеансів не знайдено.`,
  acikOturumYok: 'У цьому проєкті немає відкритих сеансів.',
  suzgecteYok: f => `Немає сеансів у цьому фільтрі (${f}).`,
  dahaFazla: (a, b) => `Показати більше (${a}/${b})`,
  durum: { calisiyor: 'Виконується', bekliyor: 'Не завершено', tamamlandi: 'Завершено' },
  elle: '(вручну)',
  elleIsaretlendi: 'позначено вручну',
  kaynak: { masaustu: 'Десктоп', terminal: 'Термінал', vscode: 'VS Code' },
  ortakKonusma: a => `спільна розмова: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'щойно', dk: n => `${n} хв тому`, sa: n => `${n} год тому`, gun: n => `${n} дн. тому`, ay: n => `${n} міс. тому`, yil: n => `${n} р. тому` },
  buOturum: 'цей сеанс',
  basliksiz: 'Сеанс без назви',
  durumSozcukleri: { calisiyor: 'виконується активний', bekliyor: 'не завершено очікує', tamamlandi: 'завершено готово' },
  ayrinti: {
    calisiyor: 'Виконується зараз',
    'onay-bekliyor': 'Чекає на схвалення або відповідь',
    'gonderilmemis-mesaj': 'Має невідправлене повідомлення',
    'tur-yarida': 'Хід не завершено',
    'inceleme-bekliyor': 'Чекає на вашу перевірку',
    'sizi-bekliyor': 'Чекає на вас',
    hata: 'Зупинено через помилку',
    kesildi: 'Перервано',
    'ozet-yok': 'Підсумку останнього ходу ще немає',
    'durum-yok': 'Немає даних про статус',
    'soru-sordu': 'Поставив запитання, чекає на відповідь',
    'sinira-takildi': 'Відповідь досягла обмеження довжини',
    'kullanici-durdurdu': 'Зупинено користувачем',
    yanitsiz: 'Останнє повідомлення без відповіді',
    'mesaj-yok': 'Немає повідомлень',
    'acik-bekliyor': 'Відкрито, чекає на повідомлення',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Не вдалося прочитати записи сеансів, що виконуються (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Не вдалося прочитати записи сеансів застосунку (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Не вдалося прочитати теку акаунта (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Не вдалося прочитати теку організації (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Не вдалося прочитати сеанси терміналу (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Не вдалося прочитати теку розшифровок (${k}): ${n}`,
    tarama: (_k, n) => `Сканування не вдалося: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Не вдалося відкрити панель сеансів: ${n}`,
    panelHatasi: n => `Панель сеансів: ${n}`,
    cubukHatasi: n => `Панель інструментів: ${n}`,
    durumHatasi: n => `Не вдалося змінити статус: ${n}`,
    adHatasi: n => `Не вдалося зберегти назву акаунта: ${n}`,
    zatenBurada: 'Ви вже в цьому сеансі.',
    kimlikYok: 'ID сеансу не знайдено; відкрити неможливо.',
    panoya: c => `Команду для терміналу скопійовано в буфер обміну: ${c}`,
    digerHesapAciliyor: 'Сеанс іншого акаунта відкривається в Claude Desktop; його буде додано до поточного акаунта.',
    terminalAciliyor: c => `Сеанс терміналу відкривається в новому вікні: ${c}`,
    acilamadi: n => `Не вдалося відкрити сеанс: ${n}`,
  },
}

const ja: Metinler = {
  oturumlar: 'セッション',
  cubuguKapat: 'ツールバーを閉じる',
  cubuguGoster: 'セッションバーを表示',
  aramaIpucu: '検索: タイトル、状態、アカウント、メール、worktree…（語順は自由）',
  ara: '検索',
  ozet: (c, b, t) => `実行中 ${c} · 未完了 ${b} · 完了 ${t}`,
  taraniyor: n => `スキャン中… 残り ${n} 件`,
  yenile: '更新',
  filtre: { tumu: 'すべて', calisiyor: '実行中', bekliyor: '未完了', tamamlandi: '完了' },
  hesaplar: 'アカウント:',
  buHesap: 'このアカウント',
  digerHesap: k => `別のアカウント ${k}`,
  yeniAd: ['', 'の新しい名前（空欄にすると既定の名前を表示）:'],
  adOrnegi: '例: 仕事用アカウント',
  kaydet: '保存',
  vazgec: 'キャンセル',
  bosTaraniyor: 'セッションをスキャン中…',
  bulunamadi: q => `「${q}」に一致するセッションはありません。`,
  acikOturumYok: 'このプロジェクトに開いているセッションはありません。',
  suzgecteYok: f => `このフィルター（${f}）にセッションはありません。`,
  dahaFazla: (a, b) => `さらに表示（${a}/${b}）`,
  durum: { calisiyor: '実行中', bekliyor: '未完了', tamamlandi: '完了' },
  elle: '（手動）',
  elleIsaretlendi: '手動でマーク',
  kaynak: { masaustu: 'デスクトップ', terminal: 'ターミナル', vscode: 'VS Code' },
  ortakKonusma: a => `共有の会話: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'たった今', dk: n => `${n} 分前`, sa: n => `${n} 時間前`, gun: n => `${n} 日前`, ay: n => `${n} か月前`, yil: n => `${n} 年前` },
  buOturum: 'このセッション',
  basliksiz: '無題のセッション',
  durumSozcukleri: { calisiyor: '実行中 アクティブ', bekliyor: '未完了 待機中', tamamlandi: '完了 終了' },
  ayrinti: {
    calisiyor: '現在実行中',
    'onay-bekliyor': '承認または返信待ち',
    'gonderilmemis-mesaj': '未送信のメッセージがあります',
    'tur-yarida': 'ターンが途中で止まっています',
    'inceleme-bekliyor': 'レビュー待ち',
    'sizi-bekliyor': 'あなたの対応待ち',
    hata: 'エラーで停止しました',
    kesildi: '中断されました',
    'ozet-yok': '前回のターンの要約はまだありません',
    'durum-yok': '状態の情報がありません',
    'soru-sordu': '質問して返信を待っています',
    'sinira-takildi': '応答が長さの上限に達しました',
    'kullanici-durdurdu': 'ユーザーが停止しました',
    yanitsiz: '最後のメッセージに返信がありません',
    'mesaj-yok': 'メッセージがありません',
    'acik-bekliyor': '開いています（メッセージ待ち）',
  },
  hata: {
    'canli-okunamadi': (k, n) => `実行中のセッション記録を読み込めません（${k}）: ${n}`,
    'masaustu-okunamadi': (k, n) => `デスクトップのセッション記録を読み込めません（${k}）: ${n}`,
    'hesap-okunamadi': (k, n) => `アカウントフォルダーを読み込めません（${k}）: ${n}`,
    'kurulus-okunamadi': (k, n) => `組織フォルダーを読み込めません（${k}）: ${n}`,
    'terminal-okunamadi': (k, n) => `ターミナルのセッションを読み込めません（${k}）: ${n}`,
    'transkript-okunamadi': (k, n) => `トランスクリプトフォルダーを読み込めません（${k}）: ${n}`,
    tarama: (_k, n) => `スキャンに失敗しました: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `セッションパネルを開けません: ${n}`,
    panelHatasi: n => `セッションパネル: ${n}`,
    cubukHatasi: n => `ツールバー: ${n}`,
    durumHatasi: n => `状態を変更できません: ${n}`,
    adHatasi: n => `アカウント名を保存できません: ${n}`,
    zatenBurada: 'すでにこのセッションにいます。',
    kimlikYok: 'このセッションの ID が見つからないため開けません。',
    panoya: c => `ターミナルで実行するコマンドをクリップボードにコピーしました: ${c}`,
    digerHesapAciliyor: '別のアカウントのセッションを Claude Desktop で開いています。現在のアカウントに追加されます。',
    terminalAciliyor: c => `ターミナルのセッションを新しいウィンドウで開いています: ${c}`,
    acilamadi: n => `セッションを開けません: ${n}`,
  },
}

const ko: Metinler = {
  oturumlar: '세션',
  cubuguKapat: '도구 모음 닫기',
  cubuguGoster: '세션 막대 표시',
  aramaIpucu: '검색: 제목, 상태, 계정, 이메일, worktree… (단어 순서 무관)',
  ara: '검색',
  ozet: (c, b, t) => `실행 중 ${c} · 미완료 ${b} · 완료 ${t}`,
  taraniyor: n => `스캔 중… ${n}개 남음`,
  yenile: '새로 고침',
  filtre: { tumu: '전체', calisiyor: '실행 중', bekliyor: '미완료', tamamlandi: '완료' },
  hesaplar: '계정:',
  buHesap: '이 계정',
  digerHesap: k => `다른 계정 ${k}`,
  yeniAd: ['', '의 새 이름 (비워 두면 기본 이름 표시):'],
  adOrnegi: '예: 업무용 계정',
  kaydet: '저장',
  vazgec: '취소',
  bosTaraniyor: '세션 스캔 중…',
  bulunamadi: q => `"${q}"에 해당하는 세션이 없습니다.`,
  acikOturumYok: '이 프로젝트에 열린 세션이 없습니다.',
  suzgecteYok: f => `이 필터(${f})에 세션이 없습니다.`,
  dahaFazla: (a, b) => `더 보기 (${a}/${b})`,
  durum: { calisiyor: '실행 중', bekliyor: '미완료', tamamlandi: '완료' },
  elle: '(수동)',
  elleIsaretlendi: '수동으로 표시됨',
  kaynak: { masaustu: '데스크톱', terminal: '터미널', vscode: 'VS Code' },
  ortakKonusma: a => `공유 대화: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: '방금', dk: n => `${n}분 전`, sa: n => `${n}시간 전`, gun: n => `${n}일 전`, ay: n => `${n}개월 전`, yil: n => `${n}년 전` },
  buOturum: '이 세션',
  basliksiz: '제목 없는 세션',
  durumSozcukleri: { calisiyor: '실행 중 활성', bekliyor: '미완료 대기', tamamlandi: '완료 끝' },
  ayrinti: {
    calisiyor: '지금 실행 중',
    'onay-bekliyor': '승인 또는 답변 대기 중',
    'gonderilmemis-mesaj': '보내지 않은 메시지가 있음',
    'tur-yarida': '턴이 끝나지 않음',
    'inceleme-bekliyor': '검토 대기 중',
    'sizi-bekliyor': '사용자 대기 중',
    hata: '오류로 중지됨',
    kesildi: '중단됨',
    'ozet-yok': '마지막 턴 요약이 아직 없음',
    'durum-yok': '상태 정보 없음',
    'soru-sordu': '질문하고 답변을 기다리는 중',
    'sinira-takildi': '응답이 길이 제한에 도달함',
    'kullanici-durdurdu': '사용자가 중지함',
    yanitsiz: '마지막 메시지에 답변 없음',
    'mesaj-yok': '메시지 없음',
    'acik-bekliyor': '열려 있음, 메시지 대기 중',
  },
  hata: {
    'canli-okunamadi': (k, n) => `실행 중인 세션 기록을 읽을 수 없음 (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `데스크톱 세션 기록을 읽을 수 없음 (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `계정 폴더를 읽을 수 없음 (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `조직 폴더를 읽을 수 없음 (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `터미널 세션을 읽을 수 없음 (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `대화 기록 폴더를 읽을 수 없음 (${k}): ${n}`,
    tarama: (_k, n) => `스캔 실패: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `세션 패널을 열 수 없음: ${n}`,
    panelHatasi: n => `세션 패널: ${n}`,
    cubukHatasi: n => `도구 모음: ${n}`,
    durumHatasi: n => `상태를 변경할 수 없음: ${n}`,
    adHatasi: n => `계정 이름을 저장할 수 없음: ${n}`,
    zatenBurada: '이미 이 세션에 있습니다.',
    kimlikYok: '이 세션의 ID를 찾을 수 없어 열 수 없습니다.',
    panoya: c => `터미널에서 실행할 명령을 클립보드에 복사했습니다: ${c}`,
    digerHesapAciliyor: '다른 계정의 세션을 Claude Desktop에서 여는 중입니다. 현재 계정에 추가됩니다.',
    terminalAciliyor: c => `터미널 세션을 새 창에서 여는 중: ${c}`,
    acilamadi: n => `세션을 열 수 없음: ${n}`,
  },
}

const zhHans: Metinler = {
  oturumlar: '会话',
  cubuguKapat: '关闭工具栏',
  cubuguGoster: '显示会话栏',
  aramaIpucu: '搜索：标题、状态、账户、邮箱、worktree…（词序不限）',
  ara: '搜索',
  ozet: (c, b, t) => `运行中 ${c} · 未完成 ${b} · 已完成 ${t}`,
  taraniyor: n => `扫描中… 剩余 ${n} 条`,
  yenile: '刷新',
  filtre: { tumu: '全部', calisiyor: '运行中', bekliyor: '未完成', tamamlandi: '已完成' },
  hesaplar: '账户：',
  buHesap: '此账户',
  digerHesap: k => `其他账户 ${k}`,
  yeniAd: ['为', '设置新名称（留空则显示默认名称）：'],
  adOrnegi: '例如：工作账户',
  kaydet: '保存',
  vazgec: '取消',
  bosTaraniyor: '正在扫描会话…',
  bulunamadi: q => `未找到与“${q}”匹配的会话。`,
  acikOturumYok: '此项目中没有打开的会话。',
  suzgecteYok: f => `此筛选（${f}）中没有会话。`,
  dahaFazla: (a, b) => `显示更多（${a}/${b}）`,
  durum: { calisiyor: '运行中', bekliyor: '未完成', tamamlandi: '已完成' },
  elle: '（手动）',
  elleIsaretlendi: '已手动标记',
  kaynak: { masaustu: '桌面版', terminal: '终端', vscode: 'VS Code' },
  ortakKonusma: a => `共享对话：${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: '刚刚', dk: n => `${n} 分钟前`, sa: n => `${n} 小时前`, gun: n => `${n} 天前`, ay: n => `${n} 个月前`, yil: n => `${n} 年前` },
  buOturum: '此会话',
  basliksiz: '未命名会话',
  durumSozcukleri: { calisiyor: '运行中 活动', bekliyor: '未完成 等待', tamamlandi: '已完成 完成' },
  ayrinti: {
    calisiyor: '正在运行',
    'onay-bekliyor': '等待批准或回复',
    'gonderilmemis-mesaj': '有未发送的消息',
    'tur-yarida': '本轮未完成',
    'inceleme-bekliyor': '等待你审阅',
    'sizi-bekliyor': '等待你处理',
    hata: '因错误停止',
    kesildi: '已中断',
    'ozet-yok': '尚无上一轮的摘要',
    'durum-yok': '没有状态信息',
    'soru-sordu': '提出了问题，等待回复',
    'sinira-takildi': '回复达到长度上限',
    'kullanici-durdurdu': '已被用户停止',
    yanitsiz: '最后一条消息未回复',
    'mesaj-yok': '没有消息',
    'acik-bekliyor': '已打开，等待消息',
  },
  hata: {
    'canli-okunamadi': (k, n) => `无法读取运行中的会话记录（${k}）：${n}`,
    'masaustu-okunamadi': (k, n) => `无法读取桌面版会话记录（${k}）：${n}`,
    'hesap-okunamadi': (k, n) => `无法读取账户文件夹（${k}）：${n}`,
    'kurulus-okunamadi': (k, n) => `无法读取组织文件夹（${k}）：${n}`,
    'terminal-okunamadi': (k, n) => `无法读取终端会话（${k}）：${n}`,
    'transkript-okunamadi': (k, n) => `无法读取对话记录文件夹（${k}）：${n}`,
    tarama: (_k, n) => `扫描失败：${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `无法打开会话面板：${n}`,
    panelHatasi: n => `会话面板：${n}`,
    cubukHatasi: n => `工具栏：${n}`,
    durumHatasi: n => `无法更改状态：${n}`,
    adHatasi: n => `无法保存账户名称：${n}`,
    zatenBurada: '你已在此会话中。',
    kimlikYok: '找不到此会话的 ID，无法打开。',
    panoya: c => `已将在终端运行的命令复制到剪贴板：${c}`,
    digerHesapAciliyor: '正在 Claude Desktop 中打开其他账户的会话；它将添加到当前账户。',
    terminalAciliyor: c => `正在新窗口中打开终端会话：${c}`,
    acilamadi: n => `无法打开会话：${n}`,
  },
}

const zhHant: Metinler = {
  oturumlar: '工作階段',
  cubuguKapat: '關閉工具列',
  cubuguGoster: '顯示工作階段列',
  aramaIpucu: '搜尋：標題、狀態、帳戶、電子郵件、worktree…（詞序不限）',
  ara: '搜尋',
  ozet: (c, b, t) => `執行中 ${c} · 未完成 ${b} · 已完成 ${t}`,
  taraniyor: n => `掃描中… 剩餘 ${n} 筆`,
  yenile: '重新整理',
  filtre: { tumu: '全部', calisiyor: '執行中', bekliyor: '未完成', tamamlandi: '已完成' },
  hesaplar: '帳戶：',
  buHesap: '此帳戶',
  digerHesap: k => `其他帳戶 ${k}`,
  yeniAd: ['為', '設定新名稱（留空則顯示預設名稱）：'],
  adOrnegi: '例如：工作帳戶',
  kaydet: '儲存',
  vazgec: '取消',
  bosTaraniyor: '正在掃描工作階段…',
  bulunamadi: q => `找不到符合「${q}」的工作階段。`,
  acikOturumYok: '此專案中沒有開啟的工作階段。',
  suzgecteYok: f => `此篩選（${f}）中沒有工作階段。`,
  dahaFazla: (a, b) => `顯示更多（${a}/${b}）`,
  durum: { calisiyor: '執行中', bekliyor: '未完成', tamamlandi: '已完成' },
  elle: '（手動）',
  elleIsaretlendi: '已手動標記',
  kaynak: { masaustu: '桌面版', terminal: '終端機', vscode: 'VS Code' },
  ortakKonusma: a => `共用對話：${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: '剛剛', dk: n => `${n} 分鐘前`, sa: n => `${n} 小時前`, gun: n => `${n} 天前`, ay: n => `${n} 個月前`, yil: n => `${n} 年前` },
  buOturum: '此工作階段',
  basliksiz: '未命名的工作階段',
  durumSozcukleri: { calisiyor: '執行中 作用中', bekliyor: '未完成 等待', tamamlandi: '已完成 完成' },
  ayrinti: {
    calisiyor: '正在執行',
    'onay-bekliyor': '等待核准或回覆',
    'gonderilmemis-mesaj': '有未傳送的訊息',
    'tur-yarida': '此輪尚未完成',
    'inceleme-bekliyor': '等待你審閱',
    'sizi-bekliyor': '等待你處理',
    hata: '因錯誤停止',
    kesildi: '已中斷',
    'ozet-yok': '尚無上一輪的摘要',
    'durum-yok': '沒有狀態資訊',
    'soru-sordu': '提出了問題，等待回覆',
    'sinira-takildi': '回覆達到長度上限',
    'kullanici-durdurdu': '已被使用者停止',
    yanitsiz: '最後一則訊息未回覆',
    'mesaj-yok': '沒有訊息',
    'acik-bekliyor': '已開啟，等待訊息',
  },
  hata: {
    'canli-okunamadi': (k, n) => `無法讀取執行中的工作階段紀錄（${k}）：${n}`,
    'masaustu-okunamadi': (k, n) => `無法讀取桌面版工作階段紀錄（${k}）：${n}`,
    'hesap-okunamadi': (k, n) => `無法讀取帳戶資料夾（${k}）：${n}`,
    'kurulus-okunamadi': (k, n) => `無法讀取組織資料夾（${k}）：${n}`,
    'terminal-okunamadi': (k, n) => `無法讀取終端機工作階段（${k}）：${n}`,
    'transkript-okunamadi': (k, n) => `無法讀取對話紀錄資料夾（${k}）：${n}`,
    tarama: (_k, n) => `掃描失敗：${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `無法開啟工作階段面板：${n}`,
    panelHatasi: n => `工作階段面板：${n}`,
    cubukHatasi: n => `工具列：${n}`,
    durumHatasi: n => `無法變更狀態：${n}`,
    adHatasi: n => `無法儲存帳戶名稱：${n}`,
    zatenBurada: '你已在此工作階段中。',
    kimlikYok: '找不到此工作階段的 ID，無法開啟。',
    panoya: c => `已將在終端機執行的指令複製到剪貼簿：${c}`,
    digerHesapAciliyor: '正在 Claude Desktop 中開啟其他帳戶的工作階段；它將加入目前的帳戶。',
    terminalAciliyor: c => `正在新視窗中開啟終端機工作階段：${c}`,
    acilamadi: n => `無法開啟工作階段：${n}`,
  },
}

const hi: Metinler = {
  oturumlar: 'सत्र',
  cubuguKapat: 'टूलबार बंद करें',
  cubuguGoster: 'सत्र बार दिखाएँ',
  aramaIpucu: 'खोजें: शीर्षक, स्थिति, खाता, ईमेल, worktree… (शब्दों का कोई भी क्रम)',
  ara: 'खोजें',
  ozet: (c, b, t) => `चल रहे ${c} · अधूरे ${b} · पूरे ${t}`,
  taraniyor: n => `स्कैन हो रहा है… ${n} रिकॉर्ड बाकी`,
  yenile: 'रीफ़्रेश करें',
  filtre: { tumu: 'सभी', calisiyor: 'चल रहे', bekliyor: 'अधूरे', tamamlandi: 'पूरे' },
  hesaplar: 'खाते:',
  buHesap: 'यह खाता',
  digerHesap: k => `अन्य खाता ${k}`,
  yeniAd: ['', 'के लिए नया नाम (डिफ़ॉल्ट नाम के लिए खाली छोड़ें):'],
  adOrnegi: 'जैसे: काम का खाता',
  kaydet: 'सहेजें',
  vazgec: 'रद्द करें',
  bosTaraniyor: 'सत्र स्कैन हो रहे हैं…',
  bulunamadi: q => `"${q}" के लिए कोई सत्र नहीं मिला।`,
  acikOturumYok: 'इस प्रोजेक्ट में कोई खुला सत्र नहीं है।',
  suzgecteYok: f => `इस फ़िल्टर (${f}) में कोई सत्र नहीं है।`,
  dahaFazla: (a, b) => `और दिखाएँ (${a}/${b})`,
  durum: { calisiyor: 'चल रहा है', bekliyor: 'अधूरा', tamamlandi: 'पूरा' },
  elle: '(मैन्युअल)',
  elleIsaretlendi: 'मैन्युअल रूप से चिह्नित',
  kaynak: { masaustu: 'डेस्कटॉप', terminal: 'टर्मिनल', vscode: 'VS Code' },
  ortakKonusma: a => `साझा बातचीत: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'अभी', dk: n => `${n} मिनट पहले`, sa: n => `${n} घंटे पहले`, gun: n => `${n} दिन पहले`, ay: n => `${n} महीने पहले`, yil: n => `${n} साल पहले` },
  buOturum: 'यह सत्र',
  basliksiz: 'बिना शीर्षक का सत्र',
  durumSozcukleri: { calisiyor: 'चल रहा सक्रिय', bekliyor: 'अधूरा प्रतीक्षा', tamamlandi: 'पूरा समाप्त' },
  ayrinti: {
    calisiyor: 'अभी चल रहा है',
    'onay-bekliyor': 'मंज़ूरी या जवाब की प्रतीक्षा',
    'gonderilmemis-mesaj': 'एक बिना भेजा संदेश है',
    'tur-yarida': 'चरण अधूरा रह गया',
    'inceleme-bekliyor': 'आपकी समीक्षा की प्रतीक्षा',
    'sizi-bekliyor': 'आपकी प्रतीक्षा',
    hata: 'त्रुटि के कारण रुका',
    kesildi: 'बीच में रुका',
    'ozet-yok': 'पिछले चरण का सारांश अभी नहीं है',
    'durum-yok': 'स्थिति की कोई जानकारी नहीं',
    'soru-sordu': 'सवाल पूछा, जवाब की प्रतीक्षा',
    'sinira-takildi': 'जवाब लंबाई सीमा तक पहुँचा',
    'kullanici-durdurdu': 'उपयोगकर्ता ने रोका',
    yanitsiz: 'आख़िरी संदेश का जवाब नहीं',
    'mesaj-yok': 'कोई संदेश नहीं',
    'acik-bekliyor': 'खुला है, संदेश की प्रतीक्षा',
  },
  hata: {
    'canli-okunamadi': (k, n) => `चल रहे सत्रों के रिकॉर्ड नहीं पढ़े जा सके (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `डेस्कटॉप सत्रों के रिकॉर्ड नहीं पढ़े जा सके (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `खाते का फ़ोल्डर नहीं पढ़ा जा सका (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `संगठन का फ़ोल्डर नहीं पढ़ा जा सका (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `टर्मिनल सत्र नहीं पढ़े जा सके (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `ट्रांसक्रिप्ट फ़ोल्डर नहीं पढ़ा जा सका (${k}): ${n}`,
    tarama: (_k, n) => `स्कैन विफल: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `सत्र पैनल नहीं खुल सका: ${n}`,
    panelHatasi: n => `सत्र पैनल: ${n}`,
    cubukHatasi: n => `टूलबार: ${n}`,
    durumHatasi: n => `स्थिति नहीं बदली जा सकी: ${n}`,
    adHatasi: n => `खाते का नाम सहेजा नहीं जा सका: ${n}`,
    zatenBurada: 'आप पहले से इसी सत्र में हैं।',
    kimlikYok: 'इस सत्र की ID नहीं मिली; इसे खोला नहीं जा सकता।',
    panoya: c => `टर्मिनल में चलाने के लिए कमांड क्लिपबोर्ड पर कॉपी किया गया: ${c}`,
    digerHesapAciliyor: 'दूसरे खाते का सत्र Claude Desktop में खुल रहा है; यह मौजूदा खाते में जोड़ा जाएगा।',
    terminalAciliyor: c => `टर्मिनल सत्र नई विंडो में खुल रहा है: ${c}`,
    acilamadi: n => `सत्र नहीं खुल सका: ${n}`,
  },
}

const id: Metinler = {
  oturumlar: 'Sesi',
  cubuguKapat: 'Tutup bilah alat',
  cubuguGoster: 'Tampilkan bilah sesi',
  aramaIpucu: 'Cari: judul, status, akun, email, worktree… (urutan kata bebas)',
  ara: 'Cari',
  ozet: (c, b, t) => `${c} berjalan · ${b} belum selesai · ${t} selesai`,
  taraniyor: n => `memindai… tersisa ${n} catatan`,
  yenile: 'Muat ulang',
  filtre: { tumu: 'Semua', calisiyor: 'Berjalan', bekliyor: 'Belum selesai', tamamlandi: 'Selesai' },
  hesaplar: 'Akun:',
  buHesap: 'Akun ini',
  digerHesap: k => `Akun lain ${k}`,
  yeniAd: ['Nama baru untuk', '(kosongkan untuk nama bawaan):'],
  adOrnegi: 'mis. Akun kerja',
  kaydet: 'Simpan',
  vazgec: 'Batal',
  bosTaraniyor: 'Memindai sesi…',
  bulunamadi: q => `Tidak ada sesi untuk "${q}".`,
  acikOturumYok: 'Tidak ada sesi terbuka di proyek ini.',
  suzgecteYok: f => `Tidak ada sesi di filter ini (${f}).`,
  dahaFazla: (a, b) => `Tampilkan lagi (${a}/${b})`,
  durum: { calisiyor: 'Berjalan', bekliyor: 'Belum selesai', tamamlandi: 'Selesai' },
  elle: '(manual)',
  elleIsaretlendi: 'ditandai manual',
  kaynak: { masaustu: 'Desktop', terminal: 'Terminal', vscode: 'VS Code' },
  ortakKonusma: a => `percakapan bersama: ${a}`,
  worktree: a => `worktree ${a}`,
  zaman: { az: 'baru saja', dk: n => `${n} mnt lalu`, sa: n => `${n} jam lalu`, gun: n => `${n} hr lalu`, ay: n => `${n} bln lalu`, yil: n => `${n} thn lalu` },
  buOturum: 'sesi ini',
  basliksiz: 'Sesi tanpa judul',
  durumSozcukleri: { calisiyor: 'berjalan aktif', bekliyor: 'belum selesai menunggu', tamamlandi: 'selesai beres' },
  ayrinti: {
    calisiyor: 'Sedang berjalan',
    'onay-bekliyor': 'Menunggu persetujuan atau balasan',
    'gonderilmemis-mesaj': 'Ada pesan yang belum dikirim',
    'tur-yarida': 'Giliran belum selesai',
    'inceleme-bekliyor': 'Menunggu tinjauan Anda',
    'sizi-bekliyor': 'Menunggu Anda',
    hata: 'Berhenti karena galat',
    kesildi: 'Terputus',
    'ozet-yok': 'Belum ada ringkasan giliran terakhir',
    'durum-yok': 'Tidak ada informasi status',
    'soru-sordu': 'Mengajukan pertanyaan, menunggu balasan',
    'sinira-takildi': 'Balasan mencapai batas panjang',
    'kullanici-durdurdu': 'Dihentikan oleh pengguna',
    yanitsiz: 'Pesan terakhir belum dibalas',
    'mesaj-yok': 'Tidak ada pesan',
    'acik-bekliyor': 'Terbuka, menunggu pesan',
  },
  hata: {
    'canli-okunamadi': (k, n) => `Tidak dapat membaca catatan sesi yang berjalan (${k}): ${n}`,
    'masaustu-okunamadi': (k, n) => `Tidak dapat membaca catatan sesi desktop (${k}): ${n}`,
    'hesap-okunamadi': (k, n) => `Tidak dapat membaca folder akun (${k}): ${n}`,
    'kurulus-okunamadi': (k, n) => `Tidak dapat membaca folder organisasi (${k}): ${n}`,
    'terminal-okunamadi': (k, n) => `Tidak dapat membaca sesi terminal (${k}): ${n}`,
    'transkript-okunamadi': (k, n) => `Tidak dapat membaca folder transkrip (${k}): ${n}`,
    tarama: (_k, n) => `Pemindaian gagal: ${n}`,
  },
  bildirim: {
    panelAcilamadi: n => `Tidak dapat membuka panel sesi: ${n}`,
    panelHatasi: n => `Panel sesi: ${n}`,
    cubukHatasi: n => `Bilah alat: ${n}`,
    durumHatasi: n => `Tidak dapat mengubah status: ${n}`,
    adHatasi: n => `Tidak dapat menyimpan nama akun: ${n}`,
    zatenBurada: 'Anda sudah berada di sesi ini.',
    kimlikYok: 'ID sesi ini tidak ditemukan; tidak dapat dibuka.',
    panoya: c => `Perintah untuk terminal disalin ke papan klip: ${c}`,
    digerHesapAciliyor: 'Membuka sesi akun lain di Claude Desktop; sesi akan ditambahkan ke akun saat ini.',
    terminalAciliyor: c => `Membuka sesi terminal di jendela baru: ${c}`,
    acilamadi: n => `Tidak dapat membuka sesi: ${n}`,
  },
}

export const METINLER: Record<Dil, Metinler> = {
  en,
  tr,
  de,
  fr,
  es,
  it,
  pt,
  nl,
  ru,
  uk,
  ja,
  ko,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
  hi,
  id,
}

export const DILLER = Object.keys(METINLER) as Dil[]

/** Dil adlarıyla (Claude Code `language` ayarı) yazılmış değerler. */
const DIL_ADLARI: Record<string, Dil> = {
  english: 'en',
  turkish: 'tr',
  türkçe: 'tr',
  turkce: 'tr',
  german: 'de',
  deutsch: 'de',
  french: 'fr',
  français: 'fr',
  francais: 'fr',
  spanish: 'es',
  español: 'es',
  espanol: 'es',
  italian: 'it',
  italiano: 'it',
  portuguese: 'pt',
  português: 'pt',
  portugues: 'pt',
  dutch: 'nl',
  nederlands: 'nl',
  russian: 'ru',
  русский: 'ru',
  ukrainian: 'uk',
  українська: 'uk',
  japanese: 'ja',
  日本語: 'ja',
  korean: 'ko',
  한국어: 'ko',
  chinese: 'zh-Hans',
  'simplified chinese': 'zh-Hans',
  'traditional chinese': 'zh-Hant',
  中文: 'zh-Hans',
  简体中文: 'zh-Hans',
  繁體中文: 'zh-Hant',
  hindi: 'hi',
  हिन्दी: 'hi',
  indonesian: 'id',
  'bahasa indonesia': 'id',
}

/**
 * Bir yerel ayarı ya da dil adını sözlükteki dile çevirir: önce ad (`turkish`), sonra tam kod
 * (`zh-Hant`), sonra temel kod (`pt-BR` → `pt`, `tr_TR.UTF-8` → `tr`). Sözlükte yoksa undefined.
 * `C` / `POSIX` (dil seçilmemiş) da undefined.
 */
export function dilKodu(deger: string | undefined): Dil | undefined {
  if (!deger) return undefined
  const kucuk = deger.trim().toLowerCase()
  const addan = DIL_ADLARI[kucuk]
  if (addan) return addan
  const kod = (kucuk.split(/[.@]/)[0] ?? '').replace(/_/g, '-')
  if (kod === '' || kod === 'c' || kod === 'posix') return undefined
  if (kod === 'zh' || kod.startsWith('zh-')) return /hant|tw|hk|mo/.test(kod) ? 'zh-Hant' : 'zh-Hans'
  const tam = DILLER.find(d => d.toLowerCase() === kod)
  if (tam) return tam
  const taban = kod.split('-')[0]
  return DILLER.find(d => d === taban)
}

/** Adaylardan sözlükte olan ilk dil; hiçbiri yoksa İngilizce. */
export function dilSec(adaylar: readonly (string | undefined)[]): Dil {
  for (const aday of adaylar) {
    const dil = dilKodu(aday)
    if (dil) return dil
  }
  return 'en'
}

/**
 * Claude Desktop'ta Ayarlar'dan dil seçilmemişse uygulamanın sistemin tercih ettiği dillerden kendiliğinden
 * seçebildiği diller: bölge kodlu çeviri dosyası olanlar (17 Ara 2026'daki sürümde). Öbür dilleri (Türkçe
 * dahil) uygulama yalnız açıkça seçilince kullanır.
 */
export const MASAUSTU_OTOMATIK_DILLER = ['de-DE', 'en-US', 'es-ES', 'fr-FR', 'hi-IN', 'id-ID', 'it-IT', 'ja-JP', 'ko-KR', 'pt-BR'] as const

/**
 * Dil seçilmemiş Claude Desktop'ın göstereceği dil, uygulamanın kendi kuralıyla: sistemin tercih ettiği
 * dillerden sırayla, otomatik dillerden biriyle tam ya da temel dili aynı (`de-AT` → `de-DE`) ilki; hiçbiri
 * yoksa İngilizce.
 */
export function masaustuOtomatikDili(tercihler: readonly string[]): Dil {
  for (const tercih of tercihler) {
    const kucuk = tercih.trim().toLowerCase().replace(/_/g, '-')
    const taban = kucuk.split('-')[0] ?? ''
    const eslesen =
      MASAUSTU_OTOMATIK_DILLER.find(d => d.toLowerCase() === kucuk) ??
      MASAUSTU_OTOMATIK_DILLER.find(d => d.toLowerCase().startsWith(`${taban}-`))
    if (eslesen) return dilKodu(eslesen) ?? 'en'
  }
  return 'en'
}

/**
 * Sistemin tercih ettiği diller: Windows'ta `reg query … /v Languages` (REG_MULTI_SZ, `tr\0en-US`), macOS'ta
 * `defaults read -g AppleLanguages` (`( "tr-TR", en )`) çıktısından, sırasıyla.
 */
export function sistemDilleriniCoz(cikti: string): string[] {
  const kayit = /REG_MULTI_SZ[ \t]+([^\r\n]*)/.exec(cikti)
  if (kayit) {
    return (kayit[1] ?? '')
      .split('\\0')
      .map(s => s.trim())
      .filter(s => /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/.test(s))
  }
  const diller: string[] = []
  for (const satir of cikti.split(/\r?\n/)) {
    const m = /^\s*"?([A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*)"?\s*,?\s*$/.exec(satir)
    if (m?.[1]) diller.push(m[1])
  }
  return diller
}

/**
 * JSON ayar dosyasının üst düzeydeki tek bir metin alanı (Claude Desktop `config.json` → `locale`,
 * Claude Code `settings.json` → `language`). Dosyanın geri kalanı tutulmaz.
 */
export function ayarAlani(metin: string, alan: string): string | undefined {
  try {
    const nesne = JSON.parse(metin) as unknown
    if (nesne === null || typeof nesne !== 'object' || Array.isArray(nesne)) return undefined
    const deger = (nesne as Record<string, unknown>)[alan]
    return typeof deger === 'string' ? deger : undefined
  } catch {
    return undefined
  }
}

/** Göreli zaman ("5 dk önce"), seçili dilde. */
export function goreceZaman(m: Metinler, ms: number, simdi: number): string {
  if (!ms) return ''
  const dakika = Math.floor(Math.max(0, simdi - ms) / 60_000)
  if (dakika < 1) return m.zaman.az
  if (dakika < 60) return m.zaman.dk(dakika)
  const saat = Math.floor(dakika / 60)
  if (saat < 24) return m.zaman.sa(saat)
  const gun = Math.floor(saat / 24)
  if (gun < 30) return m.zaman.gun(gun)
  const ay = Math.floor(gun / 30)
  if (ay < 12) return m.zaman.ay(ay)
  return m.zaman.yil(Math.floor(ay / 12))
}

/** Ekrandaki genişlik (sütun): Doğu Asya geniş karakterleri iki sütun sayılır. */
export function ekranGenisligi(metin: string): number {
  let genislik = 0
  for (const karakter of metin) {
    const kod = karakter.codePointAt(0) ?? 0
    const genis =
      (kod >= 0x1100 && kod <= 0x115f) ||
      (kod >= 0x2e80 && kod <= 0xa4cf) ||
      (kod >= 0xac00 && kod <= 0xd7a3) ||
      (kod >= 0xf900 && kod <= 0xfaff) ||
      (kod >= 0xfe30 && kod <= 0xfe4f) ||
      (kod >= 0xff00 && kod <= 0xff60) ||
      (kod >= 0xffe0 && kod <= 0xffe6)
    genislik += genis ? 2 : 1
  }
  return genislik
}

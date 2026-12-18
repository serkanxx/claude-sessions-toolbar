# claude-sessions-toolbar (`arac-cubugu`)

A Claude Code plugin (a "mod") that adds a small toolbar above the prompt box in Claude Desktop's Code
tab and in Claude Code in the terminal. Its **Oturumlar** (Sessions) button opens a side panel listing
the current project's desktop and terminal sessions, including those of other accounts signed in on
this computer, with their status (running / not finished / finished), a search box, and click-to-open. It also counts sessions on the bar (and, while the bar is collapsed in the desktop app, on the ▴ chip under the prompt box), notifies when a terminal session finishes or needs approval, flags stuck sessions and uncommitted files edited by two open sessions, and lets you pin, note, hide and group sessions; `/oturumlar` toggles the panel.
Its labels follow Claude's own UI language: the language Claude Desktop shows (the one picked in its
settings, or else the one the app itself picks from the OS language list); without the desktop app,
Claude Code's `language` setting, then `LC_ALL` / `LC_MESSAGES` / `LANG`, then the OS language list;
English when none of these is included. 16 languages are included, of which only Turkish and English are
reviewed (corrections go in `hooks/metinler.ts`). Session titles and the app's own turn summaries are
data and are not translated. Unofficial community plugin; not made or endorsed by Anthropic.

---

Claude Desktop'ın Code sekmesinde (ve terminaldeki Claude Code'da) istem kutusunun üstüne küçük bir
araç çubuğu ekler. **Oturumlar** düğmesi yandaki paneli açar: seçili projenin masaüstü ve terminal
oturumları, bu bilgisayarda giriş yapılmış diğer hesaplarınkiler dahil, durumlarıyla listelenir.
Resmî değildir; Anthropic tarafından yapılmamış ya da onaylanmamış bir topluluk eklentisidir.

## Kurulum / Install

Terminaldeki Claude Code oturumunda istem kutusuna yazın; marketplace eklensin mi sorusuna `y`, sonra
kapsam seçin (önerilen: user) / In a Claude Code terminal session, type this at the prompt, answer `y`
to add the marketplace, then pick a scope:

```
/plugin install arac-cubugu --marketplace serkanxx/claude-sessions-toolbar
```

Kabuktan / From a shell:

```
claude plugin install arac-cubugu --marketplace serkanxx/claude-sessions-toolbar
```

Claude Desktop'ta (`/plugin` orada çalışmaz): istem kutusunun yanındaki **+** → **Plugins** → **Add
marketplace** ile `serkanxx/claude-sessions-toolbar` ekleyin, sonra **Add plugin**. / In the desktop app,
where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace**
with `serkanxx/claude-sessions-toolbar`, then **Add plugin**.

Kurulumdan sonra yeni bir oturum açın. / Start a new session after installing.

## Kullanım

- **Oturumlar** düğmesi ve içindeki **sayaç** (↻ çalışan, ⌛ son 7 günde etkinliği olan tamamlanmayan,
  ⚠ takılan): yandaki paneli açar / kapatır. Masaüstünde tek, alçak bir hap düğmedir; üzerine gelince
  koyulaşır, yazısı temanın renginde (açık temada siyah). Düğmenin içindeki **aç-kapa anahtarı** panelin durumunu
  gösterir (topuz kayarak yer değiştirir). Terminalde aynı satır yazıyla çizilir; basınca yazı ters renk
  olur. `/oturumlar` komutu da paneli açar / kapatır (çubuk kapalıysa onu da geri getirir). Paneldeki
  süzgeç tüm sayıyı gösterir. Masaüstünde fare bir sembolün (↻, ⌛, ⚠ ya da anahtar) üzerine gelince anlamı
  hapın sağında yazar. Masaüstünde anahtar (ya da `/oturumlar`) paneli kapatınca yan panelin tamamı da
  gizlenir (Dosyalar, Değişiklikler, Terminal… sekmeleri kapatılmaz, yalnız gizlenir); açınca Oturumlar
  paneli geri gelir.
- **Sağdaki ▾**: çubuğu tamamen kapatır (bant hiç çizilmez). Masaüstünde istem kutusunun altındaki satırda **▴** ve
  durum yazısı (ör. `▴ Oturumlar: 2 çalışıyor`) tek düğme olur, neresine tıklanırsa çubuk geri gelir;
  terminalde istem kutusunun sağında renkli **▴** kalır.
  Ok görünmezse sohbette sağ tıklayıp **Oturumlar çubuğunu göster** seçilir ya da `/oturumlar` yazılır.
- Panelin en altındaki soluk yazı çalışan sürümü gösterir (ör. `arac-cubugu 0.4.6`).

- Panelde en üstte **arama** kutusu: başlık, durum, hesap, e-posta, worktree, not; Türkçe harf,
  büyük-küçük harf ve sözcük sırası fark etmez. Durum sözcükleri seçili dilde ve İngilizce aranır. Yazı varken
  kutunun sonundaki **✕** aramayı siler.
- **Süzgeç çipleri** (Tümü / Çalışan / Tamamlanmayan / Tamamlanan) ve **gruplama**: Tarih (Bugün, Dün,
  Bu hafta…), Worktree, Hesap ya da Yok. Grup başlığına tıklamak grubu kapatır / açar.
- **Durum simgeleri**: dönen simge = çalışıyor, kum saati = tamamlanmadı, yeşil tik = tamamlandı, kırmızı
  ünlem = takıldı. Simgeye tıklamak durumu elle değiştirir; otomatik duruma gelince elle işaret kalkar.
- **Satırın sağındaki işlemler**: 📌 sabitler (en üstte "Sabitlenenler" grubu), ✎ not ekler (notta
  `#etiket` yazılabilir; aramada bulunur), ⊘ gizler. Üstteki **Tamamlananları gizle** anahtarı açıkken
  tamamlananlar (sabitlenenler hariç) ve gizlenenler listede görünmez; kapalıyken hepsi görünür, gizlenenler
  soluk durur ve ↺ ile geri alınır. Anahtar oturumlar arasında kalıcıdır. Gizlenen oturumda yeni etkinlik
  olursa kendiliğinden listeye döner. Uygulamanın arşivine dokunulmaz.
- **Takılan oturum**: 10 dakikadan uzun onay bekleyen ya da turu yarıda kalan (son 24 saatte) oturum
  kırmızı işaretlenir, ne kadar süredir takılı olduğu yazar.
- **Çakışma uyarısı**: iki açık oturum aynı dosyayı (son 3 saatte) değiştirdiyse ve dosya henüz
  commit'lenmediyse ikisinin satırında "⚠ dosya · başka oturum da değiştirdi: …" yazar.
- **Bildirim**: bu projenin bir oturumu bitince ya da onay isteyince.
  - Terminal oturumu: sistem bildirimi ve kısa bir ses; birden çok oturum açıkken yalnız birinden gelir.
  - Masaüstü oturumu: yalnız uygulama içinde kısa bildirim (ses yok). Uygulama arka plandayken sistem
    bildirimini ve sesini Claude Desktop kendisi verir (Ayarlar → Bildirimler); çift bildirim olmasın diye.
  - Paneldeki 🔔 düğmesi sesli / sessiz / kapalı arasında geçer.
- **Durum yazısı**: "Oturumlar: 2 çalışıyor · 1 onay bekliyor · 1 takıldı · 1 dosyada çakışma" (sıfırlar
  yazılmaz). Yalnız çubuk kapalıyken masaüstünde alt satırdaki ▴ düğmesinde görünür. Claude'un kendi alt
  satırı kullanılmaz: Claude oraya yazının önüne eklentinin kayıt adını (`arac-cubugu`) ekliyor; sayılar
  zaten çubukta.
- **Oturuma tıklamak** (satırın simge dışındaki her yeri) açar: bu hesabın masaüstü oturumu Claude
  Desktop'ta; başka hesabın masaüstü oturumu da Claude Desktop'ta (`claude --resume <kimlik> --desktop`,
  şu anki hesaba eklenir; konuşma dosyası ortaktır); terminal oturumu yeni bir terminal penceresinde
  (`claude --resume <kimlik>`). Aynı konuşmayı paylaşan kayıtlar (hesaplar arası kopya) tek satırdır.
- **Hesap adları** her hesapta ayrı renkte. E-postası yerelde bulunan hesabın e-postasının yalnız @ öncesi
  yazar ve tıklanamaz; **Hesaplar** satırında fare üzerine gelince tam adres görünür (aynı ön ada sahip iki
  adres varsa ikisi de bütün yazılır). Bulunamazsa "Bu hesap / Diğer hesap …" yazar; **Hesaplar** satırında
  ona çift tıklayıp ad verilir, ad o hesabın tüm satırlarında görünür.

Tamamlandı yalnız uygulamanın kendi tur özeti "tamamlandı" diyorsa gösterilir; bu özet olmayan eski
oturumlar "tamamlanmadı" görünür. Arşivlenen oturumlar listelenmez.

## Dil

Sabit yazılar (çubuk, düğmeler, süzgeçler, durum adları, açıklamalar, bildirimler) Claude'un arayüz
dilinde görünür. Oturum adları ve uygulamanın yazdığı tur özetleri veridir, çevrilmez.

- Claude Desktop kuruluysa onun dili: Ayarlar'da seçilen dil; seçilmemişse uygulamanın kendi kuralıyla
  sistemin tercih edilen dil listesinden. Uygulama bu durumda yalnız Almanca, İngilizce, İspanyolca,
  Fransızca, Hintçe, Endonezce, İtalyanca, Japonca, Korece ve Portekizceyi kendiliğinden seçer; öbür
  diller (Türkçe dahil) Ayarlar'dan seçilince gelir.
- Claude Desktop kurulu değilse sırayla: Claude Code'un `language` ayarı, `LC_ALL` / `LC_MESSAGES` /
  `LANG`, sistemin tercih edilen dilleri.
- Bulunan dil aşağıdakilerden biri değilse İngilizce.

Diller: Türkçe, İngilizce, Almanca, Fransızca, İspanyolca, İtalyanca, Portekizce, Felemenkçe, Rusça,
Ukraynaca, Japonca, Korece, Çince (basitleştirilmiş ve geleneksel), Hintçe, Endonezce. Türkçe ve
İngilizce dışındaki çeviriler gözden geçirilmedi; düzeltme ya da yeni dil `hooks/metinler.ts`'e eklenir.

Uygulamanın dili değişince yazılar yeni oturumda, panel açılınca, **Yenile**'de ya da panel açıkken en
geç 30 saniyede yeni dile geçer.

## Ne okur, ne çalıştırır

Her şey bu bilgisayarda kalır; mod ağa hiçbir şey göndermez.

- Okur: `%APPDATA%\Claude\claude-code-sessions\` (tüm hesapların masaüstü oturum kayıtları),
  `~/.claude/sessions/` (çalışan oturumlar), `~/.claude/projects/<proje>/*.jsonl` (terminal oturumları),
  `~/.claude.json`, `~/.claude.json.backup` ve `~/.claude/backups/` (yalnız hesapların e-posta ve adı).
- Dil için okur: `%APPDATA%\Claude\config.json` (yalnız arayüz dili `locale`), Claude Code'un `language`
  ayarı ve `~/.claude/settings.json` (yalnız `language`), `LC_ALL`, `LC_MESSAGES`, `LANG`. Bu dosyaların
  başka hiçbir alanı tutulmaz. Sistemin dil listesi gerekirse (yukarıdaki kural) bir kez sorulur:
  `reg query "HKCU\Control Panel\International\User Profile" /v Languages` (macOS'ta
  `defaults read -g AppleLanguages`).
- Çakışma için açık oturumların transkriptlerinden yalnız dosya düzenleme çağrılarının dosya yolunu
  okur (ilk seferde sondan en çok 2 MB, sonra yalnız eklenen kısım).
- Çalıştırır: `tasklist` (hangi oturumun çalıştığını anlamak için), `rundll32 url.dll,FileProtocolHandler`
  (`claude://` bağlantısını açmak için), `cmd /c start … claude --resume …` (oturumu açmak için),
  `git --no-optional-locks status --porcelain` (yalnız iki açık oturum aynı dosyayı değiştirdiyse, dosya
  commit'lenmiş mi diye; kilit dosyası almaz, öbür oturumların git işlerini engellemez).
- Elle verilen durumlar, hesap adları, notlar, sabitlenenler, gizlenenler, tercihler ve tarama önbelleği
  modun kendi deposunda (`$.store`) tutulur; paralel oturumlar birbirinin değişikliğini silmez.
- Tarama oturum boyunca arka planda sürer (panel açıkken 4 sn, kapalıyken 20 sn'de bir; çalışan oturum
  kayıtları 3 sn'de bir). Sürüm değişince önbellek bir kez baştan kurulur; o ilk tarama birkaç saniye sürer.

## Sınırlar

- Yalnız Windows'ta denendi. macOS'ta masaüstü kayıt yolu tahmindir; oturum açma terminal yerine
  komutu panoya kopyalar.
- Çubuğun dış çerçevesi ve boşlukları uygulamaya aittir; mod yalnız içindekini küçültebilir (çubuk tek
  satırlık yazı olarak çizilir).
- Dönen simge tıklanabilsin diye düğme içinde resim olarak çizilir; masaüstünde dönmeyip sabit
  görünebilir.
- Yazı boyutu adımlarla seçilir: oturum adı bir üst adımda (`title`), alt bilgi en küçük adımda
  (`caption`); daha küçüğü yok. Arama kutusunun yüksekliği uygulamanındır.
- Bildirim sesi Windows'ta yalnız Claude Desktop'ta çalar (terminalde ses çalınamaz); yerel bildirimin
  kendi sesi uygulamanın bildirim ayarına bağlıdır.

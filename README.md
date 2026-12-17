# claude-sessions-toolbar (`arac-cubugu`)

A Claude Code plugin (a "mod") that adds a small toolbar above the prompt box in Claude Desktop's Code
tab and in Claude Code in the terminal. Its **Oturumlar** (Sessions) button opens a side panel listing
the current project's desktop and terminal sessions, including those of other accounts signed in on
this computer, with their status (running / not finished / finished), a search box, and click-to-open.
The interface is in Turkish. Unofficial community plugin; not made or endorsed by Anthropic.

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

- **Oturumlar**: yandaki paneli açar / kapatır.
- **Sağdaki ▾**: çubuğu tamamen kapatır; istem kutusunun sağında yalnız **▴** kalır, ona tıklayınca çubuk
  geri gelir. Ok görünmezse (dar pencere) sohbette sağ tıklayıp **Oturumlar çubuğunu göster** seçilir.
- Panelde en üstte **arama** kutusu: başlık, durum, hesap, e-posta, worktree; Türkçe harf, büyük-küçük
  harf ve sözcük sırası fark etmez.
- **Durum simgeleri**: dönen simge = çalışıyor, kum saati = tamamlanmadı, yeşil tik = tamamlandı.
  Simgeye tıklamak durumu elle değiştirir; otomatik duruma gelince elle işaret kalkar.
- **Oturuma tıklamak** (satırın simge dışındaki her yeri) açar: bu hesabın masaüstü oturumu Claude
  Desktop'ta; başka hesabın masaüstü oturumu da Claude Desktop'ta (`claude --resume <kimlik> --desktop`,
  şu anki hesaba eklenir; konuşma dosyası ortaktır); terminal oturumu yeni bir terminal penceresinde
  (`claude --resume <kimlik>`). Aynı konuşmayı paylaşan kayıtlar (hesaplar arası kopya) tek satırdır.
- **Hesap adları** her hesapta ayrı renkte. E-postası yerelde bulunan hesabın e-postası yazar ve
  tıklanamaz. Bulunamazsa "Bu hesap / Diğer hesap …" yazar; panelin üstündeki **Hesaplar** satırında ona
  çift tıklayıp ad verilir, ad o hesabın tüm satırlarında görünür.

Tamamlandı yalnız uygulamanın kendi tur özeti "tamamlandı" diyorsa gösterilir; bu özet olmayan eski
oturumlar "tamamlanmadı" görünür. Arşivlenen oturumlar listelenmez.

## Ne okur, ne çalıştırır

Her şey bu bilgisayarda kalır; mod ağa hiçbir şey göndermez.

- Okur: `%APPDATA%\Claude\claude-code-sessions\` (tüm hesapların masaüstü oturum kayıtları),
  `~/.claude/sessions/` (çalışan oturumlar), `~/.claude/projects/<proje>/*.jsonl` (terminal oturumları),
  `~/.claude.json`, `~/.claude.json.backup` ve `~/.claude/backups/` (yalnız hesapların e-posta ve adı).
- Çalıştırır: `tasklist` (hangi oturumun çalıştığını anlamak için), `rundll32 url.dll,FileProtocolHandler`
  (`claude://` bağlantısını açmak için), `cmd /c start … claude --resume …` (oturumu açmak için).
- Elle verilen durumlar, hesap adları ve tarama önbelleği modun kendi deposunda (`$.store`) tutulur.

## Sınırlar

- Yalnız Windows'ta denendi. macOS'ta masaüstü kayıt yolu tahmindir; oturum açma terminal yerine
  komutu panoya kopyalar.
- Çubuğun dış çerçevesi ve boşlukları uygulamaya aittir; mod yalnız içindekini küçültebilir (çubuk tek
  satırlık yazı olarak çizilir).
- Dönen simge tıklanabilsin diye düğme içinde resim olarak çizilir; masaüstünde dönmeyip sabit
  görünebilir.

# Telegram Görsel Üretim Botu 🎨

Bu Telegram botu, kullanıcılardan gelen metin isteklerini (prompt) alarak [Pollinations AI](https://pollinations.ai/) kullanarak görseller üretir. API anahtarı gerektirmeyen bu sistem sayesinde, hızlı ve temiz bir şekilde görsel üretimi yapabilirsiniz.

## Özellikler

- `/kodla [istek]` veya `/resim [istek]` komutlarıyla çalışır.
- Boş komut gönderildiğinde kullanıcıya örnekli bir bilgilendirme yapar.
- Görsel hazırlanırken anlık geri bildirim mesajı verir ("Görseliniz hazırlanıyor, lütfen bekleyin... 🚀").
- Görsel başarıyla üretilip kullanıcıya gönderildikten sonra geçici hazırlık mesajı silinir.
- Sunucu ve ağ kaynaklı hatalarda çökmeleri önlemek için gelişmiş hata yönetimi (`try-catch`) barındırır.
- Modern ECMAScript Modules (ESM) yapısına sahiptir.

## Kurulum ve Çalıştırma

### 1. Gereksinimler

- Node.js (v18 veya üzeri tavsiye edilir)
- Telegram Bot Token ([@BotFather](https://t.me/BotFather) aracılığıyla ücretsiz alınabilir)

### 2. Bağımlılıkları Yükleme

Proje dizinine giderek gerekli paketleri yükleyin:

```bash
npm install
```

### 3. Ortam Değişkenlerini Yapılandırma

`.env.example` dosyasının adını `.env` olarak değiştirin ve `BOT_TOKEN` alanına Telegram bot tokeninizi girin:

```env
BOT_TOKEN=8610781547:AAHdovKvi9QAAUaANAr9S47QgmKYTqs2uU8
```

### 4. Çalıştırma

#### Geliştirme (Development) Modu (Auto-Reload ile):

```bash
npm run dev
```

#### Üretim (Production) Modu:

```bash
npm start
```

## Proje Yapısı

```
image-bot/
├── src/
│   ├── index.js          # Giriş noktası (çevre değişkenlerini yükler ve botu başlatır)
│   ├── bot.js            # Bot komutları ve yönlendiricileri (controller)
│   └── services/
│       └── imageService.js # Pollinations AI API dinamik URL oluşturucu
├── .env                  # Ortam değişkenleri (Token'ın tutulduğu dosya)
├── .env.example          # Ortam değişkenleri şablonu
├── .gitignore            # Git dışı bırakılacak dosyalar
├── package.json          # Bağımlılıklar ve script'ler
└── README.md             # Kullanım kılavuzu
```

## Komut Kullanımı

Sohbet penceresinde bot ile etkileşime girmek için şu komutları kullanabilirsiniz:

- `/start` - Hoş geldiniz mesajı ve kullanım rehberini gösterir.
- `/help` - Komutların listesini ve örnek kullanımını sunar.
- `/resim [görsel_tanımı]` - Belirtilen tanıma uygun bir görsel üretir.
- `/kodla [görsel_tanımı]` - Belirtilen tanıma uygun bir görsel üretir.

*Örnek:* `/resim siberpunk temalı sokakta gezen bir kedi`

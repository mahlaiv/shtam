# Хмара: що ввімкнути перед виходом у магазини

Гра не має свого сервера. Прогрес лежить у хмарі самого гравця, тож розробник не зберігає жодних даних.
Усі номери вписуються в `app/cloud.json`. Поки поле порожнє, відповідна хмара просто не показується.

| Де | Що працює | Що треба |
|---|---|---|
| Steam | Вхід виконує сам Steam, прогрес у Steam Cloud | `steamAppId`. У Steamworks → Cloud: 10 MB, 5 файлів на гравця |
| iPhone, iPad | iCloud без окремого входу | Для `com.mahlaiv.shtam` увімкнути iCloud (Key-value storage), у репозиторії змінна `ICLOUD=1` |
| Android | «Google Play Ігри», вхід робить система | Play Console → Play Games Services, увімкнути Saved Games, номер у `playGamesProjectId` |
| Усі разом | Один прогрес на телефоні й комп'ютері через приховану теку гри на Google Диску | Один проєкт Google Cloud з увімкненим Drive API і клієнтами нижче |

## Google Диск
Єдиний дозвіл: `https://www.googleapis.com/auth/drive.appdata`. Це власна прихована тека гри, пошти й інших файлів гра не бачить. Google зараховує цей дозвіл до не чутливих.
Усі клієнти мають бути в одному проєкті, інакше тека буде різною.

- **Web**: `googleWebClientId`, дозволене джерело `https://mahlaiv.github.io`
- **Desktop app**: `googleDesktopClientId`. Секрет не класти в репозиторій, лише в секрети GitHub: `GOOGLE_DESKTOP_SECRET`
- **iOS**: `googleIosClientId`, bundle `com.mahlaiv.shtam`
- **Android**: клієнт із пакетом `com.mahlaiv.shtam` і SHA-1 підпису, потім `googleAndroid: true`

## Як це захищено
- пароль вводиться лише у вікні Google, Apple чи Steam, гра його не бачить;
- вхід через OAuth з PKCE і перевіркою `state`; ключ лежить у сховищі системи (Keychain, DPAPI), у браузері лише в пам'яті;
- усе, що прийшло з хмари, файлу чи коду, перевіряється за відбитком SHA-256 і чиститься перед застосуванням;
- перед кожною заміною старий прогрес іде в резервні копії, при розбіжності вибирає гравець.

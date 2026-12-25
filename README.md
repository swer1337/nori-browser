# Nori Browser

[![Release](https://img.shields.io/github/v/release/swer1337/nori-browser?label=release)](https://github.com/swer1337/nori-browser/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-4F7A5A)](./LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Android](https://img.shields.io/badge/Android-GeckoView-3DDC84?logo=android&logoColor=white)](./android)

Браузер в стиле **Material Design 3 (Material You)** для **Windows / macOS / Linux** (на базе Electron 45, React 19, TypeScript и `WebContentsView`) и **Android** (на базе Kotlin, Jetpack Compose и Mozilla GeckoView).

---

## Скачать

Готовые сборки для **Windows (x64)** и **Android** доступны в разделе [**Releases**](https://github.com/swer1337/nori-browser/releases/latest):

| Файл | Платформа | Описание |
| --- | --- | --- |
| `Nori-Setup-0.1.0.exe` | Windows (x64) | Установщик (NSIS, с выбором папки и ярлыками) |
| `Nori-Portable-0.1.0.exe` | Windows (x64) | Портативная версия без установки |
| `Nori-Android-0.1.0-debug.apk` | Android 8.0+ | Debug APK (`arm64-v8a`, `x86_64`, Mozilla GeckoView) |

> Сборки для macOS (`.dmg` / `.zip`) и Linux (`.AppImage` / `.deb`) можно собрать из исходников — см. раздел [Сборка из исходников](#сборка-из-исходников).

---

## Возможности

### Desktop (Electron)
- **Вкладки и окна** — `WebContentsView`, горизонтальная полоса или сворачиваемые вертикальные вкладки (Navigation Rail), pin, mute, drag-and-drop, группы вкладок, восстановление закрытых вкладок (`Ctrl+Shift+T`), несколько окон и **Split View** (`Ctrl+Shift+S`, смена панелей местами).
- **Умная адресная строка (Omnibox)** — автоподсказки из открытых вкладок, закладок, истории и страниц `nori://`; поисковые системы: Google, DuckDuckGo, Яндекс, Bing и собственный шаблон (`%s`).
- **Навигация и продуктивность** — меню **⋮** с горячими клавишами, палитра команд (`Ctrl+K` / `Ctrl+Shift+P`), поиск по странице (`Ctrl+F`), панель закладок (`Ctrl+Shift+B`), Picture-in-Picture.
- **Material You (HCT)** — динамическая генерация токенов через `@material/material-color-utilities`: светлая, тёмная и системная темы, 2 режима плотности, 6 встроенных палитр, выбор произвольного HEX и автоподбор акцента по обоям новой вкладки.
- **Приватность и расширения** — режим инкогнито (`Ctrl+Shift+N`), блокировщик трекеров (`session.webRequest`), управление разрешениями сайтов и загрузка распакованных расширений Chromium (`nori://extensions`).
- **Локальное хранение** — закладки, история, загрузки, сессии и настройки хранятся локально (`electron-store`).

### Android (`android/`)
- **Движок Mozilla GeckoView** (`org.mozilla.geckoview`) с отдельным `GeckoRuntimeHolder` и `BrowserViewModel`.
- **Интерфейс Material 3 на Jetpack Compose** — адресная строка, страница новой вкладки и нижние листы (`Bottom Sheet`): переключатель вкладок, закладки, история, загрузки, палитра команд, меню браузера, сведения о сайте и настройки.
- **Темы** — собственная тема `NoriTheme` с поддержкой Material 3.
- Минимальная версия: **Android 8.0 (API 26)**, `targetSdk 35`, ABI: `arm64-v8a`, `x86_64`.

---

## Палитры Material You

| Палитра | Основной цвет (Seed HEX) | Вариант | Описание |
| --- | --- | --- | --- |
| **Nori** | `#4F7A5A` | `tonalSpot` | Спокойный зелёно-матча и морская водоросль |
| **Ocean Blue** | `#2B6CB0` | `tonalSpot` | Чистый глубокий синий |
| **Sakura Pink** | `#C85A82` | `tonalSpot` | Мягкий оттенок сакуры |
| **Sunset Amber** | `#C46D2D` | `tonalSpot` | Тёплый янтарно-терракотовый |
| **Lavender** | `#6E56A8` | `tonalSpot` | Приглушённый лавандовый |
| **Monochrome** | `#5C6066` | `monochrome` | Нейтральный графитовый монохром |

Также поддерживается любой пользовательский HEX-цвет и автоматический подбор акцента по обоям новой вкладки.

---

## Внутренние страницы

| Адрес | Назначение |
| --- | --- |
| `nori://newtab` | Стартовая страница с обоями и быстрым доступом |
| `nori://settings` | Темы, поиск, приватность, расположение вкладок и параметры браузера |
| `nori://bookmarks` | Сохранённые страницы и папки |
| `nori://history` | Посещённые страницы и поиск по истории |
| `nori://downloads` | История загрузок и управление файлами |
| `nori://extensions` | Управление распакованными расширениями Chromium |

---

## Горячие клавиши (Desktop)

На macOS вместо `Ctrl` используется `Cmd`.

| Комбинация | Действие |
| --- | --- |
| `Ctrl+T` | Новая вкладка |
| `Ctrl+Shift+T` | Восстановить закрытую вкладку |
| `Ctrl+W` | Закрыть текущую вкладку |
| `Ctrl+N` / `Ctrl+Shift+N` | Новое окно / окно инкогнито |
| `Ctrl+L` / `Alt+D` | Фокус в адресную строку |
| `Ctrl+K` / `Ctrl+Shift+P` | Палитра команд |
| `Ctrl+Shift+S` | Включить / выключить Split View |
| `Ctrl+F` | Поиск по странице |
| `Ctrl+H` / `Ctrl+J` | История / Загрузки |
| `Ctrl+Shift+B` | Показать / скрыть панель закладок |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Следующая / предыдущая вкладка |
| `Ctrl+1` … `Ctrl+9` | Переключиться на вкладку по номеру |
| `Ctrl+R` / `F5` | Обновить страницу (`+Shift` — без кеша) |
| `Alt+←` / `Alt+→` | Назад / Вперёд |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | Масштаб (увеличить / уменьшить / сбросить) |
| `F12` | Инструменты разработчика (DevTools) |
| `Esc` | Закрыть открытый оверлей / меню |

---

## Сборка из исходников

### Требования
- **Desktop:** Node.js (рекомендуется актуальный LTS) и `npm`
- **Android:** JDK 17 и Android SDK (в `android/local.properties` укажите путь `sdk.dir=...`)

### Desktop (Electron)
```powershell
npm install
npm run dev        # Запуск в режиме разработки
npm run typecheck  # Проверка типов TypeScript (node + web)
npm run build      # Сборка main / preload / renderer в out/
```

Сборка установщиков (результат появится в `dist/`):
```powershell
npm run dist:win   # Windows: Nori-Setup-0.1.0.exe и Nori-Portable-0.1.0.exe (x64)
npm run dist:mac   # macOS: .dmg и .zip
npm run dist:linux # Linux: .AppImage и .deb
npm run dist:dir   # Распакованная сборка без установщика
```

### Android (GeckoView)
```powershell
cd android
.\gradlew.bat assembleDebug
```
Готовый APK будет создан в `android/app/build/outputs/apk/debug/`.

---

## Стек технологий

- **Desktop:** Electron 45, React 19, TypeScript 5.8, Vite 7, `electron-vite`, `electron-builder`, `electron-store`, Zod, `@material/material-color-utilities`, Inter Variable, Material Symbols Rounded
- **Android:** Kotlin 2.3, Jetpack Compose (BOM 2026.03.01), Material 3, Android Gradle Plugin 9.1, Mozilla GeckoView 162

---

## Структура проекта

```text
nori-browser/
├── src/
│   ├── shared/                 # Типы, константы (URL, поиск, обои), M3-токены и Zod IPC-контракты
│   ├── main/                   # Electron Main: окна, TabManager, протокол nori://, хранилища, приватность, расширения
│   ├── preload/                # Изолированные preload-скрипты (shell.ts, internal.ts)
│   └── renderer/
│       ├── design-system/      # Переиспользуемые M3-компоненты и ThemeProvider
│       ├── shell/              # Каркас браузера (Omnibox, полоса/панель вкладок, тулбар, панель закладок)
│       ├── overlay/            # Всплывающие панели (меню, палитра команд, поиск, подсказки, Site Info)
│       ├── internal/           # Внутренние страницы nori://*
│       └── styles/             # Сброс стилей, шрифты и базовые CSS-токены
├── android/                    # Приложение Nori для Android (Kotlin + Compose + GeckoView)
│   └── app/src/main/kotlin/com/nori/browser/
│       ├── data/               # Модели и локальное хранилище
│       ├── engine/             # GeckoRuntimeHolder и BrowserViewModel
│       └── ui/                 # Компоненты, Bottom Sheet панели и тема NoriTheme
├── build/                      # Иконки приложения (icon.png, icon.ico)
├── electron.vite.config.ts     # Конфигурация сборки main / preload / renderer
├── electron-builder.yml        # Конфигурация упаковки Windows / macOS / Linux
└── tsconfig*.json              # Конфигурации TypeScript
```

---

## Лицензия

Проект распространяется под лицензией [MIT](./LICENSE).

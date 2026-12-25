# Nori Browser

Десктопный браузер в стиле **Material Design 3 (Material You)** на базе **Electron 45**, **React 19**, **TypeScript** и **`WebContentsView`**.

## Возможности
- Вкладки на `WebContentsView` (горизонтальные и сворачиваемые вертикальные / Navigation Rail), pin, mute, drag-and-drop, `Ctrl+Shift+T`, группы вкладок, **Split View** (`Ctrl+Shift+S`).
- Умная адресная строка (**Omnibox**) с подсказками из вкладок, закладок, истории и `nori://` страниц.
- Меню **⋮** с подписями и горячими клавишами, палитра команд (`Ctrl+K`), поиск по странице (`Ctrl+F`).
- Динамическая система тем **Material You (HCT)** через `@material/material-color-utilities`: светлая/тёмная/системная, 6 палитр (включая фирменную **Nori**), кастомный HEX и автоподбор акцента по обоям новой вкладки.
- Закладки (`nori://bookmarks`), история (`nori://history`), загрузки (`nori://downloads`), настройки (`nori://settings`), новая вкладка (`nori://newtab`), менеджер расширений (`nori://extensions`).
- Режим инкогнито (`Ctrl+Shift+N`), блокировщик трекеров (`session.webRequest`), управление разрешениями сайтов.

## Скрипты
```powershell
npm run dev        # Запуск в режиме разработки
npm run typecheck  # Проверка типов TypeScript
npm run build      # Сборка main / preload / renderer
npm run dist:win   # Сборка Windows установщика и portable .exe
npm run dist:mac   # Сборка macOS (.dmg / .zip)
npm run dist:linux # Сборка Linux (.AppImage / .deb)
```

## Структура
- `src/shared/` — общие типы, константы, генератор M3-токенов и IPC-контракты (Zod)
- `src/main/` — Electron Main Process (`BaseWindow`, `TabManager`, хранилища, расширения, приватность)
- `src/preload/` — изолированные standalone preload-скрипты (`shell.ts`, `internal.ts`)
- `src/renderer/` — 3 точки входа Vite/React: `shell`, `overlay`, `internal`
- `build/` — иконки приложения (`icon.png`, `icon.ico`)
- `dist/` — готовые сборки (`Nori-Setup-0.1.0.exe`, `Nori-Portable-0.1.0.exe`, `win-unpacked/Nori.exe`)

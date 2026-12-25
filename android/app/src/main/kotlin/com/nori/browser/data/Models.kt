package com.nori.browser.data

import androidx.compose.ui.graphics.Color
import java.net.URI
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

const val NORI_NEWTAB_URL = "nori://newtab"
const val BOOKMARK_ROOT = "root"

enum class ThemeMode(val label: String) {
  LIGHT("Светлая"),
  DARK("Тёмная"),
  SYSTEM("Система")
}

enum class NoriPalette(val label: String) {
  DYNAMIC("Система"),
  NORI("Nori"),
  OCEAN("Океан"),
  SAKURA("Сакура"),
  SUNSET("Закат"),
  LAVENDER("Лаванда"),
  MONOCHROME("Монохром"),
  CUSTOM("Свой")
}

enum class AddressBarPosition(val label: String) {
  BOTTOM("Снизу"),
  TOP("Сверху")
}

enum class SearchEngine(val label: String, val template: String) {
  GOOGLE("Google", "https://www.google.com/search?q=%s"),
  YANDEX("Яндекс", "https://yandex.ru/search/?text=%s"),
  DUCKDUCKGO("DuckDuckGo", "https://duckduckgo.com/?q=%s"),
  BING("Bing", "https://www.bing.com/search?q=%s"),
  CUSTOM("Свой", "");

  fun buildSearchUrl(query: String, customTemplate: String = ""): String {
    val encoded = URLEncoder.encode(query.trim(), StandardCharsets.UTF_8.toString())
    val activeTemplate = if (this == CUSTOM && customTemplate.contains("%s")) {
      customTemplate.trim()
    } else if (this == CUSTOM) {
      GOOGLE.template
    } else {
      template
    }
    return activeTemplate.replace("%s", encoded)
  }
}

enum class WallpaperPreset(
  val label: String,
  val colors: List<Color>,
  val isDark: Boolean
) {
  GRADIENT("M3-фон", emptyList(), false),
  MATCHA_MIST("Matcha", listOf(Color(0xFFDCECE0), Color(0xFFC6DDD0), Color(0xFFA7C5B4)), false),
  KYOTO_DUSK("Kyoto", listOf(Color(0xFF221D38), Color(0xFF342952), Color(0xFF4A3562)), true),
  OCEAN_TIDE("Ocean", listOf(Color(0xFF16324F), Color(0xFF1E4B73), Color(0xFF2A6E9B)), true),
  SAKURA_BREEZE("Sakura", listOf(Color(0xFFFAE7EE), Color(0xFFF1CFDD), Color(0xFFE4B6C9)), false),
  ALPINE_DAWN("Alpine", listOf(Color(0xFFF8E5D2), Color(0xFFE9C2A4), Color(0xFFC98E6E)), false),
  OBSIDIAN_WAVES("Obsidian", listOf(Color(0xFF14171A), Color(0xFF1D2126), Color(0xFF292E34)), true)
}

enum class TabGroupColor(val label: String, val color: Color) {
  NORI("Nori", Color(0xFF4F7A5A)),
  BLUE("Синий", Color(0xFF2B6CB0)),
  PINK("Розовый", Color(0xFFC85A82)),
  AMBER("Янтарь", Color(0xFFC46D2D)),
  PURPLE("Лаванда", Color(0xFF6E56A8)),
  TEAL("Бирюза", Color(0xFF1F7A8C))
}

data class TabGroup(
  val id: String,
  val title: String,
  val color: TabGroupColor = TabGroupColor.NORI
)

data class NoriSettings(
  val themeMode: ThemeMode = ThemeMode.SYSTEM,
  val palette: NoriPalette = NoriPalette.NORI,
  val customSeedHex: String = "#4F7A5A",
  val addressBarPosition: AddressBarPosition = AddressBarPosition.BOTTOM,
  val searchEngine: SearchEngine = SearchEngine.GOOGLE,
  val customSearchName: String = "Мой поиск",
  val customSearchUrl: String = "",
  val homeUrl: String = NORI_NEWTAB_URL,
  val restoreSession: Boolean = true,
  val showBookmarksBar: Boolean = false,
  val showClock: Boolean = true,
  val showGreeting: Boolean = true,
  val showShortcuts: Boolean = true,
  val wallpaperPreset: WallpaperPreset = WallpaperPreset.GRADIENT,
  val blockTrackers: Boolean = true,
  val desktopModeDefault: Boolean = false,
  val fontScale: Float = 1.0f,
  val memorySaverEnabled: Boolean = true,
  val maxAwakeTabs: Int = 3,
  val suspendMediaWhenInactive: Boolean = false
)

data class BookmarkItem(
  val id: String,
  val title: String,
  val url: String,
  val createdAt: Long = System.currentTimeMillis(),
  val isFolder: Boolean = false,
  val parentId: String = BOOKMARK_ROOT
)

data class HistoryItem(
  val id: String,
  val title: String,
  val url: String,
  val visitedAt: Long = System.currentTimeMillis()
)

data class DownloadRecord(
  val id: String,
  val fileName: String,
  val url: String,
  val downloadManagerId: Long,
  val createdAt: Long = System.currentTimeMillis()
)

data class SavedTabEntry(
  val url: String,
  val title: String,
  val pinned: Boolean = false,
  val isDesktopMode: Boolean = false,
  val groupId: String? = null
)

data class SavedSession(
  val tabs: List<SavedTabEntry> = emptyList(),
  val activeIndex: Int = 0
)

data class ClosedTabEntry(
  val url: String,
  val title: String,
  val pinned: Boolean = false,
  val groupId: String? = null
)

data class TabUiState(
  val id: String,
  val url: String = NORI_NEWTAB_URL,
  val title: String = "Новая вкладка",
  val isPrivate: Boolean = false,
  val isLoading: Boolean = false,
  val progress: Int = 0,
  val canGoBack: Boolean = false,
  val canGoForward: Boolean = false,
  val isSecure: Boolean = false,
  val isDesktopMode: Boolean = false,
  val isFullScreen: Boolean = false,
  val pinned: Boolean = false,
  val groupId: String? = null,
  val discarded: Boolean = false,
  val lastActiveAt: Long = System.currentTimeMillis()
) {
  val isNewTab: Boolean
    get() = url == NORI_NEWTAB_URL || url.isBlank()
}

sealed interface BrowserDialogState {
  data class Alert(
    val title: String,
    val message: String,
    val onDismiss: () -> Unit
  ) : BrowserDialogState

  data class Confirm(
    val title: String,
    val message: String,
    val positiveLabel: String = "OK",
    val negativeLabel: String = "Отмена",
    val onResult: (Boolean) -> Unit
  ) : BrowserDialogState

  data class TextInput(
    val title: String,
    val message: String,
    val defaultValue: String,
    val onResult: (String?) -> Unit
  ) : BrowserDialogState
}

fun looksLikeUrl(input: String): Boolean {
  val trimmed = input.trim()
  if (trimmed.isEmpty() || trimmed.contains(' ')) return false
  if (trimmed.startsWith("http://", true) ||
    trimmed.startsWith("https://", true) ||
    trimmed.startsWith("about:", true) ||
    trimmed.startsWith("nori://", true)
  ) {
    return true
  }
  if (trimmed.equals("localhost", true) || trimmed.startsWith("localhost:", true)) return true
  if (Regex("""^\d{1,3}(\.\d{1,3}){3}(:\d+)?(/.*)?$""").matches(trimmed)) return true
  return Regex("""^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(:\d+)?(/.*)?$""").matches(trimmed)
}

fun resolveOmniboxInput(
  raw: String,
  engine: SearchEngine,
  customTemplate: String = ""
): String {
  val trimmed = raw.trim()
  if (trimmed.isEmpty()) return NORI_NEWTAB_URL
  if (trimmed.startsWith("nori://", true)) return NORI_NEWTAB_URL
  if (trimmed.startsWith("http://", true) ||
    trimmed.startsWith("https://", true) ||
    trimmed.startsWith("about:", true)
  ) {
    return trimmed
  }
  if (looksLikeUrl(trimmed)) {
    return if (trimmed.startsWith("localhost", true)) "http://$trimmed" else "https://$trimmed"
  }
  return engine.buildSearchUrl(trimmed, customTemplate)
}

fun formatDisplayHost(url: String): String {
  if (url == NORI_NEWTAB_URL || url.isBlank()) return ""
  return try {
    val host = URI(url).host ?: return url
    host.removePrefix("www.")
  } catch (_: Exception) {
    url
  }
}

fun normalizeBookmarkUrl(raw: String): String {
  val trimmed = raw.trim()
  if (trimmed.isEmpty()) return ""
  return if (trimmed.startsWith("http://", true) || trimmed.startsWith("https://", true)) {
    trimmed
  } else {
    "https://$trimmed"
  }
}

fun normalizeHex(raw: String, fallback: String = "#4F7A5A"): String {
  val cleaned = raw.trim().removePrefix("#")
  return if (Regex("^[0-9a-fA-F]{6}$").matches(cleaned)) {
    "#${cleaned.uppercase()}"
  } else {
    fallback
  }
}

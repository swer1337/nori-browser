package com.nori.browser.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class NoriStorage(context: Context) {
  private val prefs = context.getSharedPreferences("nori_browser_prefs", Context.MODE_PRIVATE)

  fun loadSettings(): NoriSettings {
    return NoriSettings(
      themeMode = enumOrDefault(prefs.getString(KEY_THEME_MODE, null), ThemeMode.SYSTEM),
      palette = enumOrDefault(prefs.getString(KEY_PALETTE, null), NoriPalette.NORI),
      customSeedHex = normalizeHex(prefs.getString(KEY_CUSTOM_HEX, null) ?: "#4F7A5A"),
      addressBarPosition = enumOrDefault(
        prefs.getString(KEY_ADDRESS_BAR_POS, null),
        AddressBarPosition.BOTTOM
      ),
      searchEngine = enumOrDefault(prefs.getString(KEY_SEARCH_ENGINE, null), SearchEngine.GOOGLE),
      customSearchName = prefs.getString(KEY_CUSTOM_SEARCH_NAME, null) ?: "Мой поиск",
      customSearchUrl = prefs.getString(KEY_CUSTOM_SEARCH_URL, null) ?: "",
      homeUrl = prefs.getString(KEY_HOME_URL, null)?.takeIf { it.isNotBlank() } ?: NORI_NEWTAB_URL,
      restoreSession = prefs.getBoolean(KEY_RESTORE_SESSION, true),
      showBookmarksBar = prefs.getBoolean(KEY_SHOW_BOOKMARKS_BAR, false),
      showClock = prefs.getBoolean(KEY_SHOW_CLOCK, true),
      showGreeting = prefs.getBoolean(KEY_SHOW_GREETING, true),
      showShortcuts = prefs.getBoolean(KEY_SHOW_SHORTCUTS, true),
      wallpaperPreset = enumOrDefault(
        prefs.getString(KEY_WALLPAPER_PRESET, null),
        WallpaperPreset.GRADIENT
      ),
      blockTrackers = prefs.getBoolean(KEY_BLOCK_TRACKERS, true),
      desktopModeDefault = prefs.getBoolean(KEY_DESKTOP_DEFAULT, false),
      fontScale = prefs.getFloat(KEY_FONT_SCALE, 1.0f).coerceIn(0.75f, 2.0f),
      memorySaverEnabled = prefs.getBoolean(KEY_MEMORY_SAVER, true),
      maxAwakeTabs = prefs.getInt(KEY_MAX_AWAKE_TABS, 3).coerceIn(0, 20),
      suspendMediaWhenInactive = prefs.getBoolean(KEY_SUSPEND_MEDIA, false)
    )
  }

  fun saveSettings(settings: NoriSettings) {
    prefs.edit()
      .putString(KEY_THEME_MODE, settings.themeMode.name)
      .putString(KEY_PALETTE, settings.palette.name)
      .putString(KEY_CUSTOM_HEX, normalizeHex(settings.customSeedHex))
      .putString(KEY_ADDRESS_BAR_POS, settings.addressBarPosition.name)
      .putString(KEY_SEARCH_ENGINE, settings.searchEngine.name)
      .putString(KEY_CUSTOM_SEARCH_NAME, settings.customSearchName)
      .putString(KEY_CUSTOM_SEARCH_URL, settings.customSearchUrl)
      .putString(KEY_HOME_URL, settings.homeUrl.ifBlank { NORI_NEWTAB_URL })
      .putBoolean(KEY_RESTORE_SESSION, settings.restoreSession)
      .putBoolean(KEY_SHOW_BOOKMARKS_BAR, settings.showBookmarksBar)
      .putBoolean(KEY_SHOW_CLOCK, settings.showClock)
      .putBoolean(KEY_SHOW_GREETING, settings.showGreeting)
      .putBoolean(KEY_SHOW_SHORTCUTS, settings.showShortcuts)
      .putString(KEY_WALLPAPER_PRESET, settings.wallpaperPreset.name)
      .putBoolean(KEY_BLOCK_TRACKERS, settings.blockTrackers)
      .putBoolean(KEY_DESKTOP_DEFAULT, settings.desktopModeDefault)
      .putFloat(KEY_FONT_SCALE, settings.fontScale.coerceIn(0.75f, 2.0f))
      .putBoolean(KEY_MEMORY_SAVER, settings.memorySaverEnabled)
      .putInt(KEY_MAX_AWAKE_TABS, settings.maxAwakeTabs.coerceIn(0, 20))
      .putBoolean(KEY_SUSPEND_MEDIA, settings.suspendMediaWhenInactive)
      .apply()
  }

  fun loadBookmarks(): List<BookmarkItem> {
    val raw = prefs.getString(KEY_BOOKMARKS, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      buildList {
        for (i in 0 until arr.length()) {
          val obj = arr.getJSONObject(i)
          val isFolder = obj.optBoolean("isFolder", false)
          val url = obj.optString("url", "")
          if (isFolder || url.isNotBlank()) {
            add(
              BookmarkItem(
                id = obj.optString("id", UUID.randomUUID().toString()),
                title = obj.optString("title", if (isFolder) "Папка" else url),
                url = if (isFolder) "" else url,
                createdAt = obj.optLong("createdAt", System.currentTimeMillis()),
                isFolder = isFolder,
                parentId = obj.optString("parentId", BOOKMARK_ROOT).ifBlank { BOOKMARK_ROOT }
              )
            )
          }
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun saveBookmarks(items: List<BookmarkItem>) {
    val arr = JSONArray()
    for (item in items) {
      arr.put(
        JSONObject()
          .put("id", item.id)
          .put("title", item.title)
          .put("url", item.url)
          .put("createdAt", item.createdAt)
          .put("isFolder", item.isFolder)
          .put("parentId", item.parentId)
      )
    }
    prefs.edit().putString(KEY_BOOKMARKS, arr.toString()).apply()
  }

  fun loadHistory(): List<HistoryItem> {
    val raw = prefs.getString(KEY_HISTORY, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      buildList {
        for (i in 0 until arr.length()) {
          val obj = arr.getJSONObject(i)
          val url = obj.optString("url", "")
          if (url.isNotBlank()) {
            add(
              HistoryItem(
                id = obj.optString("id", UUID.randomUUID().toString()),
                title = obj.optString("title", url),
                url = url,
                visitedAt = obj.optLong("visitedAt", System.currentTimeMillis())
              )
            )
          }
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun saveHistory(items: List<HistoryItem>) {
    val arr = JSONArray()
    for (item in items.take(MAX_HISTORY)) {
      arr.put(
        JSONObject()
          .put("id", item.id)
          .put("title", item.title)
          .put("url", item.url)
          .put("visitedAt", item.visitedAt)
      )
    }
    prefs.edit().putString(KEY_HISTORY, arr.toString()).apply()
  }

  fun loadTabGroups(): List<TabGroup> {
    val raw = prefs.getString(KEY_TAB_GROUPS, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      buildList {
        for (i in 0 until arr.length()) {
          val obj = arr.getJSONObject(i)
          add(
            TabGroup(
              id = obj.optString("id", UUID.randomUUID().toString()),
              title = obj.optString("title", "Группа"),
              color = enumOrDefault(obj.optString("color", null), TabGroupColor.NORI)
            )
          )
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun saveTabGroups(groups: List<TabGroup>) {
    val arr = JSONArray()
    for (g in groups) {
      arr.put(
        JSONObject()
          .put("id", g.id)
          .put("title", g.title)
          .put("color", g.color.name)
      )
    }
    prefs.edit().putString(KEY_TAB_GROUPS, arr.toString()).apply()
  }

  fun loadSession(): SavedSession {
    val raw = prefs.getString(KEY_SESSION, null) ?: return SavedSession()
    return try {
      val obj = JSONObject(raw)
      val arr = obj.optJSONArray("tabs") ?: return SavedSession()
      val tabs = buildList {
        for (i in 0 until arr.length()) {
          val item = arr.getJSONObject(i)
          val url = item.optString("url", "")
          if (url.isNotBlank()) {
            add(
              SavedTabEntry(
                url = url,
                title = item.optString("title", url),
                pinned = item.optBoolean("pinned", false),
                isDesktopMode = item.optBoolean("isDesktopMode", false),
                groupId = item.optString("groupId", "").takeIf { it.isNotBlank() }
              )
            )
          }
        }
      }
      val activeIndex = obj.optInt("activeIndex", 0).coerceIn(0, (tabs.size - 1).coerceAtLeast(0))
      SavedSession(tabs = tabs, activeIndex = activeIndex)
    } catch (_: Exception) {
      SavedSession()
    }
  }

  fun saveSession(session: SavedSession) {
    val arr = JSONArray()
    for (tab in session.tabs) {
      arr.put(
        JSONObject()
          .put("url", tab.url)
          .put("title", tab.title)
          .put("pinned", tab.pinned)
          .put("isDesktopMode", tab.isDesktopMode)
          .put("groupId", tab.groupId ?: "")
      )
    }
    val root = JSONObject()
      .put("tabs", arr)
      .put("activeIndex", session.activeIndex)
    prefs.edit().putString(KEY_SESSION, root.toString()).apply()
  }

  fun loadDownloads(): List<DownloadRecord> {
    val raw = prefs.getString(KEY_DOWNLOADS, null) ?: return emptyList()
    return try {
      val arr = JSONArray(raw)
      buildList {
        for (i in 0 until arr.length()) {
          val obj = arr.getJSONObject(i)
          add(
            DownloadRecord(
              id = obj.optString("id", UUID.randomUUID().toString()),
              fileName = obj.optString("fileName", "download"),
              url = obj.optString("url", ""),
              downloadManagerId = obj.optLong("downloadManagerId", -1L),
              createdAt = obj.optLong("createdAt", System.currentTimeMillis())
            )
          )
        }
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun saveDownloads(items: List<DownloadRecord>) {
    val arr = JSONArray()
    for (item in items.take(200)) {
      arr.put(
        JSONObject()
          .put("id", item.id)
          .put("fileName", item.fileName)
          .put("url", item.url)
          .put("downloadManagerId", item.downloadManagerId)
          .put("createdAt", item.createdAt)
      )
    }
    prefs.edit().putString(KEY_DOWNLOADS, arr.toString()).apply()
  }

  fun loadShieldAllowlist(): Set<String> {
    val raw = prefs.getStringSet(KEY_SHIELD_ALLOWLIST, emptySet())
    return raw?.toSet() ?: emptySet()
  }

  fun saveShieldAllowlist(hosts: Set<String>) {
    prefs.edit().putStringSet(KEY_SHIELD_ALLOWLIST, hosts.toSet()).apply()
  }

  private inline fun <reified T : Enum<T>> enumOrDefault(name: String?, default: T): T {
    if (name == null) return default
    return try {
      enumValueOf<T>(name)
    } catch (_: Exception) {
      default
    }
  }

  companion object {
    private const val KEY_THEME_MODE = "theme_mode"
    private const val KEY_PALETTE = "palette"
    private const val KEY_CUSTOM_HEX = "custom_seed_hex"
    private const val KEY_ADDRESS_BAR_POS = "address_bar_pos"
    private const val KEY_SEARCH_ENGINE = "search_engine"
    private const val KEY_CUSTOM_SEARCH_NAME = "custom_search_name"
    private const val KEY_CUSTOM_SEARCH_URL = "custom_search_url"
    private const val KEY_HOME_URL = "home_url"
    private const val KEY_RESTORE_SESSION = "restore_session"
    private const val KEY_SHOW_BOOKMARKS_BAR = "show_bookmarks_bar"
    private const val KEY_SHOW_CLOCK = "show_clock"
    private const val KEY_SHOW_GREETING = "show_greeting"
    private const val KEY_SHOW_SHORTCUTS = "show_shortcuts"
    private const val KEY_WALLPAPER_PRESET = "wallpaper_preset"
    private const val KEY_BLOCK_TRACKERS = "block_trackers"
    private const val KEY_DESKTOP_DEFAULT = "desktop_default"
    private const val KEY_FONT_SCALE = "font_scale"
    private const val KEY_MEMORY_SAVER = "memory_saver_enabled"
    private const val KEY_MAX_AWAKE_TABS = "max_awake_tabs"
    private const val KEY_SUSPEND_MEDIA = "suspend_media_inactive"
    private const val KEY_BOOKMARKS = "bookmarks_json"
    private const val KEY_HISTORY = "history_json"
    private const val KEY_TAB_GROUPS = "tab_groups_json"
    private const val KEY_SESSION = "session_json"
    private const val KEY_DOWNLOADS = "downloads_json"
    private const val KEY_SHIELD_ALLOWLIST = "shield_allowlist"
    private const val MAX_HISTORY = 500
  }
}

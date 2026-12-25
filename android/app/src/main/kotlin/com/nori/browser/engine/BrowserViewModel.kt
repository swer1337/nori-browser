package com.nori.browser.engine

import android.app.Application
import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Environment
import android.webkit.URLUtil
import android.widget.Toast
import androidx.lifecycle.AndroidViewModel
import com.nori.browser.data.AddressBarPosition
import com.nori.browser.data.BOOKMARK_ROOT
import com.nori.browser.data.BookmarkItem
import com.nori.browser.data.BrowserDialogState
import com.nori.browser.data.ClosedTabEntry
import com.nori.browser.data.DownloadRecord
import com.nori.browser.data.HistoryItem
import com.nori.browser.data.NORI_NEWTAB_URL
import com.nori.browser.data.NoriPalette
import com.nori.browser.data.NoriSettings
import com.nori.browser.data.NoriStorage
import com.nori.browser.data.SavedSession
import com.nori.browser.data.SavedTabEntry
import com.nori.browser.data.SearchEngine
import com.nori.browser.data.TabGroup
import com.nori.browser.data.TabGroupColor
import com.nori.browser.data.TabUiState
import com.nori.browser.data.ThemeMode
import com.nori.browser.data.WallpaperPreset
import com.nori.browser.data.formatDisplayHost
import com.nori.browser.data.normalizeBookmarkUrl
import com.nori.browser.data.normalizeHex
import com.nori.browser.data.resolveOmniboxInput
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.WebResponse
import java.util.UUID

class BrowserViewModel(application: Application) : AndroidViewModel(application) {
  private val appContext: Context = application.applicationContext
  private val storage = NoriStorage(appContext)
  private val runtime by lazy {
    GeckoRuntimeHolder.getOrCreate(
      context = appContext,
      blockTrackers = _settings.value.blockTrackers,
      themeMode = _settings.value.themeMode,
      fontScale = _settings.value.fontScale
    )
  }

  private val sessions = mutableMapOf<String, GeckoSession>()
  private val closedTabs = ArrayDeque<ClosedTabEntry>()

  private val _settings = MutableStateFlow(storage.loadSettings())
  val settings: StateFlow<NoriSettings> = _settings.asStateFlow()

  private val _bookmarks = MutableStateFlow(storage.loadBookmarks())
  val bookmarks: StateFlow<List<BookmarkItem>> = _bookmarks.asStateFlow()

  private val _history = MutableStateFlow(storage.loadHistory())
  val history: StateFlow<List<HistoryItem>> = _history.asStateFlow()

  private val _tabGroups = MutableStateFlow(storage.loadTabGroups())
  val tabGroups: StateFlow<List<TabGroup>> = _tabGroups.asStateFlow()

  private val _downloads = MutableStateFlow(storage.loadDownloads())
  val downloads: StateFlow<List<DownloadRecord>> = _downloads.asStateFlow()

  private val _shieldAllowlist = MutableStateFlow(storage.loadShieldAllowlist())
  val shieldAllowlist: StateFlow<Set<String>> = _shieldAllowlist.asStateFlow()

  private val _canReopenClosedTab = MutableStateFlow(false)
  val canReopenClosedTab: StateFlow<Boolean> = _canReopenClosedTab.asStateFlow()

  private val _tabs = MutableStateFlow<List<TabUiState>>(emptyList())
  val tabs: StateFlow<List<TabUiState>> = _tabs.asStateFlow()

  private val _activeTabId = MutableStateFlow("")
  val activeTabId: StateFlow<String> = _activeTabId.asStateFlow()

  private val _activeSession = MutableStateFlow<GeckoSession?>(null)
  val activeSession: StateFlow<GeckoSession?> = _activeSession.asStateFlow()

  private val _dialogState = MutableStateFlow<BrowserDialogState?>(null)
  val dialogState: StateFlow<BrowserDialogState?> = _dialogState.asStateFlow()

  private val _toastMessage = MutableStateFlow<String?>(null)
  val toastMessage: StateFlow<String?> = _toastMessage.asStateFlow()

  init {
    restoreInitialTabs()
  }

  private fun restoreInitialTabs() {
    val saved = if (_settings.value.restoreSession) storage.loadSession() else SavedSession()
    if (saved.tabs.isEmpty()) {
      val id = UUID.randomUUID().toString()
      _tabs.value = listOf(TabUiState(id = id))
      _activeTabId.value = id
      return
    }

    val validGroupIds = _tabGroups.value.map { it.id }.toSet()
    val restored = saved.tabs.map { entry ->
      val isNewTab = entry.url == NORI_NEWTAB_URL || entry.url.isBlank()
      TabUiState(
        id = UUID.randomUUID().toString(),
        url = entry.url.ifBlank { NORI_NEWTAB_URL },
        title = entry.title.ifBlank { if (isNewTab) "Новая вкладка" else entry.url },
        isPrivate = false,
        isLoading = false,
        isDesktopMode = entry.isDesktopMode,
        pinned = entry.pinned,
        groupId = entry.groupId?.takeIf { it in validGroupIds },
        discarded = !isNewTab,
        lastActiveAt = System.currentTimeMillis()
      )
    }

    _tabs.value = restored
    val activeIdx = saved.activeIndex.coerceIn(0, restored.lastIndex)
    val activeTab = restored[activeIdx]
    _activeTabId.value = activeTab.id

    if (!activeTab.isNewTab) {
      wakeTab(activeTab.id)
      _activeSession.value = sessions[activeTab.id]
    }
  }

  private fun persistSession() {
    val regularTabs = _tabs.value.filterNot { it.isPrivate }
    if (regularTabs.isEmpty()) {
      storage.saveSession(SavedSession())
      return
    }
    val activeIdx = regularTabs.indexOfFirst { it.id == _activeTabId.value }.coerceAtLeast(0)
    storage.saveSession(
      SavedSession(
        tabs = regularTabs.map {
          SavedTabEntry(
            url = it.url,
            title = it.title,
            pinned = it.pinned,
            isDesktopMode = it.isDesktopMode,
            groupId = it.groupId
          )
        },
        activeIndex = activeIdx
      )
    )
  }

  fun getActiveTab(): TabUiState {
    val id = _activeTabId.value
    return _tabs.value.firstOrNull { it.id == id } ?: _tabs.value.first()
  }

  fun getTabMemoryCounts(): Pair<Int, Int> {
    val webTabs = _tabs.value.filterNot { it.isNewTab }
    val awake = webTabs.count { sessions.containsKey(it.id) && !it.discarded }
    val sleeping = webTabs.count { !sessions.containsKey(it.id) || it.discarded }
    return awake to sleeping
  }

  fun createTab(
    rawUrl: String = NORI_NEWTAB_URL,
    isPrivate: Boolean = false,
    activate: Boolean = true,
    pinned: Boolean = false,
    groupId: String? = null
  ): String {
    val id = UUID.randomUUID().toString()
    val resolvedUrl = resolveOmniboxInput(
      rawUrl,
      _settings.value.searchEngine,
      _settings.value.customSearchUrl
    )
    val isNewTab = resolvedUrl == NORI_NEWTAB_URL

    val tabState = TabUiState(
      id = id,
      url = resolvedUrl,
      title = if (isNewTab) "Новая вкладка" else resolvedUrl,
      isPrivate = isPrivate,
      isLoading = !isNewTab && activate,
      isDesktopMode = _settings.value.desktopModeDefault,
      pinned = pinned,
      groupId = groupId,
      discarded = !isNewTab && !activate,
      lastActiveAt = System.currentTimeMillis()
    )

    _tabs.update { list -> insertWithPinOrder(list, tabState) }

    if (!isNewTab && activate) {
      val session = createAndOpenSession(id, isPrivate, tabState.isDesktopMode, resolvedUrl)
      session.loadUri(resolvedUrl)
    }

    if (activate) {
      selectTab(id)
    } else {
      persistSession()
    }
    return id
  }

  private fun insertWithPinOrder(list: List<TabUiState>, item: TabUiState): List<TabUiState> {
    if (!item.pinned) return list + item
    val lastPinnedIdx = list.indexOfLast { it.pinned }
    val mutable = list.toMutableList()
    mutable.add(lastPinnedIdx + 1, item)
    return mutable
  }

  fun selectTab(tabId: String) {
    val prevId = _activeTabId.value
    val now = System.currentTimeMillis()
    if (prevId != tabId) {
      sessions[prevId]?.setActive(false)
      updateTab(prevId) { it.copy(lastActiveAt = now) }
    }

    _activeTabId.value = tabId
    updateTab(tabId) { it.copy(lastActiveAt = now) }

    val target = _tabs.value.firstOrNull { it.id == tabId }
    if (target != null && !target.isNewTab && !sessions.containsKey(tabId)) {
      wakeTab(tabId)
    }

    val nextSession = sessions[tabId]
    nextSession?.setActive(true)
    _activeSession.value = nextSession

    enforceAwakeTabLimit()
    persistSession()
  }

  private fun wakeTab(tabId: String) {
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    if (tab.isNewTab || sessions.containsKey(tabId)) return

    val session = createAndOpenSession(tabId, tab.isPrivate, tab.isDesktopMode, tab.url)
    updateTab(tabId) { it.copy(discarded = false, isLoading = true, progress = 12) }
    session.loadUri(tab.url)
  }

  fun discardTab(tabId: String): Boolean {
    if (tabId == _activeTabId.value) return false
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return false
    if (tab.isNewTab || !sessions.containsKey(tabId)) return false

    sessions.remove(tabId)?.close()
    updateTab(tabId) { it.copy(discarded = true, isLoading = false, progress = 0) }
    return true
  }

  fun discardInactiveTabs(): Int {
    var count = 0
    for (tab in _tabs.value) {
      if (tab.id != _activeTabId.value && !tab.isNewTab && sessions.containsKey(tab.id)) {
        if (discardTab(tab.id)) count += 1
      }
    }
    return count
  }

  private fun enforceAwakeTabLimit() {
    val prefs = _settings.value
    if (!prefs.memorySaverEnabled || prefs.maxAwakeTabs <= 0) return

    val awake = _tabs.value.filter { !it.isNewTab && sessions.containsKey(it.id) }
    if (awake.size <= prefs.maxAwakeTabs) return

    val candidates = awake
      .filter { it.id != _activeTabId.value && !it.pinned }
      .sortedBy { it.lastActiveAt }

    var remaining = awake.size
    for (candidate in candidates) {
      if (remaining <= prefs.maxAwakeTabs) break
      if (discardTab(candidate.id)) remaining -= 1
    }
  }

  fun duplicateTab(tabId: String) {
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    createTab(
      rawUrl = tab.url,
      isPrivate = tab.isPrivate,
      activate = true,
      pinned = tab.pinned,
      groupId = tab.groupId
    )
  }

  fun togglePinTab(tabId: String) {
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    val nextPinned = !tab.pinned
    _tabs.update { list ->
      val updated = list.map { if (it.id == tabId) it.copy(pinned = nextPinned) else it }
      val pinnedList = updated.filter { it.pinned }
      val regularList = updated.filterNot { it.pinned }
      pinnedList + regularList
    }
    persistSession()
  }

  fun reopenClosedTab() {
    val entry = if (closedTabs.isNotEmpty()) closedTabs.removeLast() else return
    _canReopenClosedTab.value = closedTabs.isNotEmpty()
    createTab(
      rawUrl = entry.url,
      isPrivate = false,
      activate = true,
      pinned = entry.pinned,
      groupId = entry.groupId?.takeIf { id -> _tabGroups.value.any { it.id == id } }
    )
  }

  fun closeTab(tabId: String) {
    val currentTabs = _tabs.value
    val index = currentTabs.indexOfFirst { it.id == tabId }
    if (index == -1) return

    val closing = currentTabs[index]
    if (!closing.isPrivate && !closing.isNewTab) {
      closedTabs.addLast(
        ClosedTabEntry(
          url = closing.url,
          title = closing.title,
          pinned = closing.pinned,
          groupId = closing.groupId
        )
      )
      while (closedTabs.size > 15) closedTabs.removeFirst()
      _canReopenClosedTab.value = true
    }

    sessions.remove(tabId)?.close()

    val remaining = currentTabs.filterNot { it.id == tabId }
    if (remaining.isEmpty()) {
      val freshId = UUID.randomUUID().toString()
      _tabs.value = listOf(TabUiState(id = freshId))
      _activeTabId.value = freshId
      _activeSession.value = null
      persistSession()
      return
    }

    _tabs.value = remaining
    if (_activeTabId.value == tabId) {
      val nextTab = remaining[index.coerceAtMost(remaining.lastIndex)]
      selectTab(nextTab.id)
    } else {
      persistSession()
    }
  }

  fun closeAllTabs(isPrivate: Boolean) {
    val toClose = _tabs.value.filter { it.isPrivate == isPrivate && !it.pinned }.map { it.id }
    toClose.forEach { id ->
      sessions.remove(id)?.close()
    }
    val remaining = _tabs.value.filterNot { it.id in toClose }
    if (remaining.isEmpty()) {
      val freshId = UUID.randomUUID().toString()
      _tabs.value = listOf(TabUiState(id = freshId, isPrivate = isPrivate))
      _activeTabId.value = freshId
      _activeSession.value = null
    } else {
      _tabs.value = remaining
      if (remaining.none { it.id == _activeTabId.value }) {
        selectTab(remaining.last().id)
      }
    }
    persistSession()
  }

  // Tab Groups
  fun createTabGroup(tabId: String, title: String, color: TabGroupColor) {
    val group = TabGroup(
      id = UUID.randomUUID().toString(),
      title = title.trim().ifBlank { "Группа ${_tabGroups.value.size + 1}" },
      color = color
    )
    _tabGroups.update { list -> (list + group).also { storage.saveTabGroups(it) } }
    assignTabGroup(tabId, group.id)
  }

  fun assignTabGroup(tabId: String, groupId: String?) {
    updateTab(tabId) { it.copy(groupId = groupId) }
    persistSession()
  }

  fun deleteTabGroup(groupId: String) {
    _tabGroups.update { list -> list.filterNot { it.id == groupId }.also { storage.saveTabGroups(it) } }
    _tabs.update { list ->
      list.map { if (it.groupId == groupId) it.copy(groupId = null) else it }
    }
    persistSession()
  }

  fun goHome() {
    navigate(_settings.value.homeUrl.ifBlank { NORI_NEWTAB_URL })
  }

  fun navigate(rawInput: String, tabId: String = _activeTabId.value) {
    val resolvedUrl = resolveOmniboxInput(
      rawInput,
      _settings.value.searchEngine,
      _settings.value.customSearchUrl
    )
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return

    if (resolvedUrl == NORI_NEWTAB_URL) {
      sessions.remove(tabId)?.close()
      updateTab(tabId) {
        it.copy(
          url = NORI_NEWTAB_URL,
          title = "Новая вкладка",
          isLoading = false,
          progress = 0,
          canGoBack = false,
          canGoForward = false,
          isSecure = false,
          isFullScreen = false,
          discarded = false
        )
      }
      if (tabId == _activeTabId.value) {
        _activeSession.value = null
      }
      persistSession()
      return
    }

    val existingSession = sessions[tabId]
    val session = existingSession ?: createAndOpenSession(
      tabId = tabId,
      isPrivate = tab.isPrivate,
      desktopMode = tab.isDesktopMode,
      initialUrl = resolvedUrl
    )

    updateTab(tabId) {
      it.copy(
        url = resolvedUrl,
        isLoading = true,
        progress = 10,
        discarded = false,
        lastActiveAt = System.currentTimeMillis()
      )
    }

    if (tabId == _activeTabId.value) {
      session.setActive(true)
      _activeSession.value = session
    }

    session.loadUri(resolvedUrl)
    enforceAwakeTabLimit()
    persistSession()
  }

  fun goBack() {
    val tabId = _activeTabId.value
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    val session = sessions[tabId] ?: return
    if (tab.canGoBack) session.goBack()
  }

  fun goForward() {
    val tabId = _activeTabId.value
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    val session = sessions[tabId] ?: return
    if (tab.canGoForward) session.goForward()
  }

  fun reload() {
    val tabId = _activeTabId.value
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    if (!tab.isNewTab && !sessions.containsKey(tabId)) {
      wakeTab(tabId)
      _activeSession.value = sessions[tabId]
      return
    }
    sessions[tabId]?.reload()
  }

  fun stop() {
    sessions[_activeTabId.value]?.stop()
  }

  fun toggleDesktopMode() {
    val tabId = _activeTabId.value
    val tab = _tabs.value.firstOrNull { it.id == tabId } ?: return
    val nextDesktop = !tab.isDesktopMode
    updateTab(tabId) { it.copy(isDesktopMode = nextDesktop) }
    sessions[tabId]?.let { session ->
      session.settings.userAgentMode =
        if (nextDesktop) GeckoSessionSettings.USER_AGENT_MODE_DESKTOP
        else GeckoSessionSettings.USER_AGENT_MODE_MOBILE
      session.reload()
    }
    persistSession()
  }

  fun exitFullScreen() {
    val tabId = _activeTabId.value
    sessions[tabId]?.exitFullScreen()
    updateTab(tabId) { it.copy(isFullScreen = false) }
  }

  fun findInPage(query: String, findNext: Boolean = false, backwards: Boolean = false) {
    val session = sessions[_activeTabId.value] ?: return
    if (query.isBlank()) {
      session.finder.clear()
      return
    }
    val flags = if (backwards) GeckoSession.FINDER_FIND_BACKWARDS else 0
    session.finder.find(query, flags)
  }

  fun clearFindInPage() {
    sessions[_activeTabId.value]?.finder?.clear()
  }

  // Per-site tracker shield
  fun isShieldEnabledForHost(host: String): Boolean {
    if (!_settings.value.blockTrackers) return false
    val key = host.trim().lowercase()
    return key.isEmpty() || key !in _shieldAllowlist.value
  }

  fun toggleShieldForHost(host: String) {
    val key = host.trim().lowercase()
    if (key.isEmpty()) return
    _shieldAllowlist.update { current ->
      val next = if (key in current) current - key else current + key
      storage.saveShieldAllowlist(next)
      next
    }
    val enabledForHost = isShieldEnabledForHost(key)
    for (tab in _tabs.value) {
      if (formatDisplayHost(tab.url).lowercase() == key) {
        sessions[tab.id]?.settings?.useTrackingProtection = enabledForHost
      }
    }
    sessions[_activeTabId.value]?.reload()
  }

  // Bookmarks & Folders CRUD
  fun isCurrentBookmarked(): Boolean {
    val url = getActiveTab().url
    if (url == NORI_NEWTAB_URL) return false
    return _bookmarks.value.any { !it.isFolder && normalizeForCompare(it.url) == normalizeForCompare(url) }
  }

  fun toggleCurrentBookmark() {
    val tab = getActiveTab()
    if (tab.isNewTab) return
    val existing = _bookmarks.value.firstOrNull {
      !it.isFolder && normalizeForCompare(it.url) == normalizeForCompare(tab.url)
    }
    if (existing != null) {
      deleteBookmark(existing.id)
      showToast("Закладка удалена")
    } else {
      addBookmark(tab.title.ifBlank { tab.url }, tab.url, BOOKMARK_ROOT)
      showToast("Добавлено в закладки")
    }
  }

  fun addBookmark(title: String, rawUrl: String, parentId: String = BOOKMARK_ROOT) {
    val url = normalizeBookmarkUrl(rawUrl)
    if (url.isBlank()) return
    val item = BookmarkItem(
      id = UUID.randomUUID().toString(),
      title = title.trim().ifBlank { url },
      url = url,
      isFolder = false,
      parentId = parentId
    )
    _bookmarks.update { list -> (list + item).also { storage.saveBookmarks(it) } }
  }

  fun addBookmarkFolder(title: String, parentId: String = BOOKMARK_ROOT) {
    val cleanTitle = title.trim().ifBlank { "Новая папка" }
    val item = BookmarkItem(
      id = UUID.randomUUID().toString(),
      title = cleanTitle,
      url = "",
      isFolder = true,
      parentId = parentId
    )
    _bookmarks.update { list -> (list + item).also { storage.saveBookmarks(it) } }
  }

  fun updateBookmark(id: String, title: String, rawUrl: String?, parentId: String? = null) {
    _bookmarks.update { list ->
      val target = list.firstOrNull { it.id == id } ?: return@update list
      val safeParent = if (parentId != null && parentId != id && !(target.isFolder && isFolderDescendant(list, parentId, id))) {
        parentId
      } else {
        target.parentId
      }
      list.map { item ->
        if (item.id == id) {
          val nextUrl = if (item.isFolder) "" else normalizeBookmarkUrl(rawUrl ?: item.url)
          item.copy(
            title = title.trim().ifBlank { if (item.isFolder) "Папка" else nextUrl },
            url = nextUrl,
            parentId = safeParent
          )
        } else item
      }.also { storage.saveBookmarks(it) }
    }
  }

  fun deleteBookmark(id: String) {
    _bookmarks.update { list ->
      val toDelete = mutableSetOf(id)
      var added = true
      while (added) {
        added = false
        for (node in list) {
          if (node.id !in toDelete && node.parentId in toDelete) {
            toDelete.add(node.id)
            added = true
          }
        }
      }
      list.filterNot { it.id in toDelete }.also { storage.saveBookmarks(it) }
    }
  }

  private fun isFolderDescendant(list: List<BookmarkItem>, candidateId: String, ancestorId: String): Boolean {
    val map = list.associateBy { it.id }
    var curr: String? = candidateId
    val visited = mutableSetOf<String>()
    while (curr != null && curr !in visited) {
      if (curr == ancestorId) return true
      visited.add(curr)
      curr = map[curr]?.parentId
    }
    return false
  }

  // History & Downloads CRUD
  fun deleteHistoryItem(id: String) {
    _history.update { list -> list.filterNot { it.id == id }.also { storage.saveHistory(it) } }
  }

  fun clearHistory() {
    _history.value = emptyList()
    storage.saveHistory(emptyList())
  }

  fun removeDownload(id: String) {
    _downloads.update { list -> list.filterNot { it.id == id }.also { storage.saveDownloads(it) } }
  }

  fun clearDownloads() {
    _downloads.value = emptyList()
    storage.saveDownloads(emptyList())
  }

  fun clearAllBrowsingData() {
    clearHistory()
    GeckoRuntimeHolder.clearBrowsingData {
      showToast("Данные браузера очищены")
    }
  }

  // Settings updates
  fun updateThemeMode(mode: ThemeMode) {
    updateSettings { it.copy(themeMode = mode) }
    GeckoRuntimeHolder.applyThemeMode(mode)
  }

  fun updatePalette(palette: NoriPalette) {
    updateSettings { it.copy(palette = palette) }
  }

  fun updateCustomSeedHex(hex: String) {
    updateSettings {
      it.copy(palette = NoriPalette.CUSTOM, customSeedHex = normalizeHex(hex, it.customSeedHex))
    }
  }

  fun updateAddressBarPosition(position: AddressBarPosition) {
    updateSettings { it.copy(addressBarPosition = position) }
  }

  fun updateSearchEngine(engine: SearchEngine) {
    updateSettings { it.copy(searchEngine = engine) }
  }

  fun updateCustomSearch(name: String, urlTemplate: String) {
    updateSettings {
      it.copy(customSearchName = name.trim().ifBlank { "Мой поиск" }, customSearchUrl = urlTemplate.trim())
    }
  }

  fun updateHomeUrl(url: String) {
    updateSettings { it.copy(homeUrl = url.trim().ifBlank { NORI_NEWTAB_URL }) }
  }

  fun updateRestoreSession(enabled: Boolean) {
    updateSettings { it.copy(restoreSession = enabled) }
  }

  fun updateShowBookmarksBar(visible: Boolean) {
    updateSettings { it.copy(showBookmarksBar = visible) }
  }

  fun updateNewTabPrefs(
    showClock: Boolean = _settings.value.showClock,
    showGreeting: Boolean = _settings.value.showGreeting,
    showShortcuts: Boolean = _settings.value.showShortcuts,
    wallpaperPreset: WallpaperPreset = _settings.value.wallpaperPreset
  ) {
    updateSettings {
      it.copy(
        showClock = showClock,
        showGreeting = showGreeting,
        showShortcuts = showShortcuts,
        wallpaperPreset = wallpaperPreset
      )
    }
  }

  fun updateBlockTrackers(enabled: Boolean) {
    updateSettings { it.copy(blockTrackers = enabled) }
    GeckoRuntimeHolder.applyTrackerBlocking(enabled)
    for (tab in _tabs.value) {
      val host = formatDisplayHost(tab.url).lowercase()
      sessions[tab.id]?.settings?.useTrackingProtection = enabled && host !in _shieldAllowlist.value
    }
  }

  fun updateDesktopModeDefault(enabled: Boolean) {
    updateSettings { it.copy(desktopModeDefault = enabled) }
  }

  fun updateFontScale(scale: Float) {
    val clamped = ((scale.coerceIn(0.75f, 2.0f) * 20).toInt() / 20f)
    updateSettings { it.copy(fontScale = clamped) }
    GeckoRuntimeHolder.applyFontScale(clamped)
  }

  fun updateMemorySaver(enabled: Boolean, maxAwakeTabs: Int = _settings.value.maxAwakeTabs) {
    updateSettings { it.copy(memorySaverEnabled = enabled, maxAwakeTabs = maxAwakeTabs.coerceIn(0, 20)) }
    enforceAwakeTabLimit()
  }

  fun updateSuspendMedia(enabled: Boolean) {
    updateSettings { it.copy(suspendMediaWhenInactive = enabled) }
    sessions.values.forEach { it.settings.suspendMediaWhenInactive = enabled }
  }

  fun resetSettings() {
    val fresh = NoriSettings()
    _settings.value = fresh
    storage.saveSettings(fresh)
    GeckoRuntimeHolder.applyThemeMode(fresh.themeMode)
    GeckoRuntimeHolder.applyTrackerBlocking(fresh.blockTrackers)
    GeckoRuntimeHolder.applyFontScale(fresh.fontScale)
    showToast("Настройки сброшены")
  }

  fun dismissToast() {
    _toastMessage.value = null
  }

  private fun showToast(message: String) {
    _toastMessage.value = message
  }

  private fun updateSettings(transform: (NoriSettings) -> NoriSettings) {
    _settings.update { current -> transform(current).also { storage.saveSettings(it) } }
  }

  private fun updateTab(tabId: String, transform: (TabUiState) -> TabUiState) {
    _tabs.update { list -> list.map { if (it.id == tabId) transform(it) else it } }
  }

  private fun recordVisit(url: String, title: String) {
    if (url.isBlank() || url == NORI_NEWTAB_URL || url.startsWith("about:")) return
    _history.update { list ->
      val filtered = list.filterNot { it.url == url }
      val next = listOf(
        HistoryItem(
          id = UUID.randomUUID().toString(),
          title = title.ifBlank { url },
          url = url,
          visitedAt = System.currentTimeMillis()
        )
      ) + filtered
      next.take(500).also { storage.saveHistory(it) }
    }
  }

  private fun updateHistoryTitle(url: String, title: String) {
    if (title.isBlank()) return
    _history.update { list ->
      val idx = list.indexOfFirst { it.url == url }
      if (idx == -1 || list[idx].title == title) return@update list
      list.toMutableList().apply {
        this[idx] = this[idx].copy(title = title)
      }.also { storage.saveHistory(it) }
    }
  }

  private fun normalizeForCompare(raw: String): String = raw.trim().trimEnd('/').lowercase()

  private fun createAndOpenSession(
    tabId: String,
    isPrivate: Boolean,
    desktopMode: Boolean,
    initialUrl: String = ""
  ): GeckoSession {
    val host = formatDisplayHost(initialUrl).lowercase()
    val trackingOn = _settings.value.blockTrackers && (host.isEmpty() || host !in _shieldAllowlist.value)

    val sessionSettings = GeckoSessionSettings.Builder()
      .usePrivateMode(isPrivate)
      .useTrackingProtection(trackingOn)
      .suspendMediaWhenInactive(_settings.value.suspendMediaWhenInactive)
      .userAgentMode(
        if (desktopMode) GeckoSessionSettings.USER_AGENT_MODE_DESKTOP
        else GeckoSessionSettings.USER_AGENT_MODE_MOBILE
      )
      .build()

    val session = GeckoSession(sessionSettings)

    session.navigationDelegate = object : GeckoSession.NavigationDelegate {
      override fun onLocationChange(
        session: GeckoSession,
        url: String?,
        perms: List<GeckoSession.PermissionDelegate.ContentPermission>,
        hasUserGesture: Boolean
      ) {
        val safeUrl = url ?: return
        updateTab(tabId) { it.copy(url = safeUrl) }
        if (!isPrivate && safeUrl.startsWith("http")) {
          val currentTitle = _tabs.value.firstOrNull { it.id == tabId }?.title ?: safeUrl
          recordVisit(safeUrl, currentTitle)
        }
        persistSession()
      }

      override fun onCanGoBack(session: GeckoSession, canGoBack: Boolean) {
        updateTab(tabId) { it.copy(canGoBack = canGoBack) }
      }

      override fun onCanGoForward(session: GeckoSession, canGoForward: Boolean) {
        updateTab(tabId) { it.copy(canGoForward = canGoForward) }
      }

      override fun onNewSession(session: GeckoSession, uri: String): GeckoResult<GeckoSession> {
        val newTabId = UUID.randomUUID().toString()
        val newSession = createAndOpenSession(
          tabId = newTabId,
          isPrivate = isPrivate,
          desktopMode = _settings.value.desktopModeDefault,
          initialUrl = uri
        )
        _tabs.update {
          it + TabUiState(
            id = newTabId,
            url = uri,
            title = uri,
            isPrivate = isPrivate,
            isLoading = true,
            isDesktopMode = _settings.value.desktopModeDefault
          )
        }
        selectTab(newTabId)
        return GeckoResult.fromValue(newSession)
      }
    }

    session.progressDelegate = object : GeckoSession.ProgressDelegate {
      override fun onPageStart(session: GeckoSession, url: String) {
        updateTab(tabId) { it.copy(url = url, isLoading = true, progress = 12) }
      }

      override fun onPageStop(session: GeckoSession, success: Boolean) {
        updateTab(tabId) { it.copy(isLoading = false, progress = 100) }
      }

      override fun onProgressChange(session: GeckoSession, progress: Int) {
        updateTab(tabId) { it.copy(progress = progress, isLoading = progress < 100) }
      }

      override fun onSecurityChange(
        session: GeckoSession,
        securityInfo: GeckoSession.ProgressDelegate.SecurityInformation
      ) {
        updateTab(tabId) { it.copy(isSecure = securityInfo.isSecure) }
      }
    }

    session.contentDelegate = object : GeckoSession.ContentDelegate {
      override fun onTitleChange(session: GeckoSession, title: String?) {
        val clean = title?.trim()
        if (!clean.isNullOrEmpty()) {
          updateTab(tabId) { it.copy(title = clean) }
          val tabUrl = _tabs.value.firstOrNull { it.id == tabId }?.url
          if (!isPrivate && tabUrl != null) {
            updateHistoryTitle(tabUrl, clean)
          }
          persistSession()
        }
      }

      override fun onFullScreen(session: GeckoSession, fullScreen: Boolean) {
        updateTab(tabId) { it.copy(isFullScreen = fullScreen) }
      }

      override fun onExternalResponse(session: GeckoSession, response: WebResponse) {
        try {
          val fileName = URLUtil.guessFileName(
            response.uri,
            response.headers["Content-Disposition"],
            response.headers["Content-Type"]
          )
          val request = DownloadManager.Request(Uri.parse(response.uri))
            .setTitle(fileName)
            .setDescription("Загрузка через Nori")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
          val dm = appContext.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
          val dmId = dm.enqueue(request)
          val record = DownloadRecord(
            id = UUID.randomUUID().toString(),
            fileName = fileName,
            url = response.uri,
            downloadManagerId = dmId
          )
          _downloads.update { list -> (listOf(record) + list).also { storage.saveDownloads(it) } }
          Toast.makeText(appContext, "Загрузка: $fileName", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
          Toast.makeText(appContext, "Не удалось начать загрузку", Toast.LENGTH_SHORT).show()
        }
      }
    }

    session.permissionDelegate = object : GeckoSession.PermissionDelegate {
      override fun onContentPermissionRequest(
        session: GeckoSession,
        perm: GeckoSession.PermissionDelegate.ContentPermission
      ): GeckoResult<Int> {
        return when (perm.permission) {
          GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_AUDIBLE,
          GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_INAUDIBLE,
          GeckoSession.PermissionDelegate.PERMISSION_MEDIA_KEY_SYSTEM_ACCESS ->
            GeckoResult.fromValue(GeckoSession.PermissionDelegate.ContentPermission.VALUE_ALLOW)
          else ->
            GeckoResult.fromValue(GeckoSession.PermissionDelegate.ContentPermission.VALUE_DENY)
        }
      }
    }

    session.promptDelegate = object : GeckoSession.PromptDelegate {
      override fun onAlertPrompt(
        session: GeckoSession,
        prompt: GeckoSession.PromptDelegate.AlertPrompt
      ): GeckoResult<GeckoSession.PromptDelegate.PromptResponse> {
        val result = GeckoResult<GeckoSession.PromptDelegate.PromptResponse>()
        _dialogState.value = BrowserDialogState.Alert(
          title = prompt.title ?: "Сообщение сайта",
          message = prompt.message ?: "",
          onDismiss = {
            _dialogState.value = null
            result.complete(prompt.dismiss())
          }
        )
        return result
      }

      override fun onButtonPrompt(
        session: GeckoSession,
        prompt: GeckoSession.PromptDelegate.ButtonPrompt
      ): GeckoResult<GeckoSession.PromptDelegate.PromptResponse> {
        val result = GeckoResult<GeckoSession.PromptDelegate.PromptResponse>()
        _dialogState.value = BrowserDialogState.Confirm(
          title = prompt.title ?: "Подтверждение",
          message = prompt.message ?: "",
          onResult = { ok ->
            _dialogState.value = null
            val type = if (ok) {
              GeckoSession.PromptDelegate.ButtonPrompt.Type.POSITIVE
            } else {
              GeckoSession.PromptDelegate.ButtonPrompt.Type.NEGATIVE
            }
            result.complete(prompt.confirm(type))
          }
        )
        return result
      }

      override fun onTextPrompt(
        session: GeckoSession,
        prompt: GeckoSession.PromptDelegate.TextPrompt
      ): GeckoResult<GeckoSession.PromptDelegate.PromptResponse> {
        val result = GeckoResult<GeckoSession.PromptDelegate.PromptResponse>()
        _dialogState.value = BrowserDialogState.TextInput(
          title = prompt.title ?: "Ввод",
          message = prompt.message ?: "",
          defaultValue = prompt.defaultValue ?: "",
          onResult = { text ->
            _dialogState.value = null
            if (text != null) result.complete(prompt.confirm(text))
            else result.complete(prompt.dismiss())
          }
        )
        return result
      }
    }

    session.open(runtime)
    sessions[tabId] = session
    return session
  }

  override fun onCleared() {
    persistSession()
    sessions.values.forEach { it.close() }
    sessions.clear()
    super.onCleared()
  }
}

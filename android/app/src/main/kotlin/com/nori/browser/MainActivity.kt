package com.nori.browser

import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.nori.browser.data.AddressBarPosition
import com.nori.browser.data.BookmarkItem
import com.nori.browser.data.BrowserDialogState
import com.nori.browser.data.DownloadRecord
import com.nori.browser.data.HistoryItem
import com.nori.browser.data.NoriSettings
import com.nori.browser.data.TabGroup
import com.nori.browser.data.TabUiState
import com.nori.browser.data.formatDisplayHost
import com.nori.browser.engine.BrowserViewModel
import com.nori.browser.ui.components.BrowserAddressBar
import com.nori.browser.ui.components.GeckoSurface
import com.nori.browser.ui.components.NewTabView
import com.nori.browser.ui.sheets.BookmarksSheet
import com.nori.browser.ui.sheets.BrowserMenuSheet
import com.nori.browser.ui.sheets.CommandPaletteSheet
import com.nori.browser.ui.sheets.DownloadsSheet
import com.nori.browser.ui.sheets.HistorySheet
import com.nori.browser.ui.sheets.SettingsSheet
import com.nori.browser.ui.sheets.SiteInfoSheet
import com.nori.browser.ui.sheets.TabSwitcherSheet
import com.nori.browser.ui.theme.NoriTheme
import com.nori.browser.ui.theme.isNoriDarkTheme

class MainActivity : ComponentActivity() {
  private val viewModel: BrowserViewModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    handleViewIntent(intent)

    setContent {
      val settings by viewModel.settings.collectAsState()
      val tabs by viewModel.tabs.collectAsState()
      val tabGroups by viewModel.tabGroups.collectAsState()
      val activeTabId by viewModel.activeTabId.collectAsState()
      val activeSession by viewModel.activeSession.collectAsState()
      val bookmarks by viewModel.bookmarks.collectAsState()
      val history by viewModel.history.collectAsState()
      val downloads by viewModel.downloads.collectAsState()
      val canReopenClosed by viewModel.canReopenClosedTab.collectAsState()
      val dialogState by viewModel.dialogState.collectAsState()
      val toastMessage by viewModel.toastMessage.collectAsState()

      val activeTab = tabs.firstOrNull { it.id == activeTabId } ?: tabs.first()
      val darkTheme = isNoriDarkTheme(settings.themeMode, activeTab.isPrivate)

      LaunchedEffect(activeTab.isFullScreen, darkTheme) {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.isAppearanceLightStatusBars = !darkTheme
        controller.isAppearanceLightNavigationBars = !darkTheme
        if (activeTab.isFullScreen) {
          controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
        }
      }

      LaunchedEffect(toastMessage) {
        toastMessage?.let { msg ->
          Toast.makeText(this@MainActivity, msg, Toast.LENGTH_SHORT).show()
          viewModel.dismissToast()
        }
      }

      NoriTheme(
        themeMode = settings.themeMode,
        palette = settings.palette,
        customSeedHex = settings.customSeedHex,
        isPrivate = activeTab.isPrivate
      ) {
        BrowserRootScreen(
          viewModel = viewModel,
          activeTab = activeTab,
          tabs = tabs,
          tabGroups = tabGroups,
          activeSession = activeSession,
          settings = settings,
          bookmarks = bookmarks,
          history = history,
          downloads = downloads,
          canReopenClosed = canReopenClosed,
          dialogState = dialogState
        )
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handleViewIntent(intent)
  }

  private fun handleViewIntent(intent: Intent?) {
    if (intent?.action == Intent.ACTION_VIEW) {
      val data = intent.dataString
      if (!data.isNullOrBlank() && (data.startsWith("http://") || data.startsWith("https://"))) {
        viewModel.createTab(rawUrl = data, isPrivate = false, activate = true)
      }
    }
  }
}

@Composable
private fun BrowserRootScreen(
  viewModel: BrowserViewModel,
  activeTab: TabUiState,
  tabs: List<TabUiState>,
  tabGroups: List<TabGroup>,
  activeSession: org.mozilla.geckoview.GeckoSession?,
  settings: NoriSettings,
  bookmarks: List<BookmarkItem>,
  history: List<HistoryItem>,
  downloads: List<DownloadRecord>,
  canReopenClosed: Boolean,
  dialogState: BrowserDialogState?
) {
  val context = LocalContext.current
  var isEditingUrl by remember { mutableStateOf(false) }
  var findActive by remember { mutableStateOf(false) }
  var showTabsSheet by remember { mutableStateOf(false) }
  var showMenuSheet by remember { mutableStateOf(false) }
  var showBookmarksSheet by remember { mutableStateOf(false) }
  var showHistorySheet by remember { mutableStateOf(false) }
  var showDownloadsSheet by remember { mutableStateOf(false) }
  var showSettingsSheet by remember { mutableStateOf(false) }
  var showSiteInfoSheet by remember { mutableStateOf(false) }
  var showCommandPalette by remember { mutableStateOf(false) }

  val isBottomBar = settings.addressBarPosition == AddressBarPosition.BOTTOM

  BackHandler(enabled = activeTab.isFullScreen || isEditingUrl || findActive || activeTab.canGoBack) {
    when {
      activeTab.isFullScreen -> viewModel.exitFullScreen()
      isEditingUrl -> isEditingUrl = false
      findActive -> {
        findActive = false
        viewModel.clearFindInPage()
      }
      activeTab.canGoBack -> viewModel.goBack()
    }
  }

  val addressBar: @Composable () -> Unit = {
    BrowserAddressBar(
      activeTab = activeTab,
      tabCount = tabs.count { it.isPrivate == activeTab.isPrivate },
      isEditing = isEditingUrl,
      isBottomBar = isBottomBar,
      showBookmarksBar = settings.showBookmarksBar,
      bookmarks = bookmarks,
      history = history,
      findActive = findActive,
      onStartEditing = { isEditingUrl = true },
      onStopEditing = { isEditingUrl = false },
      onSubmitUrl = { input -> viewModel.navigate(input) },
      onReloadOrStop = { if (activeTab.isLoading) viewModel.stop() else viewModel.reload() },
      onOpenSiteInfo = { showSiteInfoSheet = true },
      onOpenTabs = { showTabsSheet = true },
      onOpenMenu = { showMenuSheet = true },
      onOpenCommandPalette = { showCommandPalette = true },
      onOpenBookmarksFolder = { showBookmarksSheet = true },
      onFindChange = { q, next, back -> viewModel.findInPage(q, next, back) },
      onCloseFind = {
        findActive = false
        viewModel.clearFindInPage()
      }
    )
  }

  Surface(modifier = Modifier.fillMaxSize()) {
    Column(
      modifier = Modifier
        .fillMaxSize()
        .then(
          if (activeTab.isFullScreen) Modifier
          else Modifier.windowInsetsPadding(
            WindowInsets.statusBars.union(WindowInsets.navigationBars).union(WindowInsets.ime)
          )
        )
    ) {
      if (!activeTab.isFullScreen && !isBottomBar) addressBar()

      Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
        if (activeTab.isNewTab || activeSession == null) {
          NewTabView(
            isPrivate = activeTab.isPrivate,
            settings = settings,
            bookmarks = bookmarks,
            onSearchClick = { isEditingUrl = true },
            onNavigate = { url -> viewModel.navigate(url) },
            onAddBookmark = { name, url, parent -> viewModel.addBookmark(name, url, parent) },
            onEditBookmark = { id, name, url, parent -> viewModel.updateBookmark(id, name, url, parent) },
            onDeleteBookmark = { id -> viewModel.deleteBookmark(id) },
            onUpdateNewTabPrefs = { c, g, s, w -> viewModel.updateNewTabPrefs(c, g, s, w) }
          )
        } else {
          GeckoSurface(session = activeSession, modifier = Modifier.fillMaxSize())
        }
      }

      if (!activeTab.isFullScreen && isBottomBar) addressBar()
    }
  }

  if (showTabsSheet) {
    TabSwitcherSheet(
      tabs = tabs,
      groups = tabGroups,
      activeTabId = activeTab.id,
      initialShowPrivate = activeTab.isPrivate,
      canReopenClosed = canReopenClosed,
      onDismiss = { showTabsSheet = false },
      onSelectTab = { viewModel.selectTab(it) },
      onCloseTab = { viewModel.closeTab(it) },
      onNewTab = { viewModel.createTab(isPrivate = it, activate = true) },
      onCloseAll = { viewModel.closeAllTabs(it) },
      onTogglePin = { viewModel.togglePinTab(it) },
      onDuplicate = { viewModel.duplicateTab(it) },
      onDiscardTab = { viewModel.discardTab(it) },
      onDiscardInactive = { viewModel.discardInactiveTabs() },
      onReopenClosed = { viewModel.reopenClosedTab() },
      onCreateGroup = { tabId, title, color -> viewModel.createTabGroup(tabId, title, color) },
      onAssignGroup = { tabId, groupId -> viewModel.assignTabGroup(tabId, groupId) }
    )
  }

  if (showMenuSheet) {
    BrowserMenuSheet(
      activeTab = activeTab,
      isBookmarked = viewModel.isCurrentBookmarked(),
      showBookmarksBar = settings.showBookmarksBar,
      canReopenClosed = canReopenClosed,
      fontScale = settings.fontScale,
      onDismiss = { showMenuSheet = false },
      onBack = { viewModel.goBack() },
      onForward = { viewModel.goForward() },
      onReloadOrStop = { if (activeTab.isLoading) viewModel.stop() else viewModel.reload() },
      onHome = { viewModel.goHome() },
      onToggleBookmark = { viewModel.toggleCurrentBookmark() },
      onShare = {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
          putExtra(Intent.EXTRA_TEXT, activeTab.url)
          type = "text/plain"
        }
        context.startActivity(Intent.createChooser(sendIntent, "Поделиться ссылкой"))
      },
      onFontScaleChange = { viewModel.updateFontScale(it) },
      onNewTab = { viewModel.createTab(isPrivate = false, activate = true) },
      onNewPrivateTab = { viewModel.createTab(isPrivate = true, activate = true) },
      onReopenClosed = { viewModel.reopenClosedTab() },
      onOpenCommandPalette = { showCommandPalette = true },
      onToggleDesktopMode = { viewModel.toggleDesktopMode() },
      onToggleBookmarksBar = { viewModel.updateShowBookmarksBar(!settings.showBookmarksBar) },
      onOpenFind = { findActive = true },
      onOpenBookmarks = { showBookmarksSheet = true },
      onOpenHistory = { showHistorySheet = true },
      onOpenDownloads = { showDownloadsSheet = true },
      onOpenSettings = { showSettingsSheet = true }
    )
  }

  if (showSiteInfoSheet) {
    val host = formatDisplayHost(activeTab.url)
    SiteInfoSheet(
      activeTab = activeTab,
      globalShieldEnabled = settings.blockTrackers,
      siteShieldEnabled = viewModel.isShieldEnabledForHost(host),
      onDismiss = { showSiteInfoSheet = false },
      onToggleSiteShield = { viewModel.toggleShieldForHost(it) },
      onToggleDesktopMode = { viewModel.toggleDesktopMode() },
      onClearData = { viewModel.clearAllBrowsingData() }
    )
  }

  if (showBookmarksSheet) {
    BookmarksSheet(
      bookmarks = bookmarks,
      onDismiss = { showBookmarksSheet = false },
      onOpen = { viewModel.navigate(it) },
      onAddBookmark = { name, url, parent -> viewModel.addBookmark(name, url, parent) },
      onAddFolder = { name, parent -> viewModel.addBookmarkFolder(name, parent) },
      onEdit = { id, name, url, parent -> viewModel.updateBookmark(id, name, url, parent) },
      onDelete = { viewModel.deleteBookmark(it) }
    )
  }

  if (showHistorySheet) {
    HistorySheet(
      history = history,
      onDismiss = { showHistorySheet = false },
      onOpen = { viewModel.navigate(it) },
      onDelete = { viewModel.deleteHistoryItem(it) },
      onClearAll = { viewModel.clearHistory() }
    )
  }

  if (showDownloadsSheet) {
    DownloadsSheet(
      downloads = downloads,
      onDismiss = { showDownloadsSheet = false },
      onRemove = { viewModel.removeDownload(it) },
      onClearAll = { viewModel.clearDownloads() }
    )
  }

  if (showCommandPalette) {
    CommandPaletteSheet(
      tabs = tabs,
      bookmarks = bookmarks,
      history = history,
      canReopenClosed = canReopenClosed,
      onDismiss = { showCommandPalette = false },
      onSelectTab = { viewModel.selectTab(it) },
      onNavigate = { viewModel.navigate(it) },
      onNewTab = { viewModel.createTab(isPrivate = false, activate = true) },
      onNewPrivateTab = { viewModel.createTab(isPrivate = true, activate = true) },
      onReopenClosed = { viewModel.reopenClosedTab() },
      onSleepInactive = { viewModel.discardInactiveTabs() },
      onToggleDesktop = { viewModel.toggleDesktopMode() },
      onToggleBookmarksBar = { viewModel.updateShowBookmarksBar(!settings.showBookmarksBar) },
      onOpenFind = { findActive = true },
      onOpenBookmarks = { showBookmarksSheet = true },
      onOpenHistory = { showHistorySheet = true },
      onOpenDownloads = { showDownloadsSheet = true },
      onOpenSettings = { showSettingsSheet = true },
      onSetThemeMode = { viewModel.updateThemeMode(it) },
      onSetPalette = { viewModel.updatePalette(it) }
    )
  }

  if (showSettingsSheet) {
    val (awake, sleeping) = viewModel.getTabMemoryCounts()
    SettingsSheet(
      settings = settings,
      awakeTabCount = awake,
      sleepingTabCount = sleeping,
      onDismiss = { showSettingsSheet = false },
      onThemeMode = { viewModel.updateThemeMode(it) },
      onPalette = { viewModel.updatePalette(it) },
      onCustomHex = { viewModel.updateCustomSeedHex(it) },
      onAddressBarPosition = { viewModel.updateAddressBarPosition(it) },
      onSearchEngine = { viewModel.updateSearchEngine(it) },
      onCustomSearch = { n, u -> viewModel.updateCustomSearch(n, u) },
      onHomeUrl = { viewModel.updateHomeUrl(it) },
      onRestoreSession = { viewModel.updateRestoreSession(it) },
      onShowBookmarksBar = { viewModel.updateShowBookmarksBar(it) },
      onNewTabPrefs = { c, g, s, w -> viewModel.updateNewTabPrefs(c, g, s, w) },
      onBlockTrackers = { viewModel.updateBlockTrackers(it) },
      onDesktopDefault = { viewModel.updateDesktopModeDefault(it) },
      onMemorySaver = { en, max -> viewModel.updateMemorySaver(en, max) },
      onSuspendMedia = { viewModel.updateSuspendMedia(it) },
      onSleepInactiveNow = { viewModel.discardInactiveTabs() },
      onClearData = { viewModel.clearAllBrowsingData() },
      onResetSettings = { viewModel.resetSettings() }
    )
  }

  when (val dlg = dialogState) {
    is BrowserDialogState.Alert -> {
      AlertDialog(
        onDismissRequest = dlg.onDismiss,
        title = { Text(dlg.title) },
        text = { Text(dlg.message) },
        confirmButton = { TextButton(onClick = dlg.onDismiss) { Text("OK") } }
      )
    }
    is BrowserDialogState.Confirm -> {
      AlertDialog(
        onDismissRequest = { dlg.onResult(false) },
        title = { Text(dlg.title) },
        text = { Text(dlg.message) },
        confirmButton = { TextButton(onClick = { dlg.onResult(true) }) { Text(dlg.positiveLabel) } },
        dismissButton = { TextButton(onClick = { dlg.onResult(false) }) { Text(dlg.negativeLabel) } }
      )
    }
    is BrowserDialogState.TextInput -> {
      var input by remember(dlg) { mutableStateOf(dlg.defaultValue) }
      AlertDialog(
        onDismissRequest = { dlg.onResult(null) },
        title = { Text(dlg.title) },
        text = {
          OutlinedTextField(
            value = input,
            onValueChange = { input = it },
            label = if (dlg.message.isNotBlank()) ({ Text(dlg.message) }) else null,
            singleLine = true
          )
        },
        confirmButton = { TextButton(onClick = { dlg.onResult(input) }) { Text("OK") } },
        dismissButton = { TextButton(onClick = { dlg.onResult(null) }) { Text("Отмена") } }
      )
    }
    null -> Unit
  }
}

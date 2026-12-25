package com.nori.browser.ui.sheets

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Bookmarks
import androidx.compose.material.icons.rounded.Contrast
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.FindInPage
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.RestorePage
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Tab
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nori.browser.data.BookmarkItem
import com.nori.browser.data.HistoryItem
import com.nori.browser.data.NoriPalette
import com.nori.browser.data.TabUiState
import com.nori.browser.data.ThemeMode

private data class MobileCommand(
  val id: String,
  val title: String,
  val subtitle: String,
  val icon: ImageVector,
  val run: () -> Unit
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommandPaletteSheet(
  tabs: List<TabUiState>,
  bookmarks: List<BookmarkItem>,
  history: List<HistoryItem>,
  canReopenClosed: Boolean,
  onDismiss: () -> Unit,
  onSelectTab: (String) -> Unit,
  onNavigate: (String) -> Unit,
  onNewTab: () -> Unit,
  onNewPrivateTab: () -> Unit,
  onReopenClosed: () -> Unit,
  onSleepInactive: () -> Unit,
  onToggleDesktop: () -> Unit,
  onToggleBookmarksBar: () -> Unit,
  onOpenFind: () -> Unit,
  onOpenBookmarks: () -> Unit,
  onOpenHistory: () -> Unit,
  onOpenDownloads: () -> Unit,
  onOpenSettings: () -> Unit,
  onSetThemeMode: (ThemeMode) -> Unit,
  onSetPalette: (NoriPalette) -> Unit
) {
  var query by remember { mutableStateOf("") }
  val focusRequester = remember { FocusRequester() }
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

  LaunchedEffect(Unit) {
    focusRequester.requestFocus()
  }

  val allCommands = remember(tabs, bookmarks, history, canReopenClosed) {
    buildList {
      tabs.forEach { tab ->
        add(
          MobileCommand(
            id = "tab:${tab.id}",
            title = tab.title.ifBlank { tab.url },
            subtitle = "Вкладка · ${tab.url}",
            icon = Icons.Rounded.Tab,
            run = { onSelectTab(tab.id) }
          )
        )
      }
      add(MobileCommand("act:new", "Новая вкладка", "Действие", Icons.Rounded.Add, onNewTab))
      add(MobileCommand("act:inc", "Окно / вкладка инкогнито", "Приватность", Icons.Rounded.VisibilityOff, onNewPrivateTab))
      if (canReopenClosed) {
        add(MobileCommand("act:reopen", "Восстановить закрытую вкладку", "Действие", Icons.Rounded.RestorePage, onReopenClosed))
      }
      add(MobileCommand("act:sleep", "Усыпить неактивные вкладки", "Память", Icons.Rounded.Bedtime, onSleepInactive))
      add(MobileCommand("act:desktop", "Переключить версию для ПК", "Вид", Icons.Rounded.DesktopWindows, onToggleDesktop))
      add(MobileCommand("act:bmbar", "Показать / скрыть панель закладок", "Вид", Icons.Rounded.Bookmarks, onToggleBookmarksBar))
      add(MobileCommand("act:find", "Найти на странице", "Инструмент", Icons.Rounded.FindInPage, onOpenFind))
      add(MobileCommand("act:bm", "Закладки", "Раздел", Icons.Rounded.Bookmarks, onOpenBookmarks))
      add(MobileCommand("act:hist", "История", "Раздел", Icons.Rounded.History, onOpenHistory))
      add(MobileCommand("act:dl", "Загрузки", "Раздел", Icons.Rounded.Download, onOpenDownloads))
      add(MobileCommand("act:set", "Настройки", "Раздел", Icons.Rounded.Settings, onOpenSettings))

      ThemeMode.entries.forEach { mode ->
        add(
          MobileCommand(
            id = "mode:${mode.name}",
            title = "Тема: ${mode.label}",
            subtitle = "Оформление",
            icon = Icons.Rounded.Contrast,
            run = { onSetThemeMode(mode) }
          )
        )
      }
      NoriPalette.entries.forEach { pal ->
        add(
          MobileCommand(
            id = "pal:${pal.name}",
            title = "Палитра: ${pal.label}",
            subtitle = "Material You",
            icon = Icons.Rounded.Palette,
            run = { onSetPalette(pal) }
          )
        )
      }

      bookmarks.filterNot { it.isFolder }.forEach { bm ->
        add(
          MobileCommand(
            id = "bm:${bm.id}",
            title = bm.title,
            subtitle = "Закладка · ${bm.url}",
            icon = Icons.Rounded.Bookmark,
            run = { onNavigate(bm.url) }
          )
        )
      }
      history.take(30).forEach { h ->
        add(
          MobileCommand(
            id = "hist:${h.id}",
            title = h.title,
            subtitle = "История · ${h.url}",
            icon = Icons.Rounded.History,
            run = { onNavigate(h.url) }
          )
        )
      }
    }
  }

  val filtered = remember(allCommands, query) {
    val q = query.trim().lowercase()
    if (q.isEmpty()) allCommands.take(18)
    else allCommands.filter {
      it.title.lowercase().contains(q) || it.subtitle.lowercase().contains(q)
    }.take(20)
  }

  ModalBottomSheet(
    onDismissRequest = onDismiss,
    sheetState = sheetState,
    containerColor = MaterialTheme.colorScheme.surfaceContainerLow
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 16.dp)
        .padding(bottom = 24.dp)
    ) {
      OutlinedTextField(
        value = query,
        onValueChange = { query = it },
        placeholder = { Text("Палитра команд, вкладки, темы...") },
        leadingIcon = { Icon(Icons.Rounded.Search, null) },
        singleLine = true,
        modifier = Modifier
          .fillMaxWidth()
          .focusRequester(focusRequester)
      )

      Spacer(modifier = Modifier.height(10.dp))

      LazyColumn(
        modifier = Modifier
          .fillMaxWidth()
          .height(340.dp)
      ) {
        items(filtered, key = { it.id }) { cmd ->
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .clickable {
                onDismiss()
                cmd.run()
              }
              .padding(horizontal = 4.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Icon(
              imageVector = cmd.icon,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.primary,
              modifier = Modifier.size(20.dp)
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
              Text(
                text = cmd.title,
                style = MaterialTheme.typography.bodyMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
              Text(
                text = cmd.subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
            }
          }
        }
      }
    }
  }
}

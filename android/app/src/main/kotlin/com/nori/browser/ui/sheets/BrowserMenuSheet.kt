package com.nori.browser.ui.sheets

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Bookmarks
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.FindInPage
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.RestorePage
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import com.nori.browser.data.TabUiState
import kotlin.math.roundToInt

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BrowserMenuSheet(
  activeTab: TabUiState,
  isBookmarked: Boolean,
  showBookmarksBar: Boolean,
  canReopenClosed: Boolean,
  fontScale: Float,
  onDismiss: () -> Unit,
  onBack: () -> Unit,
  onForward: () -> Unit,
  onReloadOrStop: () -> Unit,
  onHome: () -> Unit,
  onToggleBookmark: () -> Unit,
  onShare: () -> Unit,
  onFontScaleChange: (Float) -> Unit,
  onNewTab: () -> Unit,
  onNewPrivateTab: () -> Unit,
  onReopenClosed: () -> Unit,
  onOpenCommandPalette: () -> Unit,
  onToggleDesktopMode: () -> Unit,
  onToggleBookmarksBar: () -> Unit,
  onOpenFind: () -> Unit,
  onOpenBookmarks: () -> Unit,
  onOpenHistory: () -> Unit,
  onOpenDownloads: () -> Unit,
  onOpenSettings: () -> Unit
) {
  ModalBottomSheet(
    onDismissRequest = onDismiss,
    containerColor = MaterialTheme.colorScheme.surfaceContainerLow
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .verticalScroll(rememberScrollState())
        .padding(bottom = 24.dp)
    ) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 8.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceEvenly
      ) {
        IconButton(enabled = activeTab.canGoBack, onClick = { onBack(); onDismiss() }) {
          Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Назад")
        }
        IconButton(enabled = activeTab.canGoForward, onClick = { onForward(); onDismiss() }) {
          Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = "Вперёд")
        }
        IconButton(enabled = !activeTab.isNewTab, onClick = { onReloadOrStop(); onDismiss() }) {
          Icon(
            if (activeTab.isLoading) Icons.Rounded.Close else Icons.Rounded.Refresh,
            contentDescription = if (activeTab.isLoading) "Стоп" else "Обновить"
          )
        }
        IconButton(onClick = { onHome(); onDismiss() }) {
          Icon(Icons.Rounded.Home, contentDescription = "Домой")
        }
        IconButton(enabled = !activeTab.isNewTab, onClick = { onToggleBookmark(); onDismiss() }) {
          Icon(
            if (isBookmarked) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
            contentDescription = "Закладка",
            tint = if (isBookmarked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
          )
        }
        IconButton(enabled = !activeTab.isNewTab, onClick = { onShare(); onDismiss() }) {
          Icon(Icons.Rounded.Share, contentDescription = "Поделиться")
        }
      }

      HorizontalDivider(
        modifier = Modifier.padding(vertical = 6.dp),
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
      )

      // Inline Zoom / Text Scale control
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 20.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        Text("Масштаб", style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        IconButton(onClick = { onFontScaleChange(fontScale - 0.1f) }) {
          Icon(Icons.Rounded.Remove, contentDescription = "Уменьшить")
        }
        TextButton(onClick = { onFontScaleChange(1.0f) }) {
          Text("${(fontScale * 100).roundToInt()}%")
        }
        IconButton(onClick = { onFontScaleChange(fontScale + 0.1f) }) {
          Icon(Icons.Rounded.Add, contentDescription = "Увеличить")
        }
      }

      HorizontalDivider(
        modifier = Modifier.padding(vertical = 6.dp),
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
      )

      MenuRow(Icons.Rounded.Add, "Новая вкладка") { onNewTab(); onDismiss() }
      MenuRow(Icons.Rounded.VisibilityOff, "Новая вкладка инкогнито") { onNewPrivateTab(); onDismiss() }
      if (canReopenClosed) {
        MenuRow(Icons.Rounded.RestorePage, "Восстановить закрытую вкладку") {
          onReopenClosed()
          onDismiss()
        }
      }
      MenuRow(Icons.Rounded.Search, "Палитра команд") { onOpenCommandPalette(); onDismiss() }

      HorizontalDivider(
        modifier = Modifier.padding(vertical = 6.dp),
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
      )

      MenuRow(Icons.Rounded.Bookmarks, "Закладки") { onOpenBookmarks(); onDismiss() }
      MenuRow(Icons.Rounded.History, "История") { onOpenHistory(); onDismiss() }
      MenuRow(Icons.Rounded.Download, "Загрузки") { onOpenDownloads(); onDismiss() }
      MenuRow(Icons.Rounded.FindInPage, "Найти на странице", enabled = !activeTab.isNewTab) {
        onOpenFind()
        onDismiss()
      }

      MenuSwitchRow(
        icon = Icons.Rounded.DesktopWindows,
        label = "Версия для ПК",
        checked = activeTab.isDesktopMode,
        enabled = !activeTab.isNewTab,
        onToggle = {
          onToggleDesktopMode()
          onDismiss()
        }
      )
      MenuSwitchRow(
        icon = Icons.Rounded.Bookmarks,
        label = "Панель закладок",
        checked = showBookmarksBar,
        enabled = true,
        onToggle = {
          onToggleBookmarksBar()
        }
      )

      HorizontalDivider(
        modifier = Modifier.padding(vertical = 6.dp),
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
      )

      MenuRow(Icons.Rounded.Settings, "Настройки") { onOpenSettings(); onDismiss() }
      Spacer(modifier = Modifier.height(4.dp))
    }
  }
}

@Composable
private fun MenuRow(
  icon: ImageVector,
  label: String,
  enabled: Boolean = true,
  onClick: () -> Unit
) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .clickable(enabled = enabled, onClick = onClick)
      .padding(horizontal = 20.dp, vertical = 12.dp),
    verticalAlignment = Alignment.CenterVertically
  ) {
    Icon(
      imageVector = icon,
      contentDescription = null,
      tint = if (enabled) MaterialTheme.colorScheme.onSurfaceVariant
      else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f),
      modifier = Modifier.size(22.dp)
    )
    Spacer(modifier = Modifier.width(16.dp))
    Text(
      text = label,
      style = MaterialTheme.typography.bodyLarge,
      color = if (enabled) MaterialTheme.colorScheme.onSurface
      else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.4f)
    )
  }
}

@Composable
private fun MenuSwitchRow(
  icon: ImageVector,
  label: String,
  checked: Boolean,
  enabled: Boolean,
  onToggle: () -> Unit
) {
  Row(
    modifier = Modifier
      .fillMaxWidth()
      .clickable(enabled = enabled, onClick = onToggle)
      .padding(horizontal = 20.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically
  ) {
    Icon(
      imageVector = icon,
      contentDescription = null,
      tint = if (enabled) MaterialTheme.colorScheme.onSurfaceVariant
      else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f),
      modifier = Modifier.size(22.dp)
    )
    Spacer(modifier = Modifier.width(16.dp))
    Text(
      text = label,
      style = MaterialTheme.typography.bodyLarge,
      color = if (enabled) MaterialTheme.colorScheme.onSurface
      else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.4f),
      modifier = Modifier.weight(1f)
    )
    Switch(checked = checked, enabled = enabled, onCheckedChange = { onToggle() })
  }
}

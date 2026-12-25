package com.nori.browser.ui.components

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nori.browser.R
import com.nori.browser.data.BOOKMARK_ROOT
import com.nori.browser.data.BookmarkItem
import com.nori.browser.data.NoriSettings
import com.nori.browser.data.WallpaperPreset
import com.nori.browser.data.formatDisplayHost
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

private fun greetingForHour(): String {
  val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
  return when (hour) {
    in 5..11 -> "Доброе утро"
    in 12..17 -> "Добрый день"
    in 18..22 -> "Добрый вечер"
    else -> "Доброй ночи"
  }
}

@OptIn(ExperimentalFoundationApi::class, ExperimentalMaterial3Api::class)
@Composable
fun NewTabView(
  isPrivate: Boolean,
  settings: NoriSettings,
  bookmarks: List<BookmarkItem>,
  onSearchClick: () -> Unit,
  onNavigate: (String) -> Unit,
  onAddBookmark: (String, String, String) -> Unit,
  onEditBookmark: (String, String, String?, String?) -> Unit,
  onDeleteBookmark: (String) -> Unit,
  onUpdateNewTabPrefs: (Boolean, Boolean, Boolean, WallpaperPreset) -> Unit,
  modifier: Modifier = Modifier
) {
  var showAddDialog by remember { mutableStateOf(false) }
  var editingItem by remember { mutableStateOf<BookmarkItem?>(null) }
  var showCustomize by remember { mutableStateOf(false) }
  var now by remember { mutableStateOf(Date()) }

  LaunchedEffect(settings.showClock) {
    while (settings.showClock) {
      now = Date()
      delay(15_000)
    }
  }

  val hasWallpaper = !isPrivate && settings.wallpaperPreset != WallpaperPreset.GRADIENT
  val onBgColor = if (hasWallpaper) {
    if (settings.wallpaperPreset.isDark) Color(0xFFF3F6F4) else Color(0xFF18201B)
  } else {
    MaterialTheme.colorScheme.onBackground
  }
  val onBgSubtle = onBgColor.copy(alpha = 0.72f)

  val timeText = remember(now) { SimpleDateFormat("HH:mm", Locale.getDefault()).format(now) }
  val dateText = remember(now) {
    SimpleDateFormat("EEEE, d MMMM", Locale.forLanguageTag("ru")).format(now)
  }
  val shortcutBookmarks = remember(bookmarks) {
    bookmarks.filter { !it.isFolder }.take(11)
  }

  val bgModifier = if (hasWallpaper && settings.wallpaperPreset.colors.size >= 2) {
    Modifier.background(Brush.linearGradient(settings.wallpaperPreset.colors))
  } else {
    Modifier.background(MaterialTheme.colorScheme.background)
  }

  Box(
    modifier = modifier
      .fillMaxSize()
      .then(bgModifier)
  ) {
    Column(
      modifier = Modifier
        .fillMaxSize()
        .padding(horizontal = 20.dp),
      horizontalAlignment = Alignment.CenterHorizontally
    ) {
      Spacer(modifier = Modifier.height(if (settings.showClock) 38.dp else 64.dp))

      if (settings.showClock && !isPrivate) {
        Text(
          text = timeText,
          fontSize = 54.sp,
          fontWeight = FontWeight.Light,
          color = onBgColor
        )
        Text(
          text = dateText,
          style = MaterialTheme.typography.bodyMedium,
          color = onBgSubtle
        )
        Spacer(modifier = Modifier.height(16.dp))
      } else {
        Box(
          modifier = Modifier
            .size(68.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(
              if (isPrivate) MaterialTheme.colorScheme.surfaceContainerHighest
              else MaterialTheme.colorScheme.primaryContainer
            ),
          contentAlignment = Alignment.Center
        ) {
          if (isPrivate) {
            Icon(
              imageVector = Icons.Rounded.VisibilityOff,
              contentDescription = "Инкогнито",
              tint = MaterialTheme.colorScheme.onSurface,
              modifier = Modifier.size(32.dp)
            )
          } else {
            Image(
              painter = painterResource(id = R.drawable.ic_launcher_foreground),
              contentDescription = "Nori",
              modifier = Modifier.size(68.dp)
            )
          }
        }
        Spacer(modifier = Modifier.height(14.dp))
      }

      if (settings.showGreeting || isPrivate) {
        Text(
          text = if (isPrivate) "Режим инкогнито" else greetingForHour(),
          style = MaterialTheme.typography.headlineSmall,
          fontWeight = FontWeight.SemiBold,
          color = onBgColor
        )
      }

      if (isPrivate) {
        Spacer(modifier = Modifier.height(6.dp))
        Text(
          text = "История и cookies не сохраняются после закрытия вкладки",
          style = MaterialTheme.typography.bodySmall,
          color = onBgSubtle,
          textAlign = TextAlign.Center
        )
      }

      Spacer(modifier = Modifier.height(24.dp))

      Surface(
        shape = RoundedCornerShape(30.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = if (hasWallpaper) 0.92f else 1f),
        tonalElevation = 2.dp,
        modifier = Modifier
          .fillMaxWidth()
          .height(54.dp)
          .clip(RoundedCornerShape(30.dp))
          .clickable(onClick = onSearchClick)
      ) {
        Row(
          modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          Icon(
            imageVector = Icons.Rounded.Search,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant
          )
          Spacer(modifier = Modifier.width(12.dp))
          Text(
            text = "Поиск в ${if (settings.searchEngine.name == "CUSTOM") settings.customSearchName else settings.searchEngine.label} или адрес",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
        }
      }

      if (settings.showShortcuts) {
        Spacer(modifier = Modifier.height(26.dp))
        LazyVerticalGrid(
          columns = GridCells.Fixed(4),
          contentPadding = PaddingValues(vertical = 8.dp),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
          verticalArrangement = Arrangement.spacedBy(16.dp),
          modifier = Modifier.fillMaxWidth()
        ) {
          items(shortcutBookmarks, key = { it.id }) { item ->
            var menuOpen by remember { mutableStateOf(false) }
            val badgeLetter = (item.title.ifBlank { formatDisplayHost(item.url) })
              .trim()
              .firstOrNull()
              ?.uppercaseChar()
              ?.toString() ?: "N"

            Box(contentAlignment = Alignment.Center) {
              Column(
                modifier = Modifier
                  .clip(RoundedCornerShape(16.dp))
                  .combinedClickable(
                    onClick = { onNavigate(item.url) },
                    onLongClick = { menuOpen = true }
                  )
                  .padding(vertical = 6.dp, horizontal = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally
              ) {
                Box(
                  modifier = Modifier
                    .size(52.dp)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.secondaryContainer.copy(alpha = if (hasWallpaper) 0.9f else 1f)),
                  contentAlignment = Alignment.Center
                ) {
                  Text(
                    text = badgeLetter,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSecondaryContainer
                  )
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                  text = item.title,
                  style = MaterialTheme.typography.labelMedium,
                  color = onBgColor,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                  textAlign = TextAlign.Center
                )
              }

              DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                DropdownMenuItem(
                  text = { Text("Изменить") },
                  leadingIcon = { Icon(Icons.Rounded.Edit, null) },
                  onClick = {
                    menuOpen = false
                    editingItem = item
                  }
                )
                DropdownMenuItem(
                  text = { Text("Удалить") },
                  leadingIcon = { Icon(Icons.Rounded.Delete, null) },
                  onClick = {
                    menuOpen = false
                    onDeleteBookmark(item.id)
                  }
                )
              }
            }
          }

          item(key = "add_bookmark_tile") {
            Column(
              modifier = Modifier
                .clip(RoundedCornerShape(16.dp))
                .clickable { showAddDialog = true }
                .padding(vertical = 6.dp, horizontal = 4.dp),
              horizontalAlignment = Alignment.CenterHorizontally
            ) {
              Box(
                modifier = Modifier
                  .size(52.dp)
                  .clip(CircleShape)
                  .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = if (hasWallpaper) 0.85f else 1f)),
                contentAlignment = Alignment.Center
              ) {
                Icon(
                  imageVector = Icons.Rounded.Add,
                  contentDescription = "Добавить",
                  tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
              }
              Spacer(modifier = Modifier.height(6.dp))
              Text(
                text = "Добавить",
                style = MaterialTheme.typography.labelMedium,
                color = onBgSubtle,
                maxLines = 1
              )
            }
          }
        }
      }
    }

    if (!isPrivate) {
      AssistChip(
        onClick = { showCustomize = true },
        label = { Text("Настроить") },
        leadingIcon = {
          Icon(Icons.Rounded.Tune, contentDescription = null, modifier = Modifier.size(16.dp))
        },
        modifier = Modifier
          .align(Alignment.BottomEnd)
          .padding(16.dp)
      )
    }
  }

  if (showCustomize) {
    ModalBottomSheet(
      onDismissRequest = { showCustomize = false },
      containerColor = MaterialTheme.colorScheme.surfaceContainerLow
    ) {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 20.dp)
          .padding(bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
      ) {
        Text("Настройка новой вкладки", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
        Text("Фон / обои", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
          horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          WallpaperPreset.entries.forEach { preset ->
            FilterChip(
              selected = settings.wallpaperPreset == preset,
              onClick = {
                onUpdateNewTabPrefs(
                  settings.showClock,
                  settings.showGreeting,
                  settings.showShortcuts,
                  preset
                )
              },
              label = { Text(preset.label) }
            )
          }
        }
        ToggleRow("Часы и дата", settings.showClock) {
          onUpdateNewTabPrefs(it, settings.showGreeting, settings.showShortcuts, settings.wallpaperPreset)
        }
        ToggleRow("Приветствие", settings.showGreeting) {
          onUpdateNewTabPrefs(settings.showClock, it, settings.showShortcuts, settings.wallpaperPreset)
        }
        ToggleRow("Плитки быстрого доступа", settings.showShortcuts) {
          onUpdateNewTabPrefs(settings.showClock, settings.showGreeting, it, settings.wallpaperPreset)
        }
      }
    }
  }

  if (showAddDialog) {
    BookmarkEditorDialog(
      title = "Новая закладка",
      initialName = "",
      initialUrl = "",
      onDismiss = { showAddDialog = false },
      onSave = { name, url ->
        onAddBookmark(name, url, BOOKMARK_ROOT)
        showAddDialog = false
      }
    )
  }

  editingItem?.let { target ->
    BookmarkEditorDialog(
      title = "Изменить закладку",
      initialName = target.title,
      initialUrl = target.url,
      onDismiss = { editingItem = null },
      onSave = { name, url ->
        onEditBookmark(target.id, name, url, target.parentId)
        editingItem = null
      }
    )
  }
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
  Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
    Text(label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
    Switch(checked = checked, onCheckedChange = onChange)
  }
}

@Composable
fun BookmarkEditorDialog(
  title: String,
  initialName: String,
  initialUrl: String,
  isFolder: Boolean = false,
  onDismiss: () -> Unit,
  onSave: (String, String) -> Unit
) {
  var name by remember { mutableStateOf(initialName) }
  var url by remember { mutableStateOf(initialUrl) }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text(title) },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(
          value = name,
          onValueChange = { name = it },
          label = { Text("Название") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth()
        )
        if (!isFolder) {
          OutlinedTextField(
            value = url,
            onValueChange = { url = it },
            label = { Text("Адрес (URL)") },
            placeholder = { Text("https://example.com") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
          )
        }
      }
    },
    confirmButton = {
      TextButton(
        enabled = if (isFolder) name.isNotBlank() else url.isNotBlank(),
        onClick = { onSave(name, url) }
      ) {
        Text("Сохранить")
      }
    },
    dismissButton = {
      TextButton(onClick = onDismiss) {
        Text("Отмена")
      }
    }
  )
}

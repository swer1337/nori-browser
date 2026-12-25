package com.nori.browser.ui.components

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nori.browser.data.BOOKMARK_ROOT
import com.nori.browser.data.BookmarkItem
import com.nori.browser.data.HistoryItem
import com.nori.browser.data.TabUiState
import com.nori.browser.data.formatDisplayHost

private data class SuggestionItem(
  val title: String,
  val subtitle: String,
  val target: String,
  val isBookmark: Boolean = false
)

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun BrowserAddressBar(
  activeTab: TabUiState,
  tabCount: Int,
  isEditing: Boolean,
  isBottomBar: Boolean,
  showBookmarksBar: Boolean,
  bookmarks: List<BookmarkItem>,
  history: List<HistoryItem>,
  findActive: Boolean,
  onStartEditing: () -> Unit,
  onStopEditing: () -> Unit,
  onSubmitUrl: (String) -> Unit,
  onReloadOrStop: () -> Unit,
  onOpenSiteInfo: () -> Unit,
  onOpenTabs: () -> Unit,
  onOpenMenu: () -> Unit,
  onOpenCommandPalette: () -> Unit,
  onOpenBookmarksFolder: () -> Unit,
  onFindChange: (String, Boolean, Boolean) -> Unit,
  onCloseFind: () -> Unit,
  modifier: Modifier = Modifier
) {
  var textState by remember(isEditing, activeTab.url) {
    val initial = if (isEditing && !activeTab.isNewTab) activeTab.url else ""
    mutableStateOf(TextFieldValue(initial, selection = TextRange(0, initial.length)))
  }
  val focusRequester = remember { FocusRequester() }

  LaunchedEffect(isEditing) {
    if (isEditing) focusRequester.requestFocus()
  }

  val suggestions = remember(textState.text, bookmarks, history, isEditing) {
    if (!isEditing) return@remember emptyList()
    val q = textState.text.trim().lowercase()
    val onlyLinks = bookmarks.filterNot { it.isFolder }
    if (q.isEmpty()) {
      onlyLinks.take(4).map { SuggestionItem(it.title, it.url, it.url, isBookmark = true) }
    } else {
      val bmHits = onlyLinks
        .filter { it.title.lowercase().contains(q) || it.url.lowercase().contains(q) }
        .take(3)
        .map { SuggestionItem(it.title, it.url, it.url, isBookmark = true) }
      val histHits = history
        .filter { it.title.lowercase().contains(q) || it.url.lowercase().contains(q) }
        .filterNot { h -> bmHits.any { it.target == h.url } }
        .take(4)
        .map { SuggestionItem(it.title, it.url, it.url) }
      bmHits + histHits
    }
  }

  val barBookmarks = remember(bookmarks) {
    bookmarks.filter { it.parentId == BOOKMARK_ROOT }
  }

  Surface(
    color = MaterialTheme.colorScheme.surfaceContainer,
    tonalElevation = 2.dp,
    modifier = modifier.fillMaxWidth()
  ) {
    Column(modifier = Modifier.fillMaxWidth()) {
      if (isBottomBar && activeTab.isLoading) {
        LinearProgressIndicator(
          progress = { (activeTab.progress / 100f).coerceIn(0.05f, 1f) },
          modifier = Modifier.fillMaxWidth().height(2.dp),
          color = MaterialTheme.colorScheme.primary,
          trackColor = MaterialTheme.colorScheme.surfaceContainerHighest
        )
      }

      if (isEditing && isBottomBar && suggestions.isNotEmpty()) {
        SuggestionsList(
          suggestions = suggestions,
          onSelect = { target ->
            onStopEditing()
            onSubmitUrl(target)
          }
        )
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
      }

      if (showBookmarksBar && !isEditing && isBottomBar && barBookmarks.isNotEmpty()) {
        BookmarksBarStrip(
          items = barBookmarks,
          onOpenUrl = onSubmitUrl,
          onOpenFolder = onOpenBookmarksFolder
        )
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f))
      }

      if (findActive) {
        FindInPageRow(
          onQueryChange = { q -> onFindChange(q, false, false) },
          onNext = { q -> onFindChange(q, true, false) },
          onPrevious = { q -> onFindChange(q, true, true) },
          onClose = onCloseFind
        )
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
      }

      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        Surface(
          shape = RoundedCornerShape(26.dp),
          color = if (isEditing) {
            MaterialTheme.colorScheme.surfaceContainerLowest
          } else {
            MaterialTheme.colorScheme.surfaceContainerHighest
          },
          modifier = Modifier
            .weight(1f)
            .height(44.dp)
            .then(
              if (isEditing) {
                Modifier.border(
                  width = 1.5.dp,
                  color = MaterialTheme.colorScheme.primary,
                  shape = RoundedCornerShape(26.dp)
                )
              } else Modifier
            )
            .clip(RoundedCornerShape(26.dp))
            .clickable(enabled = !isEditing, onClick = onStartEditing)
        ) {
          Row(
            modifier = Modifier
              .fillMaxWidth()
              .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically
          ) {
            Box(
              modifier = Modifier
                .size(28.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable(
                  enabled = !isEditing && !activeTab.isNewTab,
                  onClick = onOpenSiteInfo
                ),
              contentAlignment = Alignment.Center
            ) {
              Icon(
                imageVector = when {
                  isEditing -> Icons.Rounded.Search
                  activeTab.isPrivate -> Icons.Rounded.VisibilityOff
                  activeTab.isNewTab -> Icons.Rounded.Search
                  activeTab.isSecure -> Icons.Rounded.Lock
                  else -> Icons.Rounded.Public
                },
                contentDescription = "О сайте",
                tint = if (activeTab.isSecure && !isEditing && !activeTab.isNewTab) {
                  MaterialTheme.colorScheme.primary
                } else {
                  MaterialTheme.colorScheme.onSurfaceVariant
                },
                modifier = Modifier.size(18.dp)
              )
            }
            Spacer(modifier = Modifier.width(6.dp))

            if (isEditing) {
              BasicTextField(
                value = textState,
                onValueChange = { textState = it },
                singleLine = true,
                textStyle = MaterialTheme.typography.bodyMedium.copy(
                  color = MaterialTheme.colorScheme.onSurface
                ),
                cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                keyboardActions = KeyboardActions(
                  onGo = {
                    val value = textState.text
                    onStopEditing()
                    onSubmitUrl(value)
                  }
                ),
                modifier = Modifier
                  .weight(1f)
                  .focusRequester(focusRequester),
                decorationBox = { inner ->
                  if (textState.text.isEmpty()) {
                    Text(
                      text = "Поиск или адрес сайта",
                      style = MaterialTheme.typography.bodyMedium,
                      color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                  }
                  inner()
                }
              )
              if (textState.text.isNotEmpty()) {
                Icon(
                  imageVector = Icons.Rounded.Close,
                  contentDescription = "Очистить",
                  tint = MaterialTheme.colorScheme.onSurfaceVariant,
                  modifier = Modifier
                    .size(20.dp)
                    .clickable { textState = TextFieldValue("") }
                )
              }
            } else {
              Text(
                text = if (activeTab.isNewTab) {
                  "Поиск или адрес сайта"
                } else {
                  formatDisplayHost(activeTab.url).ifBlank { activeTab.url }
                },
                style = MaterialTheme.typography.bodyMedium,
                color = if (activeTab.isNewTab) {
                  MaterialTheme.colorScheme.onSurfaceVariant
                } else {
                  MaterialTheme.colorScheme.onSurface
                },
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
              )
              if (!activeTab.isNewTab) {
                Icon(
                  imageVector = if (activeTab.isLoading) Icons.Rounded.Close else Icons.Rounded.Refresh,
                  contentDescription = if (activeTab.isLoading) "Остановить" else "Обновить",
                  tint = MaterialTheme.colorScheme.onSurfaceVariant,
                  modifier = Modifier
                    .size(20.dp)
                    .clickable(onClick = onReloadOrStop)
                )
              }
            }
          }
        }

        if (isEditing) {
          IconButton(onClick = onStopEditing) {
            Icon(imageVector = Icons.Rounded.Close, contentDescription = "Отмена")
          }
        } else {
          Spacer(modifier = Modifier.width(4.dp))
          Box(
            modifier = Modifier
              .size(40.dp)
              .clip(RoundedCornerShape(12.dp))
              .clickable(onClick = onOpenTabs),
            contentAlignment = Alignment.Center
          ) {
            Box(
              modifier = Modifier
                .size(24.dp)
                .border(
                  width = 1.8.dp,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                  shape = RoundedCornerShape(7.dp)
                ),
              contentAlignment = Alignment.Center
            ) {
              Text(
                text = if (tabCount > 99) "∞" else tabCount.toString(),
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
              )
            }
          }

          Box(
            modifier = Modifier
              .size(40.dp)
              .clip(RoundedCornerShape(20.dp))
              .combinedClickable(
                onClick = onOpenMenu,
                onLongClick = onOpenCommandPalette
              ),
            contentAlignment = Alignment.Center
          ) {
            Icon(
              imageVector = Icons.Rounded.MoreVert,
              contentDescription = "Меню Nori",
              tint = MaterialTheme.colorScheme.onSurfaceVariant
            )
          }
        }
      }

      if (showBookmarksBar && !isEditing && !isBottomBar && barBookmarks.isNotEmpty()) {
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f))
        BookmarksBarStrip(
          items = barBookmarks,
          onOpenUrl = onSubmitUrl,
          onOpenFolder = onOpenBookmarksFolder
        )
      }

      if (isEditing && !isBottomBar && suggestions.isNotEmpty()) {
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
        SuggestionsList(
          suggestions = suggestions,
          onSelect = { target ->
            onStopEditing()
            onSubmitUrl(target)
          }
        )
      }

      if (!isBottomBar && activeTab.isLoading) {
        LinearProgressIndicator(
          progress = { (activeTab.progress / 100f).coerceIn(0.05f, 1f) },
          modifier = Modifier.fillMaxWidth().height(2.dp),
          color = MaterialTheme.colorScheme.primary,
          trackColor = MaterialTheme.colorScheme.surfaceContainerHighest
        )
      }
    }
  }
}

@Composable
private fun BookmarksBarStrip(
  items: List<BookmarkItem>,
  onOpenUrl: (String) -> Unit,
  onOpenFolder: () -> Unit
) {
  LazyRow(
    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
    horizontalArrangement = Arrangement.spacedBy(6.dp),
    modifier = Modifier.fillMaxWidth()
  ) {
    items(items, key = { it.id }) { item ->
      Surface(
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        modifier = Modifier
          .clip(RoundedCornerShape(14.dp))
          .clickable {
            if (item.isFolder) onOpenFolder() else onOpenUrl(item.url)
          }
      ) {
        Row(
          modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          Icon(
            imageVector = if (item.isFolder) Icons.Rounded.Folder else Icons.Rounded.Public,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(14.dp)
          )
          Spacer(modifier = Modifier.width(5.dp))
          Text(
            text = item.title,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
        }
      }
    }
  }
}

@Composable
private fun SuggestionsList(
  suggestions: List<SuggestionItem>,
  onSelect: (String) -> Unit
) {
  LazyColumn(
    modifier = Modifier
      .fillMaxWidth()
      .padding(vertical = 4.dp)
  ) {
    items(suggestions) { item ->
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .clickable { onSelect(item.target) }
          .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        Icon(
          imageVector = if (item.isBookmark) Icons.Rounded.Bookmark else Icons.Rounded.History,
          contentDescription = null,
          tint = MaterialTheme.colorScheme.primary,
          modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
          Text(
            text = item.title,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
          Text(
            text = item.subtitle,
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

@Composable
private fun FindInPageRow(
  onQueryChange: (String) -> Unit,
  onNext: (String) -> Unit,
  onPrevious: (String) -> Unit,
  onClose: () -> Unit
) {
  var query by remember { mutableStateOf("") }
  val focusRequester = remember { FocusRequester() }

  LaunchedEffect(Unit) {
    focusRequester.requestFocus()
  }

  Row(
    modifier = Modifier
      .fillMaxWidth()
      .padding(horizontal = 12.dp, vertical = 6.dp),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(4.dp)
  ) {
    Icon(
      imageVector = Icons.Rounded.Search,
      contentDescription = null,
      tint = MaterialTheme.colorScheme.onSurfaceVariant,
      modifier = Modifier.size(18.dp)
    )
    BasicTextField(
      value = query,
      onValueChange = {
        query = it
        onQueryChange(it)
      },
      singleLine = true,
      textStyle = MaterialTheme.typography.bodyMedium.copy(
        color = MaterialTheme.colorScheme.onSurface
      ),
      cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
      modifier = Modifier
        .weight(1f)
        .padding(horizontal = 8.dp)
        .focusRequester(focusRequester),
      decorationBox = { inner ->
        if (query.isEmpty()) {
          Text(
            text = "Найти на странице...",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
        inner()
      }
    )
    IconButton(onClick = { onPrevious(query) }, modifier = Modifier.size(34.dp)) {
      Icon(Icons.Rounded.KeyboardArrowUp, contentDescription = "Предыдущее")
    }
    IconButton(onClick = { onNext(query) }, modifier = Modifier.size(34.dp)) {
      Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Следующее")
    }
    IconButton(onClick = onClose, modifier = Modifier.size(34.dp)) {
      Icon(Icons.Rounded.Close, contentDescription = "Закрыть поиск")
    }
  }
}

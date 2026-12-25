package com.nori.browser.ui.sheets

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.CreateNewFolder
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nori.browser.data.BOOKMARK_ROOT
import com.nori.browser.data.BookmarkItem
import com.nori.browser.ui.components.BookmarkEditorDialog

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun BookmarksSheet(
  bookmarks: List<BookmarkItem>,
  onDismiss: () -> Unit,
  onOpen: (String) -> Unit,
  onAddBookmark: (String, String, String) -> Unit,
  onAddFolder: (String, String) -> Unit,
  onEdit: (String, String, String?, String?) -> Unit,
  onDelete: (String) -> Unit
) {
  var search by remember { mutableStateOf("") }
  var currentFolderId by remember { mutableStateOf(BOOKMARK_ROOT) }
  var showAddBookmark by remember { mutableStateOf(false) }
  var showAddFolder by remember { mutableStateOf(false) }
  var editing by remember { mutableStateOf<BookmarkItem?>(null) }
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

  val currentFolder = remember(bookmarks, currentFolderId) {
    bookmarks.firstOrNull { it.id == currentFolderId && it.isFolder }
  }

  val filtered = remember(bookmarks, search, currentFolderId) {
    val q = search.trim().lowercase()
    if (q.isNotEmpty()) {
      bookmarks.filter {
        it.title.lowercase().contains(q) || it.url.lowercase().contains(q)
      }
    } else {
      bookmarks.filter { it.parentId == currentFolderId }
        .sortedWith(compareByDescending<BookmarkItem> { it.isFolder }.thenBy { it.title.lowercase() })
    }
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
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
      ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
          if (currentFolder != null) {
            IconButton(onClick = { currentFolderId = currentFolder.parentId }) {
              Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Назад")
            }
          }
          Text(
            text = currentFolder?.title ?: "Закладки",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
          FilledTonalIconButton(onClick = { showAddFolder = true }) {
            Icon(Icons.Rounded.CreateNewFolder, contentDescription = "Новая папка")
          }
          FilledTonalIconButton(onClick = { showAddBookmark = true }) {
            Icon(Icons.Rounded.Add, contentDescription = "Добавить закладку")
          }
        }
      }

      Spacer(modifier = Modifier.height(10.dp))

      OutlinedTextField(
        value = search,
        onValueChange = { search = it },
        placeholder = { Text("Поиск по закладкам...") },
        leadingIcon = { Icon(Icons.Rounded.Search, null) },
        singleLine = true,
        modifier = Modifier.fillMaxWidth()
      )

      Spacer(modifier = Modifier.height(10.dp))

      if (filtered.isEmpty()) {
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .height(180.dp),
          contentAlignment = Alignment.Center
        ) {
          Text(
            text = if (search.isBlank()) "В этой папке пока пусто" else "Ничего не найдено",
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      } else {
        LazyColumn(
          modifier = Modifier
            .fillMaxWidth()
            .height(340.dp)
        ) {
          items(filtered, key = { it.id }) { item ->
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .combinedClickable(
                  onClick = {
                    if (item.isFolder) {
                      search = ""
                      currentFolderId = item.id
                    } else {
                      onOpen(item.url)
                      onDismiss()
                    }
                  },
                  onLongClick = { editing = item }
                )
                .padding(vertical = 10.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Icon(
                imageVector = if (item.isFolder) Icons.Rounded.Folder else Icons.Rounded.Bookmark,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(22.dp)
              )
              Spacer(modifier = Modifier.width(12.dp))
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = item.title,
                  style = MaterialTheme.typography.bodyLarge,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis
                )
                if (!item.isFolder) {
                  Text(
                    text = item.url,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                  )
                }
              }
              IconButton(onClick = { editing = item }, modifier = Modifier.size(36.dp)) {
                Icon(Icons.Rounded.Edit, contentDescription = "Изменить", modifier = Modifier.size(18.dp))
              }
              IconButton(onClick = { onDelete(item.id) }, modifier = Modifier.size(36.dp)) {
                Icon(Icons.Rounded.Delete, contentDescription = "Удалить", modifier = Modifier.size(18.dp))
              }
            }
          }
        }
      }
    }
  }

  if (showAddBookmark) {
    BookmarkEditorDialog(
      title = "Новая закладка",
      initialName = "",
      initialUrl = "",
      onDismiss = { showAddBookmark = false },
      onSave = { name, url ->
        onAddBookmark(name, url, currentFolderId)
        showAddBookmark = false
      }
    )
  }

  if (showAddFolder) {
    BookmarkEditorDialog(
      title = "Новая папка",
      initialName = "",
      initialUrl = "",
      isFolder = true,
      onDismiss = { showAddFolder = false },
      onSave = { name, _ ->
        onAddFolder(name, currentFolderId)
        showAddFolder = false
      }
    )
  }

  editing?.let { target ->
    BookmarkEditorDialog(
      title = if (target.isFolder) "Изменить папку" else "Изменить закладку",
      initialName = target.title,
      initialUrl = target.url,
      isFolder = target.isFolder,
      onDismiss = { editing = null },
      onSave = { name, url ->
        onEdit(target.id, name, if (target.isFolder) null else url, target.parentId)
        editing = null
      }
    )
  }
}

package com.nori.browser.ui.sheets

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.RestorePage
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nori.browser.data.TabGroup
import com.nori.browser.data.TabGroupColor
import com.nori.browser.data.TabUiState
import com.nori.browser.data.formatDisplayHost

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun TabSwitcherSheet(
  tabs: List<TabUiState>,
  groups: List<TabGroup>,
  activeTabId: String,
  initialShowPrivate: Boolean,
  canReopenClosed: Boolean,
  onDismiss: () -> Unit,
  onSelectTab: (String) -> Unit,
  onCloseTab: (String) -> Unit,
  onNewTab: (Boolean) -> Unit,
  onCloseAll: (Boolean) -> Unit,
  onTogglePin: (String) -> Unit,
  onDuplicate: (String) -> Unit,
  onDiscardTab: (String) -> Unit,
  onDiscardInactive: () -> Unit,
  onReopenClosed: () -> Unit,
  onCreateGroup: (String, String, TabGroupColor) -> Unit,
  onAssignGroup: (String, String?) -> Unit
) {
  var showPrivate by remember { mutableStateOf(initialShowPrivate) }
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  val filtered = tabs.filter { it.isPrivate == showPrivate }
  val groupMap = remember(groups) { groups.associateBy { it.id } }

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
      SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
        SegmentedButton(
          selected = !showPrivate,
          onClick = { showPrivate = false },
          shape = SegmentedButtonDefaults.itemShape(index = 0, count = 2),
          label = { Text("Вкладки (${tabs.count { !it.isPrivate }})") }
        )
        SegmentedButton(
          selected = showPrivate,
          onClick = { showPrivate = true },
          shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2),
          icon = {
            Icon(Icons.Rounded.VisibilityOff, contentDescription = null, modifier = Modifier.size(16.dp))
          },
          label = { Text("Инкогнито (${tabs.count { it.isPrivate }})") }
        )
      }

      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(top = 6.dp),
        horizontalArrangement = Arrangement.End
      ) {
        IconButton(enabled = canReopenClosed, onClick = onReopenClosed) {
          Icon(Icons.Rounded.RestorePage, contentDescription = "Восстановить закрытую")
        }
        IconButton(onClick = onDiscardInactive) {
          Icon(Icons.Rounded.Bedtime, contentDescription = "Усыпить неактивные")
        }
        IconButton(onClick = { onCloseAll(showPrivate) }) {
          Icon(Icons.Rounded.DeleteSweep, contentDescription = "Закрыть все")
        }
      }

      if (filtered.isEmpty()) {
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .height(160.dp),
          contentAlignment = Alignment.Center
        ) {
          Text(
            text = if (showPrivate) "Нет вкладок инкогнито" else "Нет открытых вкладок",
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      } else {
        LazyVerticalGrid(
          columns = GridCells.Fixed(2),
          contentPadding = PaddingValues(vertical = 4.dp),
          horizontalArrangement = Arrangement.spacedBy(10.dp),
          verticalArrangement = Arrangement.spacedBy(10.dp),
          modifier = Modifier
            .fillMaxWidth()
            .height(320.dp)
        ) {
          items(filtered, key = { it.id }) { tab ->
            val selected = tab.id == activeTabId
            val group = tab.groupId?.let { groupMap[it] }
            var menuOpen by remember { mutableStateOf(false) }

            Box {
              Surface(
                shape = RoundedCornerShape(18.dp),
                color = if (selected) {
                  MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
                } else {
                  MaterialTheme.colorScheme.surfaceContainerHigh
                },
                modifier = Modifier
                  .fillMaxWidth()
                  .height(120.dp)
                  .alpha(if (tab.discarded) 0.72f else 1f)
                  .then(
                    when {
                      selected -> Modifier.border(2.dp, MaterialTheme.colorScheme.primary, RoundedCornerShape(18.dp))
                      group != null -> Modifier.border(1.5.dp, group.color.color, RoundedCornerShape(18.dp))
                      else -> Modifier
                    }
                  )
                  .clip(RoundedCornerShape(18.dp))
                  .combinedClickable(
                    onClick = {
                      onSelectTab(tab.id)
                      onDismiss()
                    },
                    onLongClick = { menuOpen = true }
                  )
              ) {
                Column(
                  modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                  verticalArrangement = Arrangement.SpaceBetween
                ) {
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                  ) {
                    Icon(
                      imageVector = when {
                        tab.pinned -> Icons.Rounded.PushPin
                        tab.discarded -> Icons.Rounded.Bedtime
                        tab.isPrivate -> Icons.Rounded.VisibilityOff
                        else -> Icons.Rounded.Public
                      },
                      contentDescription = null,
                      tint = MaterialTheme.colorScheme.primary,
                      modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                      text = if (tab.isNewTab) "Nori" else formatDisplayHost(tab.url),
                      style = MaterialTheme.typography.labelSmall,
                      color = MaterialTheme.colorScheme.onSurfaceVariant,
                      maxLines = 1,
                      overflow = TextOverflow.Ellipsis,
                      modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = { onCloseTab(tab.id) }, modifier = Modifier.size(22.dp)) {
                      Icon(Icons.Rounded.Close, contentDescription = "Закрыть", modifier = Modifier.size(16.dp))
                    }
                  }

                  Text(
                    text = tab.title.ifBlank { "Новая вкладка" },
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                  )

                  if (group != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                      Box(
                        modifier = Modifier
                          .size(8.dp)
                          .clip(CircleShape)
                          .background(group.color.color)
                      )
                      Spacer(modifier = Modifier.width(5.dp))
                      Text(
                        text = group.title,
                        style = MaterialTheme.typography.labelSmall,
                        color = group.color.color,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                      )
                    }
                  }
                }
              }

              DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                DropdownMenuItem(
                  text = { Text(if (tab.pinned) "Открепить" else "Закрепить") },
                  leadingIcon = { Icon(Icons.Rounded.PushPin, null) },
                  onClick = {
                    menuOpen = false
                    onTogglePin(tab.id)
                  }
                )
                DropdownMenuItem(
                  text = { Text("Дублировать") },
                  leadingIcon = { Icon(Icons.Rounded.ContentCopy, null) },
                  onClick = {
                    menuOpen = false
                    onDuplicate(tab.id)
                  }
                )
                if (!tab.isNewTab && !selected && !tab.discarded) {
                  DropdownMenuItem(
                    text = { Text("Усыпить вкладку") },
                    leadingIcon = { Icon(Icons.Rounded.Bedtime, null) },
                    onClick = {
                      menuOpen = false
                      onDiscardTab(tab.id)
                    }
                  )
                }
                HorizontalDivider()
                DropdownMenuItem(
                  text = { Text("Новая группа") },
                  leadingIcon = { Icon(Icons.Rounded.Folder, null) },
                  onClick = {
                    menuOpen = false
                    val nextColor = TabGroupColor.entries[groups.size % TabGroupColor.entries.size]
                    onCreateGroup(tab.id, "Группа ${groups.size + 1}", nextColor)
                  }
                )
                groups.forEach { g ->
                  DropdownMenuItem(
                    text = { Text("Группа: ${g.title}") },
                    onClick = {
                      menuOpen = false
                      onAssignGroup(tab.id, g.id)
                    }
                  )
                }
                if (tab.groupId != null) {
                  DropdownMenuItem(
                    text = { Text("Убрать из группы") },
                    onClick = {
                      menuOpen = false
                      onAssignGroup(tab.id, null)
                    }
                  )
                }
              }
            }
          }
        }
      }

      Spacer(modifier = Modifier.height(14.dp))

      Button(
        onClick = {
          onNewTab(showPrivate)
          onDismiss()
        },
        modifier = Modifier
          .fillMaxWidth()
          .height(48.dp)
      ) {
        Icon(Icons.Rounded.Add, contentDescription = null)
        Spacer(modifier = Modifier.width(8.dp))
        Text(if (showPrivate) "Новая вкладка инкогнито" else "Новая вкладка")
      }
    }
  }
}

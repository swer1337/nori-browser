package com.nori.browser.ui.sheets

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import com.nori.browser.data.HistoryItem
import java.util.Calendar

private enum class HistoryFilter(val label: String) {
  ALL("Все"),
  TODAY("Сегодня"),
  YESTERDAY("Вчера"),
  WEEK("Неделя")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistorySheet(
  history: List<HistoryItem>,
  onDismiss: () -> Unit,
  onOpen: (String) -> Unit,
  onDelete: (String) -> Unit,
  onClearAll: () -> Unit
) {
  var search by remember { mutableStateOf("") }
  var filter by remember { mutableStateOf(HistoryFilter.ALL) }
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

  val filtered = remember(history, search, filter) {
    val cal = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    val todayStart = cal.timeInMillis
    val yesterdayStart = todayStart - 86_400_000L
    val weekStart = todayStart - 7L * 86_400_000L
    val q = search.trim().lowercase()

    history.filter { item ->
      val matchDate = when (filter) {
        HistoryFilter.ALL -> true
        HistoryFilter.TODAY -> item.visitedAt >= todayStart
        HistoryFilter.YESTERDAY -> item.visitedAt in yesterdayStart until todayStart
        HistoryFilter.WEEK -> item.visitedAt >= weekStart
      }
      val matchSearch = q.isEmpty() ||
        item.title.lowercase().contains(q) ||
        item.url.lowercase().contains(q)
      matchDate && matchSearch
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
        Text(
          text = "История",
          style = MaterialTheme.typography.titleLarge,
          fontWeight = FontWeight.SemiBold
        )
        TextButton(enabled = history.isNotEmpty(), onClick = onClearAll) {
          Text("Очистить")
        }
      }

      Spacer(modifier = Modifier.height(8.dp))

      Row(
        modifier = Modifier
          .fillMaxWidth()
          .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
      ) {
        HistoryFilter.entries.forEach { f ->
          FilterChip(
            selected = filter == f,
            onClick = { filter = f },
            label = { Text(f.label) }
          )
        }
      }

      Spacer(modifier = Modifier.height(8.dp))

      OutlinedTextField(
        value = search,
        onValueChange = { search = it },
        placeholder = { Text("Поиск по истории...") },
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
            text = if (search.isBlank()) "История пуста" else "Ничего не найдено",
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      } else {
        LazyColumn(
          modifier = Modifier
            .fillMaxWidth()
            .height(320.dp)
        ) {
          items(filtered, key = { it.id }) { item ->
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .clickable {
                  onOpen(item.url)
                  onDismiss()
                }
                .padding(vertical = 10.dp),
              verticalAlignment = Alignment.CenterVertically
            ) {
              Icon(
                imageVector = Icons.Rounded.History,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(20.dp)
              )
              Spacer(modifier = Modifier.width(12.dp))
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = item.title,
                  style = MaterialTheme.typography.bodyLarge,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis
                )
                Text(
                  text = item.url,
                  style = MaterialTheme.typography.bodySmall,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis
                )
              }
              IconButton(onClick = { onDelete(item.id) }, modifier = Modifier.size(34.dp)) {
                Icon(Icons.Rounded.Close, contentDescription = "Удалить", modifier = Modifier.size(18.dp))
              }
            }
          }
        }
      }
    }
  }
}

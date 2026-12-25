package com.nori.browser.ui.sheets

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.RestartAlt
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.nori.browser.data.AddressBarPosition
import com.nori.browser.data.NoriPalette
import com.nori.browser.data.NoriSettings
import com.nori.browser.data.SearchEngine
import com.nori.browser.data.ThemeMode
import com.nori.browser.data.WallpaperPreset
import com.nori.browser.ui.theme.previewColor

private val QUICK_HEX_COLORS = listOf(
  "#4F7A5A", "#2B6CB0", "#C85A82", "#C46D2D", "#6E56A8", "#1F7A8C", "#2F2F2F"
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsSheet(
  settings: NoriSettings,
  awakeTabCount: Int,
  sleepingTabCount: Int,
  onDismiss: () -> Unit,
  onThemeMode: (ThemeMode) -> Unit,
  onPalette: (NoriPalette) -> Unit,
  onCustomHex: (String) -> Unit,
  onAddressBarPosition: (AddressBarPosition) -> Unit,
  onSearchEngine: (SearchEngine) -> Unit,
  onCustomSearch: (String, String) -> Unit,
  onHomeUrl: (String) -> Unit,
  onRestoreSession: (Boolean) -> Unit,
  onShowBookmarksBar: (Boolean) -> Unit,
  onNewTabPrefs: (Boolean, Boolean, Boolean, WallpaperPreset) -> Unit,
  onBlockTrackers: (Boolean) -> Unit,
  onDesktopDefault: (Boolean) -> Unit,
  onMemorySaver: (Boolean, Int) -> Unit,
  onSuspendMedia: (Boolean) -> Unit,
  onSleepInactiveNow: () -> Unit,
  onClearData: () -> Unit,
  onResetSettings: () -> Unit
) {
  val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
  var hexDraft by remember(settings.customSeedHex) { mutableStateOf(settings.customSeedHex) }
  var homeDraft by remember(settings.homeUrl) { mutableStateOf(settings.homeUrl) }
  var searchNameDraft by remember(settings.customSearchName) { mutableStateOf(settings.customSearchName) }
  var searchUrlDraft by remember(settings.customSearchUrl) { mutableStateOf(settings.customSearchUrl) }

  ModalBottomSheet(
    onDismissRequest = onDismiss,
    sheetState = sheetState,
    containerColor = MaterialTheme.colorScheme.surfaceContainerLow
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .verticalScroll(rememberScrollState())
        .padding(horizontal = 20.dp)
        .padding(bottom = 28.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
      Text(
        text = "Настройки Nori",
        style = MaterialTheme.typography.titleLarge,
        fontWeight = FontWeight.SemiBold
      )

      SectionTitle("Тема")
      SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
        ThemeMode.entries.forEachIndexed { idx, mode ->
          SegmentedButton(
            selected = settings.themeMode == mode,
            onClick = { onThemeMode(mode) },
            shape = SegmentedButtonDefaults.itemShape(index = idx, count = ThemeMode.entries.size),
            label = { Text(mode.label) }
          )
        }
      }

      SectionTitle("Палитра Material You")
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
      ) {
        NoriPalette.entries.forEach { pal ->
          val active = settings.palette == pal
          val swatchColor = pal.previewColor(settings.customSeedHex)
          Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
              .clip(RoundedCornerShape(12.dp))
              .clickable { onPalette(pal) }
              .padding(6.dp)
          ) {
            Box(
              modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(swatchColor)
                .then(
                  if (active) Modifier.border(2.5.dp, MaterialTheme.colorScheme.onSurface, CircleShape)
                  else Modifier.border(1.dp, MaterialTheme.colorScheme.outlineVariant, CircleShape)
                ),
              contentAlignment = Alignment.Center
            ) {
              if (active) {
                Icon(Icons.Rounded.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
              }
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(pal.label, style = MaterialTheme.typography.labelSmall)
          }
        }
      }

      if (settings.palette == NoriPalette.CUSTOM) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          QUICK_HEX_COLORS.forEach { hex ->
            Box(
              modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(Color(android.graphics.Color.parseColor(hex)))
                .clickable {
                  hexDraft = hex
                  onCustomHex(hex)
                }
            )
          }
        }
        OutlinedTextField(
          value = hexDraft,
          onValueChange = {
            hexDraft = it
            if (Regex("^#?[0-9a-fA-F]{6}$").matches(it.trim())) {
              onCustomHex(it)
            }
          },
          label = { Text("HEX-цвет (например #4F7A5A)") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth()
        )
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

      SectionTitle("Интерфейс")
      SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
        AddressBarPosition.entries.forEachIndexed { idx, pos ->
          SegmentedButton(
            selected = settings.addressBarPosition == pos,
            onClick = { onAddressBarPosition(pos) },
            shape = SegmentedButtonDefaults.itemShape(index = idx, count = AddressBarPosition.entries.size),
            label = { Text("Строка: ${pos.label}") }
          )
        }
      }

      SettingSwitch("Панель закладок", "Лента закладок рядом с адресной строкой", settings.showBookmarksBar, onShowBookmarksBar)
      SettingSwitch("Восстанавливать вкладки при запуске", "Неактивные вкладки спят до первого клика", settings.restoreSession, onRestoreSession)

      OutlinedTextField(
        value = homeDraft,
        onValueChange = {
          homeDraft = it
          onHomeUrl(it)
        },
        label = { Text("Домашняя страница") },
        singleLine = true,
        modifier = Modifier.fillMaxWidth()
      )

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

      SectionTitle("Новая вкладка")
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
      ) {
        WallpaperPreset.entries.forEach { preset ->
          FilterChip(
            selected = settings.wallpaperPreset == preset,
            onClick = { onNewTabPrefs(settings.showClock, settings.showGreeting, settings.showShortcuts, preset) },
            label = { Text(preset.label) }
          )
        }
      }
      SettingSwitch("Часы и дата", null, settings.showClock) {
        onNewTabPrefs(it, settings.showGreeting, settings.showShortcuts, settings.wallpaperPreset)
      }
      SettingSwitch("Приветствие", null, settings.showGreeting) {
        onNewTabPrefs(settings.showClock, it, settings.showShortcuts, settings.wallpaperPreset)
      }
      SettingSwitch("Плитки быстрого доступа", null, settings.showShortcuts) {
        onNewTabPrefs(settings.showClock, settings.showGreeting, it, settings.wallpaperPreset)
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

      SectionTitle("Поисковая система")
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
      ) {
        SearchEngine.entries.forEach { engine ->
          FilterChip(
            selected = settings.searchEngine == engine,
            onClick = { onSearchEngine(engine) },
            label = { Text(engine.label) }
          )
        }
      }
      if (settings.searchEngine == SearchEngine.CUSTOM) {
        OutlinedTextField(
          value = searchNameDraft,
          onValueChange = {
            searchNameDraft = it
            onCustomSearch(it, searchUrlDraft)
          },
          label = { Text("Название поисковика") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = searchUrlDraft,
          onValueChange = {
            searchUrlDraft = it
            onCustomSearch(searchNameDraft, it)
          },
          label = { Text("Шаблон URL с %s") },
          placeholder = { Text("https://example.com/search?q=%s") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth()
        )
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

      SectionTitle("Производительность и память")
      Surface(
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        modifier = Modifier.fillMaxWidth()
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(14.dp),
          horizontalArrangement = Arrangement.SpaceBetween
        ) {
          Text("Активных в ОЗУ: $awakeTabCount", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
          Text("Спящих: $sleepingTabCount", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
      }
      SettingSwitch("Экономия памяти (автосон)", "Выгружает старые фоновые вкладки", settings.memorySaverEnabled) {
        onMemorySaver(it, settings.maxAwakeTabs)
      }
      if (settings.memorySaverEnabled) {
        val options = listOf(2 to "2", 3 to "3", 5 to "5", 0 to "∞")
        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
          options.forEachIndexed { idx, (value, label) ->
            SegmentedButton(
              selected = settings.maxAwakeTabs == value,
              onClick = { onMemorySaver(true, value) },
              shape = SegmentedButtonDefaults.itemShape(index = idx, count = options.size),
              label = { Text("Макс: $label") }
            )
          }
        }
      }
      SettingSwitch("Пауза медиа в фоне", "Приостанавливает видео/аудио в неактивных вкладках", settings.suspendMediaWhenInactive, onSuspendMedia)
      FilledTonalButton(onClick = onSleepInactiveNow, modifier = Modifier.fillMaxWidth()) {
        Icon(Icons.Rounded.Bedtime, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.size(8.dp))
        Text("Усыпить неактивные вкладки")
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

      SectionTitle("Приватность")
      SettingSwitch("Блокировка трекеров", "Встроенная защита Mozilla GeckoView", settings.blockTrackers, onBlockTrackers)
      SettingSwitch("Версия для ПК по умолчанию", "Новые вкладки как десктопные сайты", settings.desktopModeDefault, onDesktopDefault)

      TextButton(
        onClick = onClearData,
        colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)
      ) {
        Icon(Icons.Rounded.DeleteSweep, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.size(8.dp))
        Text("Очистить историю, кэш и cookies")
      }

      TextButton(onClick = onResetSettings) {
        Icon(Icons.Rounded.RestartAlt, contentDescription = null, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.size(8.dp))
        Text("Сбросить настройки по умолчанию")
      }

      Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(modifier = Modifier.padding(14.dp)) {
          Text("Nori Mobile 0.1.0", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
          Text(
            "Движок: Mozilla GeckoView 162 · Material Design 3\nМонохром и кастомные палитры · Полная поддержка сервисов Google",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
          )
        }
      }
    }
  }
}

@Composable
private fun SectionTitle(text: String) {
  Text(text, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
}

@Composable
private fun SettingSwitch(
  title: String,
  subtitle: String?,
  checked: Boolean,
  onChange: (Boolean) -> Unit
) {
  Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
    Column(modifier = Modifier.weight(1f)) {
      Text(title, style = MaterialTheme.typography.bodyLarge)
      if (!subtitle.isNullOrBlank()) {
        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
      }
    }
    Switch(checked = checked, onCheckedChange = onChange)
  }
}

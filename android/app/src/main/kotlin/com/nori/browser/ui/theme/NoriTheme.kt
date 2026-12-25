package com.nori.browser.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import com.nori.browser.data.NoriPalette
import com.nori.browser.data.ThemeMode
import com.nori.browser.data.normalizeHex

private val NoriLight = lightColorScheme(
  primary = Color(0xFF3E6A4C),
  onPrimary = Color(0xFFFFFFFF),
  primaryContainer = Color(0xFFC0EFCB),
  onPrimaryContainer = Color(0xFF00210E),
  secondary = Color(0xFF506353),
  onSecondary = Color(0xFFFFFFFF),
  secondaryContainer = Color(0xFFD3E8D4),
  onSecondaryContainer = Color(0xFF0E1F13),
  tertiary = Color(0xFF3A6470),
  onTertiary = Color(0xFFFFFFFF),
  tertiaryContainer = Color(0xFFBEEAF7),
  onTertiaryContainer = Color(0xFF001F26),
  background = Color(0xFFF6FAF5),
  onBackground = Color(0xFF181D18),
  surface = Color(0xFFF6FAF5),
  onSurface = Color(0xFF181D18),
  surfaceVariant = Color(0xFFDEE5DC),
  onSurfaceVariant = Color(0xFF424942),
  surfaceContainerLowest = Color(0xFFFFFFFF),
  surfaceContainerLow = Color(0xFFF0F5EF),
  surfaceContainer = Color(0xFFEAEEE9),
  surfaceContainerHigh = Color(0xFFE4E9E3),
  surfaceContainerHighest = Color(0xFFDFE3DD),
  outline = Color(0xFF727972),
  outlineVariant = Color(0xFFC2C9C0)
)

private val NoriDark = darkColorScheme(
  primary = Color(0xFFA5D3B0),
  onPrimary = Color(0xFF0E3820),
  primaryContainer = Color(0xFF265035),
  onPrimaryContainer = Color(0xFFC0EFCB),
  secondary = Color(0xFFB7CCB8),
  onSecondary = Color(0xFF233427),
  secondaryContainer = Color(0xFF394B3C),
  onSecondaryContainer = Color(0xFFD3E8D4),
  tertiary = Color(0xFFA2CEDB),
  onTertiary = Color(0xFF013641),
  tertiaryContainer = Color(0xFF204D58),
  onTertiaryContainer = Color(0xFFBEEAF7),
  background = Color(0xFF101511),
  onBackground = Color(0xFFE0E4DE),
  surface = Color(0xFF101511),
  onSurface = Color(0xFFE0E4DE),
  surfaceVariant = Color(0xFF424942),
  onSurfaceVariant = Color(0xFFC2C9C0),
  surfaceContainerLowest = Color(0xFF0B0F0C),
  surfaceContainerLow = Color(0xFF181D19),
  surfaceContainer = Color(0xFF1C211D),
  surfaceContainerHigh = Color(0xFF262B27),
  surfaceContainerHighest = Color(0xFF313631),
  outline = Color(0xFF8C938B),
  outlineVariant = Color(0xFF424942)
)

private val MonochromeLight = lightColorScheme(
  primary = Color(0xFF1F1F1F),
  onPrimary = Color(0xFFFFFFFF),
  primaryContainer = Color(0xFFE2E2E2),
  onPrimaryContainer = Color(0xFF141414),
  secondary = Color(0xFF4A4A4A),
  onSecondary = Color(0xFFFFFFFF),
  secondaryContainer = Color(0xFFEAEAEA),
  onSecondaryContainer = Color(0xFF1A1A1A),
  tertiary = Color(0xFF5C5C5C),
  onTertiary = Color(0xFFFFFFFF),
  tertiaryContainer = Color(0xFFE0E0E0),
  onTertiaryContainer = Color(0xFF171717),
  background = Color(0xFFFAFAFA),
  onBackground = Color(0xFF161616),
  surface = Color(0xFFFAFAFA),
  onSurface = Color(0xFF161616),
  surfaceVariant = Color(0xFFE4E4E4),
  onSurfaceVariant = Color(0xFF4F4F4F),
  surfaceContainerLowest = Color(0xFFFFFFFF),
  surfaceContainerLow = Color(0xFFF3F3F3),
  surfaceContainer = Color(0xFFEDEDED),
  surfaceContainerHigh = Color(0xFFE6E6E6),
  surfaceContainerHighest = Color(0xFFDEDEDE),
  outline = Color(0xFF767676),
  outlineVariant = Color(0xFFC9C9C9)
)

private val MonochromeDark = darkColorScheme(
  primary = Color(0xFFE8E8E8),
  onPrimary = Color(0xFF141414),
  primaryContainer = Color(0xFF323232),
  onPrimaryContainer = Color(0xFFF2F2F2),
  secondary = Color(0xFFBDBDBD),
  onSecondary = Color(0xFF1E1E1E),
  secondaryContainer = Color(0xFF2B2B2B),
  onSecondaryContainer = Color(0xFFE6E6E6),
  tertiary = Color(0xFFA8A8A8),
  onTertiary = Color(0xFF1C1C1C),
  tertiaryContainer = Color(0xFF2E2E2E),
  onTertiaryContainer = Color(0xFFE8E8E8),
  background = Color(0xFF0E0E0E),
  onBackground = Color(0xFFEDEDED),
  surface = Color(0xFF0E0E0E),
  onSurface = Color(0xFFEDEDED),
  surfaceVariant = Color(0xFF3A3A3A),
  onSurfaceVariant = Color(0xFFB8B8B8),
  surfaceContainerLowest = Color(0xFF080808),
  surfaceContainerLow = Color(0xFF151515),
  surfaceContainer = Color(0xFF1B1B1B),
  surfaceContainerHigh = Color(0xFF242424),
  surfaceContainerHighest = Color(0xFF2E2E2E),
  outline = Color(0xFF787878),
  outlineVariant = Color(0xFF3D3D3D)
)

private val OceanLight = NoriLight.copy(
  primary = Color(0xFF2B6CB0),
  primaryContainer = Color(0xFFD2E4FF),
  onPrimaryContainer = Color(0xFF001C3A),
  secondaryContainer = Color(0xFFD7E3F7),
  onSecondaryContainer = Color(0xFF101C2B)
)

private val OceanDark = NoriDark.copy(
  primary = Color(0xFFA0C9FF),
  onPrimary = Color(0xFF00325A),
  primaryContainer = Color(0xFF0F4C81),
  onPrimaryContainer = Color(0xFFD2E4FF),
  secondaryContainer = Color(0xFF2E4057),
  onSecondaryContainer = Color(0xFFD7E3F7)
)

private val SakuraLight = NoriLight.copy(
  primary = Color(0xFFB0436E),
  primaryContainer = Color(0xFFFFD9E3),
  onPrimaryContainer = Color(0xFF3E001E),
  secondaryContainer = Color(0xFFF6D9E1),
  onSecondaryContainer = Color(0xFF2B151D)
)

private val SakuraDark = NoriDark.copy(
  primary = Color(0xFFFFB0C9),
  onPrimary = Color(0xFF630D33),
  primaryContainer = Color(0xFF8C2752),
  onPrimaryContainer = Color(0xFFFFD9E3),
  secondaryContainer = Color(0xFF563A44),
  onSecondaryContainer = Color(0xFFF6D9E1)
)

private val SunsetLight = NoriLight.copy(
  primary = Color(0xFFB55D22),
  primaryContainer = Color(0xFFFFDCC7),
  onPrimaryContainer = Color(0xFF381600),
  secondaryContainer = Color(0xFFF7DEC9),
  onSecondaryContainer = Color(0xFF2A1809)
)

private val SunsetDark = NoriDark.copy(
  primary = Color(0xFFFFB786),
  onPrimary = Color(0xFF572600),
  primaryContainer = Color(0xFF823F10),
  onPrimaryContainer = Color(0xFFFFDCC7),
  secondaryContainer = Color(0xFF573F2D),
  onSecondaryContainer = Color(0xFFF7DEC9)
)

private val LavenderLight = NoriLight.copy(
  primary = Color(0xFF6550A4),
  primaryContainer = Color(0xFFE8DEFF),
  onPrimaryContainer = Color(0xFF21005D),
  secondaryContainer = Color(0xFFE6DEF6),
  onSecondaryContainer = Color(0xFF1D192B)
)

private val LavenderDark = NoriDark.copy(
  primary = Color(0xFFCFBCFF),
  onPrimary = Color(0xFF361F73),
  primaryContainer = Color(0xFF4D388A),
  onPrimaryContainer = Color(0xFFE8DEFF),
  secondaryContainer = Color(0xFF453E59),
  onSecondaryContainer = Color(0xFFE6DEF6)
)

fun parseHexColor(hex: String, fallback: Color = Color(0xFF4F7A5A)): Color {
  return try {
    Color(android.graphics.Color.parseColor(normalizeHex(hex)))
  } catch (_: Exception) {
    fallback
  }
}

private fun buildCustomColorScheme(seedHex: String, darkTheme: Boolean): ColorScheme {
  val seed = parseHexColor(seedHex)
  return if (darkTheme) {
    val primary = lerp(seed, Color.White, 0.56f)
    val primaryContainer = lerp(seed, Color.Black, 0.42f)
    val bg = lerp(Color(0xFF0E0F10), seed, 0.04f)
    NoriDark.copy(
      primary = primary,
      onPrimary = if (primary.luminance() > 0.4f) Color(0xFF101311) else Color.White,
      primaryContainer = primaryContainer,
      onPrimaryContainer = lerp(seed, Color.White, 0.80f),
      secondary = lerp(seed, Color(0xFFC8CCC9), 0.65f),
      secondaryContainer = lerp(Color(0xFF222422), seed, 0.22f),
      onSecondaryContainer = lerp(seed, Color.White, 0.82f),
      background = bg,
      surface = bg,
      surfaceContainerLow = lerp(Color(0xFF161717), seed, 0.05f),
      surfaceContainer = lerp(Color(0xFF1C1E1C), seed, 0.06f),
      surfaceContainerHigh = lerp(Color(0xFF242725), seed, 0.07f),
      surfaceContainerHighest = lerp(Color(0xFF2E322F), seed, 0.08f)
    )
  } else {
    val primary = lerp(seed, Color.Black, 0.14f)
    val primaryContainer = lerp(seed, Color.White, 0.72f)
    val bg = lerp(Color(0xFFFBFCFB), seed, 0.03f)
    NoriLight.copy(
      primary = primary,
      onPrimary = if (primary.luminance() > 0.55f) Color(0xFF111111) else Color.White,
      primaryContainer = primaryContainer,
      onPrimaryContainer = lerp(seed, Color.Black, 0.68f),
      secondary = lerp(seed, Color(0xFF555956), 0.62f),
      secondaryContainer = lerp(seed, Color.White, 0.80f),
      onSecondaryContainer = lerp(seed, Color.Black, 0.70f),
      background = bg,
      surface = bg,
      surfaceContainerLow = lerp(Color(0xFFF3F5F3), seed, 0.04f),
      surfaceContainer = lerp(Color(0xFFECEFEE), seed, 0.05f),
      surfaceContainerHigh = lerp(Color(0xFFE5E8E7), seed, 0.06f),
      surfaceContainerHighest = lerp(Color(0xFFDDE1E0), seed, 0.07f)
    )
  }
}

fun NoriPalette.previewColor(customSeedHex: String = "#4F7A5A"): Color = when (this) {
  NoriPalette.DYNAMIC -> Color(0xFF6750A4)
  NoriPalette.NORI -> Color(0xFF4A7456)
  NoriPalette.OCEAN -> Color(0xFF2B6CB0)
  NoriPalette.SAKURA -> Color(0xFFB0436E)
  NoriPalette.SUNSET -> Color(0xFFB55D22)
  NoriPalette.LAVENDER -> Color(0xFF6550A4)
  NoriPalette.MONOCHROME -> Color(0xFF2B2B2B)
  NoriPalette.CUSTOM -> parseHexColor(customSeedHex)
}

@Composable
fun isNoriDarkTheme(themeMode: ThemeMode, isPrivate: Boolean): Boolean {
  if (isPrivate) return true
  return when (themeMode) {
    ThemeMode.LIGHT -> false
    ThemeMode.DARK -> true
    ThemeMode.SYSTEM -> isSystemInDarkTheme()
  }
}

@Composable
fun NoriTheme(
  themeMode: ThemeMode,
  palette: NoriPalette,
  customSeedHex: String = "#4F7A5A",
  isPrivate: Boolean = false,
  content: @Composable () -> Unit
) {
  val context = LocalContext.current
  val darkTheme = isNoriDarkTheme(themeMode, isPrivate)

  val colorScheme: ColorScheme = when {
    isPrivate -> MonochromeDark
    palette == NoriPalette.DYNAMIC && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
      if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
    }
    palette == NoriPalette.CUSTOM -> buildCustomColorScheme(customSeedHex, darkTheme)
    darkTheme -> when (palette) {
      NoriPalette.OCEAN -> OceanDark
      NoriPalette.SAKURA -> SakuraDark
      NoriPalette.SUNSET -> SunsetDark
      NoriPalette.LAVENDER -> LavenderDark
      NoriPalette.MONOCHROME -> MonochromeDark
      else -> NoriDark
    }
    else -> when (palette) {
      NoriPalette.OCEAN -> OceanLight
      NoriPalette.SAKURA -> SakuraLight
      NoriPalette.SUNSET -> SunsetLight
      NoriPalette.LAVENDER -> LavenderLight
      NoriPalette.MONOCHROME -> MonochromeLight
      else -> NoriLight
    }
  }

  MaterialTheme(
    colorScheme = colorScheme,
    content = content
  )
}

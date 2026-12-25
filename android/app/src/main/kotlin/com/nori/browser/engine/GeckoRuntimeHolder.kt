package com.nori.browser.engine

import android.content.Context
import com.nori.browser.data.ThemeMode
import org.mozilla.geckoview.ContentBlocking
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.StorageController
import kotlin.math.abs

object GeckoRuntimeHolder {
  @Volatile
  private var instance: GeckoRuntime? = null

  fun getOrCreate(
    context: Context,
    blockTrackers: Boolean = true,
    themeMode: ThemeMode = ThemeMode.SYSTEM,
    fontScale: Float = 1.0f
  ): GeckoRuntime {
    return instance ?: synchronized(this) {
      instance ?: buildRuntime(context.applicationContext, blockTrackers, themeMode, fontScale).also {
        instance = it
      }
    }
  }

  private fun buildRuntime(
    appContext: Context,
    blockTrackers: Boolean,
    themeMode: ThemeMode,
    fontScale: Float
  ): GeckoRuntime {
    val cbSettings = ContentBlocking.Settings.Builder()
      .antiTracking(
        if (blockTrackers) ContentBlocking.AntiTracking.DEFAULT
        else ContentBlocking.AntiTracking.NONE
      )
      .safeBrowsing(ContentBlocking.SafeBrowsing.DEFAULT)
      .build()

    val isDefaultFont = abs(fontScale - 1.0f) < 0.01f
    val settings = GeckoRuntimeSettings.Builder()
      .javaScriptEnabled(true)
      .consoleOutput(false)
      .automaticFontSizeAdjustment(isDefaultFont)
      .contentBlocking(cbSettings)
      .preferredColorScheme(themeMode.toGeckoColorScheme())
      .build()

    val runtime = GeckoRuntime.create(appContext, settings)
    runtime.settings.setFingerprintingProtectionPrivateBrowsing(true)
    if (!isDefaultFont) {
      runtime.settings.setFontSizeFactor(fontScale.coerceIn(0.75f, 2.0f))
    }
    return runtime
  }

  fun applyTrackerBlocking(enabled: Boolean) {
    val runtime = instance ?: return
    runtime.settings.contentBlocking.setAntiTracking(
      if (enabled) ContentBlocking.AntiTracking.DEFAULT
      else ContentBlocking.AntiTracking.NONE
    )
  }

  fun applyThemeMode(themeMode: ThemeMode) {
    val runtime = instance ?: return
    runtime.settings.setPreferredColorScheme(themeMode.toGeckoColorScheme())
  }

  fun applyFontScale(factor: Float) {
    val runtime = instance ?: return
    val clamped = factor.coerceIn(0.75f, 2.0f)
    if (abs(clamped - 1.0f) < 0.01f) {
      runtime.settings.setAutomaticFontSizeAdjustment(true)
      runtime.settings.setFontSizeFactor(1.0f)
    } else {
      runtime.settings.setAutomaticFontSizeAdjustment(false)
      runtime.settings.setFontSizeFactor(clamped)
    }
  }

  fun clearBrowsingData(onDone: () -> Unit = {}) {
    val runtime = instance
    if (runtime == null) {
      onDone()
      return
    }
    runtime.storageController.clearData(StorageController.ClearFlags.ALL)
      .accept { onDone() }
  }

  private fun ThemeMode.toGeckoColorScheme(): Int = when (this) {
    ThemeMode.LIGHT -> GeckoRuntimeSettings.COLOR_SCHEME_LIGHT
    ThemeMode.DARK -> GeckoRuntimeSettings.COLOR_SCHEME_DARK
    ThemeMode.SYSTEM -> GeckoRuntimeSettings.COLOR_SCHEME_SYSTEM
  }
}

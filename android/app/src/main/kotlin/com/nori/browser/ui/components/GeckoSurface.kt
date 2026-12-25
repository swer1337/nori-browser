package com.nori.browser.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoView

@Composable
fun GeckoSurface(
  session: GeckoSession?,
  modifier: Modifier = Modifier
) {
  AndroidView(
    modifier = modifier,
    factory = { context ->
      GeckoView(context).apply {
        isFocusable = true
        isFocusableInTouchMode = true
        if (session != null) {
          setSession(session)
        }
      }
    },
    update = { view ->
      if (view.session !== session) {
        if (view.session != null) {
          view.releaseSession()
        }
        if (session != null) {
          view.setSession(session)
        }
      }
    },
    onRelease = { view ->
      if (view.session != null) {
        view.releaseSession()
      }
    }
  )
}

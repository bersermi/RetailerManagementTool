// ============================================================================
// A TABLET TURNS; A PHONE DOES NOT. Card wera-mx/pendientes#218.
//
// ⚠️ `app.json` SAYS `portrait`, and that is every device's until here. From Android 16
// the system already passes over it on a screen this large; before, a tablet stayed
// standing for good. This lifts it when the app opens, at Android's own line between a
// phone and a tablet — the same 600 as `cocina/src/theme/ventanaAncha.ts`.
//
// ⚠️ NOTHING FOR AN iPAD: Apple does not let an app take that back.
// Whoever locked her tablet's turning keeps it locked: the system decides, not the app.
// ============================================================================
package mx.wera.cocina.giro

import android.app.Activity
import android.content.Context
import android.content.pm.ActivityInfo
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

class GiroPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(object : ReactActivityLifecycleListener {
      override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
        if (activity.resources.configuration.smallestScreenWidthDp >= TABLETA_DESDE) {
          activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
      }
    })

  private companion object {
    const val TABLETA_DESDE = 600
  }
}

package app.devtool

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** A build of this app on the site (public/app/update.json, written by apps/publish-update.sh). */
data class Release(
    val versionCode: Long,
    val versionName: String,
    val url: String,
    val size: Long,
    val sha256: String,
    val notes: String,
)

/**
 * The app updates itself from the site: it reads update.json, downloads the new APK, checks it arrived whole,
 * and hands it to Android to install over this one. Your account and data stay (they live in the app's
 * web storage). Android refuses the file unless it is signed with the same key as the installed app.
 */
object Updater {
    fun manifestUrl(c: Context): String = c.getString(R.string.site_url).trimEnd('/') + "/app/update.json"

    fun installed(c: Context): Pair<Long, String> {
        val info = c.packageManager.getPackageInfo(c.packageName, 0)
        val code = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else @Suppress("DEPRECATION") info.versionCode.toLong()
        return code to (info.versionName ?: "")
    }

    /** The Android entry of update.json, or null when the site could not be reached. Runs off the main thread. */
    fun fetch(c: Context): Release? = try {
        val conn = URL(manifestUrl(c)).openConnection() as HttpURLConnection
        try {
            conn.connectTimeout = 15_000
            conn.readTimeout = 20_000
            conn.useCaches = false
            conn.setRequestProperty("Cache-Control", "no-cache")
            if (conn.responseCode != 200) null
            else {
                val a = JSONObject(conn.inputStream.bufferedReader().readText()).getJSONObject("android")
                Release(
                    versionCode = a.getLong("versionCode"),
                    versionName = a.getString("versionName"),
                    url = URL(URL(manifestUrl(c)), a.getString("url")).toString(),
                    size = a.getLong("size"),
                    sha256 = a.getString("sha256"),
                    notes = a.optString("notes", ""),
                )
            }
        } finally {
            conn.disconnect()
        }
    } catch (_: Exception) {
        null
    }

    /** Downloads, checks and starts the install. Returns null when Android has taken over, or what went wrong. */
    fun run(c: Context, r: Release, progress: (Int) -> Unit): String? {
        val file = File(c.cacheDir, "update.apk")
        try {
            val digest = MessageDigest.getInstance("SHA-256")
            val conn = URL(r.url).openConnection() as HttpURLConnection
            try {
                conn.connectTimeout = 15_000
                conn.readTimeout = 60_000
                conn.useCaches = false
                if (conn.responseCode != 200) return "The update file is missing on the site."
                file.outputStream().use { out ->
                    conn.inputStream.use { input ->
                        val buf = ByteArray(64 * 1024)
                        var total = 0L
                        var last = -1
                        while (true) {
                            val n = input.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            digest.update(buf, 0, n)
                            total += n
                            val pct = (total * 100 / maxOf(r.size, 1)).toInt().coerceAtMost(100)
                            if (pct != last) { last = pct; progress(pct) }
                        }
                    }
                }
            } finally {
                conn.disconnect()
            }
            val hex = digest.digest().joinToString("") { "%02x".format(it) }
            if (file.length() != r.size || hex != r.sha256) return "The download did not arrive whole. Try again."
            install(c, file)
            return null
        } catch (_: Exception) {
            return "Couldn't download the update. Check your connection and try again."
        } finally {
            file.delete()
        }
    }

    private fun install(c: Context, apk: File) {
        val installer = c.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(c.packageName)
        params.setSize(apk.length())
        // From Android 12 an app may update itself without the "Update?" question once it has installed itself.
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        val id = installer.createSession(params)
        installer.openSession(id).use { session ->
            session.openWrite("base.apk", 0, apk.length()).use { out ->
                apk.inputStream().use { it.copyTo(out) }
                session.fsync(out)
            }
            val done = PendingIntent.getBroadcast(
                c, id, Intent(c, InstallReceiver::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
            )
            session.commit(done.intentSender)
        }
    }
}

/** Android reports back here: it either wants a tap on "Update", or says why it did not install. */
class InstallReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val confirm: Intent? = if (Build.VERSION.SDK_INT >= 33) {
                    intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_INTENT)
                }
                if (confirm != null) c.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            PackageInstaller.STATUS_SUCCESS -> Unit   // the app is replaced; Android closes it and it shows "Updated" when opened
            PackageInstaller.STATUS_FAILURE_ABORTED -> MainActivity.current?.updateStopped(null)
            else -> MainActivity.current?.updateStopped(
                "The update did not install. If this app came from another computer, install the new file once by hand.",
            )
        }
    }
}

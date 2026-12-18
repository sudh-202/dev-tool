package app.devtool

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

internal const val BG = 0xFF09090B.toInt()
internal const val CARD = 0xF21A1C24.toInt()
internal const val ACCENT = 0xFF007DFC.toInt()
internal const val MUTED = 0xA6FFFFFF.toInt()

internal fun Context.dp(v: Number): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

private fun Context.pill(text: String, fill: Int, textColor: Int): TextView = TextView(this).apply {
    this.text = text
    setTextColor(textColor)
    textSize = 14f
    typeface = Typeface.DEFAULT_BOLD
    gravity = Gravity.CENTER
    setPadding(dp(18), dp(10), dp(18), dp(10))
    val shape = GradientDrawable().apply { cornerRadius = dp(999).toFloat(); setColor(fill) }
    background = RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), shape, null)
    isClickable = true
    isFocusable = true
}

/**
 * The card at the bottom of the home screen: "Update ready" with Update now, or "Updated to …" once after an update.
 */
class UpdateCard(c: Context) : LinearLayout(c) {
    private val title = TextView(c)
    private val detail = TextView(c)
    private val spinner = ProgressBar(c)
    val primary = c.pill("", ACCENT, Color.WHITE)
    val close = TextView(c)

    init {
        orientation = VERTICAL
        background = GradientDrawable().apply {
            cornerRadius = c.dp(18).toFloat()
            setColor(CARD)
            setStroke(c.dp(1), 0x1FFFFFFF)
        }
        elevation = c.dp(8).toFloat()
        setPadding(c.dp(16), c.dp(14), c.dp(10), c.dp(14))

        title.setTextColor(Color.WHITE)
        title.textSize = 15f
        title.typeface = Typeface.DEFAULT_BOLD
        title.maxLines = 1
        title.ellipsize = TextUtils.TruncateAt.END
        detail.setTextColor(MUTED)
        detail.textSize = 13f
        detail.maxLines = 3
        detail.ellipsize = TextUtils.TruncateAt.END
        detail.setPadding(0, c.dp(3), 0, 0)
        close.text = "✕"
        close.setTextColor(MUTED)
        close.textSize = 16f
        close.gravity = Gravity.CENTER
        close.setPadding(c.dp(10), c.dp(4), c.dp(10), c.dp(4))
        close.contentDescription = "Close"
        spinner.indeterminateTintList = ColorStateList.valueOf(ACCENT)

        val texts = LinearLayout(c).apply {
            orientation = VERTICAL
            addView(title)
            addView(detail)
        }
        val top = LinearLayout(c).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(texts, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
            addView(spinner, LayoutParams(c.dp(22), c.dp(22)).apply { marginStart = c.dp(10); marginEnd = c.dp(6) })
            addView(close, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply { gravity = Gravity.TOP })
        }
        addView(top)
        addView(primary, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT).apply {
            topMargin = c.dp(12)
        })
    }

    fun show(title: String, detail: String, button: String?, busy: Boolean = false, closable: Boolean = true, error: Boolean = false) {
        this.title.text = title
        this.detail.text = detail
        this.detail.visibility = if (detail.isEmpty()) GONE else VISIBLE
        this.detail.setTextColor(if (error) 0xFFFF6B6B.toInt() else MUTED)
        primary.text = button ?: ""
        primary.visibility = if (button == null) GONE else VISIBLE
        spinner.visibility = if (busy) VISIBLE else GONE
        close.visibility = if (closable) VISIBLE else INVISIBLE
    }
}

/** Shown when the site can't be reached. */
class OfflineView(c: Context) : FrameLayout(c) {
    val retry = c.pill("Try again", ACCENT, Color.WHITE)
    private val heading = TextView(c)
    private val sub = TextView(c)

    /** Match the page: dark text on a light page, light text on a dark one. */
    fun tint(background: Int, light: Boolean) {
        setBackgroundColor(background)
        heading.setTextColor(if (light) 0xFF09090B.toInt() else Color.WHITE)
        sub.setTextColor(if (light) 0x99000000.toInt() else MUTED)
    }

    fun setMessage(title: String, detail: String) { heading.text = title; sub.text = detail }

    init {
        setBackgroundColor(BG)
        isClickable = true
        val col = LinearLayout(c).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            addView(heading.apply {
                text = "Can't reach DevTools"
                setTextColor(Color.WHITE)
                textSize = 20f
                typeface = Typeface.DEFAULT_BOLD
            })
            addView(sub.apply {
                text = "Check your internet connection, then try again."
                setTextColor(MUTED)
                textSize = 14f
                gravity = Gravity.CENTER
                setPadding(c.dp(32), c.dp(8), c.dp(32), c.dp(20))
            })
            addView(retry)
        }
        addView(col, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        visibility = View.GONE
    }
}

package com.socialmediaseo.app.util

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast

/** Shares plain text directly with ACTION_SEND, so no FileProvider is required. */
fun Context.shareText(text: String) {
    if (text.isBlank()) {
        Toast.makeText(this, "Nothing to share", Toast.LENGTH_SHORT).show()
        return
    }
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_TEXT, text)
    }
    startActivity(Intent.createChooser(intent, "Share result via"))
}

fun Context.openUrl(url: String) {
    if (url.isBlank()) return
    try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    } catch (e: Exception) {
        Toast.makeText(this, "No app available to open this link", Toast.LENGTH_SHORT).show()
    }
}

fun Context.rateApp() {
    val market = "market://details?id=${Constants.PACKAGE_NAME}"
    try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(market)))
    } catch (e: Exception) {
        openUrl("https://play.google.com/store/apps/details?id=${Constants.PACKAGE_NAME}")
    }
}

fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    else -> null
}

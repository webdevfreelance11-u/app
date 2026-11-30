package com.socialmediaseo.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.socialmediaseo.app.util.Constants

private val LightColors = lightColorScheme(
    primary = Purple40,
    onPrimary = Color.White,
    primaryContainer = Purple80,
    onPrimaryContainer = PurpleGrey40,
    secondary = Teal40,
    secondaryContainer = Teal80,
    error = Red40
)

private val DarkColors = darkColorScheme(
    primary = Purple80,
    onPrimary = PurpleGrey40,
    primaryContainer = Purple40,
    onPrimaryContainer = Purple80,
    secondary = Teal80,
    secondaryContainer = Teal40,
    error = Pink40
)

/** Supports light, dark and system settings stored under the "theme" preferences key. */
@Composable
fun AppTheme(
    themeSetting: String = Constants.THEME_SYSTEM,
    content: @Composable () -> Unit
) {
    val darkTheme = when (themeSetting) {
        Constants.THEME_LIGHT -> false
        Constants.THEME_DARK -> true
        else -> isSystemInDarkTheme()
    }
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = AppTypography,
        content = content
    )
}

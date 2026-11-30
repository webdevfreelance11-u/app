package com.socialmediaseo.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.socialmediaseo.app.ui.navigation.AppNavHost
import com.socialmediaseo.app.ui.theme.AppTheme
import com.socialmediaseo.app.util.Constants

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val theme by ServiceLocator.settingsRepository.theme
                .collectAsStateWithLifecycle(initialValue = Constants.THEME_SYSTEM)
            AppTheme(themeSetting = theme) {
                AppNavHost()
            }
        }
    }
}

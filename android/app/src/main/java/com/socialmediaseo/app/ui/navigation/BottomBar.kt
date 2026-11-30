package com.socialmediaseo.app.ui.navigation

import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import androidx.navigation.NavController
import com.socialmediaseo.app.R

@Composable
fun BottomBar(navController: NavController, currentRoute: String?) {
    val items = listOf(
        NavItem(Screen.Generator, R.string.nav_generator, androidx.compose.material.icons.Icons.Filled.Home),
        NavItem(Screen.Mixer, R.string.nav_mixer, androidx.compose.material.icons.Icons.Filled.List),
        NavItem(Screen.History, R.string.nav_history, androidx.compose.material.icons.Icons.Filled.History),
        NavItem(Screen.Favorites, R.string.nav_favorites, androidx.compose.material.icons.Icons.Filled.Favorite),
        NavItem(Screen.Settings, R.string.nav_settings, androidx.compose.material.icons.Icons.Filled.Settings)
    )

    NavigationBar {
        items.forEach { item ->
            NavigationBarItem(
                selected = currentRoute == item.screen.route,
                onClick = {
                    navController.navigate(item.screen.route) {
                        popUpTo(Screen.Generator.route) { saveState = true }
                        launchSingleTop = true
                        restoreState = true
                    }
                },
                icon = { Icon(item.icon, contentDescription = null) },
                label = { Text(stringResource(item.labelRes)) },
                alwaysShowLabel = true
            )
        }
    }
}

private data class NavItem(
    val screen: Screen,
    val labelRes: Int,
    val icon: androidx.compose.ui.graphics.vector.ImageVector
)

package com.socialmediaseo.app.ui.navigation

/** Compose routes. Results carries the Room id so edits stay tied to the saved JSON payload. */
sealed class Screen(val route: String) {
    object Generator : Screen("generator")
    object Mixer : Screen("mixer")
    object History : Screen("history")
    object Favorites : Screen("favorites")
    object Settings : Screen("settings")

    object Results : Screen("results/{resultId}") {
        const val ARG_RESULT_ID = "resultId"
        fun route(resultId: String): String = "results/$resultId"
    }
}

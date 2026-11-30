package com.socialmediaseo.app.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.socialmediaseo.app.ServiceLocator
import com.socialmediaseo.app.ui.screens.FavoritesScreen
import com.socialmediaseo.app.ui.screens.GeneratorScreen
import com.socialmediaseo.app.ui.screens.HistoryScreen
import com.socialmediaseo.app.ui.screens.MixerScreen
import com.socialmediaseo.app.ui.screens.ResultsScreen
import com.socialmediaseo.app.ui.screens.SettingsScreen
import com.socialmediaseo.app.ui.viewmodel.FavoritesViewModel
import com.socialmediaseo.app.ui.viewmodel.GeneratorViewModel
import com.socialmediaseo.app.ui.viewmodel.HistoryViewModel
import com.socialmediaseo.app.ui.viewmodel.MixerViewModel
import com.socialmediaseo.app.ui.viewmodel.ResultsViewModel
import com.socialmediaseo.app.ui.viewmodel.SettingsViewModel

@Composable
fun AppNavHost(modifier: Modifier = Modifier) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()

    Scaffold(
        modifier = modifier,
        bottomBar = { BottomBar(navController, backStackEntry?.destination?.route) }
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = Screen.Generator.route,
            modifier = Modifier.padding(padding)
        ) {
            composable(Screen.Generator.route) {
                val viewModel: GeneratorViewModel = viewModel(
                    factory = ServiceLocator.factory {
                        GeneratorViewModel(
                            ServiceLocator.settingsRepository,
                            ServiceLocator.generatorRepository,
                            ServiceLocator.adRepository
                        )
                    }
                )
                GeneratorScreen(viewModel, onOpenResult = { navController.navigate(Screen.Results.route(it)) })
            }

            composable(
                route = Screen.Results.route,
                arguments = listOf(navArgument(Screen.Results.ARG_RESULT_ID) { type = NavType.StringType })
            ) { entry ->
                val resultId = entry.arguments?.getString(Screen.Results.ARG_RESULT_ID).orEmpty()
                val viewModel: ResultsViewModel = viewModel(
                    factory = ServiceLocator.factory { ResultsViewModel(resultId, ServiceLocator.generatorRepository) }
                )
                ResultsScreen(
                    viewModel = viewModel,
                    onNavigateResult = { navController.navigate(Screen.Results.route(it)) },
                    onBack = { navController.popBackStack() }
                )
            }

            composable(Screen.History.route) {
                val viewModel: HistoryViewModel = viewModel(
                    factory = ServiceLocator.factory { HistoryViewModel(ServiceLocator.generatorRepository) }
                )
                HistoryScreen(viewModel, onOpenResult = { navController.navigate(Screen.Results.route(it)) })
            }

            composable(Screen.Favorites.route) {
                val viewModel: FavoritesViewModel = viewModel(
                    factory = ServiceLocator.factory { FavoritesViewModel(ServiceLocator.generatorRepository) }
                )
                FavoritesScreen(viewModel, onOpenResult = { navController.navigate(Screen.Results.route(it)) })
            }

            composable(Screen.Mixer.route) {
                val viewModel: MixerViewModel = viewModel(
                    factory = ServiceLocator.factory { MixerViewModel(ServiceLocator.generatorRepository) }
                )
                MixerScreen(viewModel)
            }

            composable(Screen.Settings.route) {
                val viewModel: SettingsViewModel = viewModel(
                    factory = ServiceLocator.factory {
                        SettingsViewModel(
                            ServiceLocator.settingsRepository,
                            ServiceLocator.authRepository,
                            ServiceLocator.purchaseRepository,
                            ServiceLocator.generatorRepository
                        )
                    }
                )
                SettingsScreen(viewModel)
            }
        }
    }
}

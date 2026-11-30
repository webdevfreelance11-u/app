package com.socialmediaseo.app.ui.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.socialmediaseo.app.ui.viewmodel.FavoritesViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FavoritesScreen(
    viewModel: FavoritesViewModel,
    onOpenResult: (String) -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {
        viewModel.events.collect { event ->
            if (event is FavoritesViewModel.Event.Navigate) onOpenResult(event.resultId)
        }
    }

    Scaffold(topBar = { TopAppBar(title = { Text("Favorites") }) }) { padding ->
        if (state.items.isEmpty()) {
            Box(Modifier.padding(padding).fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No favorites yet. Tap the star on a result to save it here.")
            }
        } else {
            LazyColumn(modifier = Modifier.padding(padding)) {
                items(state.items, key = { it.result.id }) { item ->
                    GenerationRow(
                        result = item.result,
                        favorite = true,
                        onOpen = { onOpenResult(item.result.id) },
                        onToggleFavorite = { viewModel.unfavorite(item.result.id) }
                    )
                }
            }
        }
    }
}

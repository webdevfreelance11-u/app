package com.socialmediaseo.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.socialmediaseo.app.ui.components.CopyButton
import com.socialmediaseo.app.ui.components.LabeledTextField
import com.socialmediaseo.app.ui.components.SectionCard
import com.socialmediaseo.app.ui.viewmodel.MixerViewModel
import com.socialmediaseo.app.util.shareText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MixerScreen(viewModel: MixerViewModel) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current

    Scaffold(topBar = { TopAppBar(title = { Text("Hashtag mixer") }) }) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
        ) {
            LabeledTextField(
                label = "Your tags (comma or space separated)",
                value = state.input,
                onValueChange = viewModel::setInput,
                maxLines = 4
            )

            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Switch(
                    checked = state.includeSaved,
                    onCheckedChange = viewModel::setIncludeSaved
                )
                Text(
                    "Include saved tags (${state.savedCount} available)",
                    modifier = Modifier.padding(start = 8.dp)
                )
            }

            Text(
                "Tags to mix: ${state.count}",
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
            )
            Slider(
                value = state.count.toFloat(),
                onValueChange = { viewModel.setCount(it.toInt()) },
                valueRange = 1f..30f,
                steps = 29,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp)
            )

            SectionCard(title = "High reach") {
                Text(state.mixed.highReach.joinToString(", ").ifBlank { "No tags in this bucket" })
            }
            SectionCard(title = "Medium") {
                Text(state.mixed.medium.joinToString(", ").ifBlank { "No tags in this bucket" })
            }
            SectionCard(title = "Niche") {
                Text(state.mixed.niche.joinToString(", ").ifBlank { "No tags in this bucket" })
            }

            SectionCard(title = "Mixed set") {
                Text(state.mixed.tagString.ifBlank { "Add some tags to start mixing." })
                Row {
                    CopyButton(state.mixed.tagString, "Mixed hashtags")
                    Spacer(Modifier.width(8.dp))
                    Button(onClick = { context.shareText(state.mixed.tagString) }) {
                        Text("Share")
                    }
                }
            }

            Text(
                "Local only: duplicates and banned/spammy tags are removed before mixing.",
                style = androidx.compose.material3.MaterialTheme.typography.bodySmall,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
            )
        }
    }
}

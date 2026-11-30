package com.socialmediaseo.app.ui.screens

import android.widget.Toast
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.socialmediaseo.app.ui.components.CopyButton
import com.socialmediaseo.app.ui.components.SectionCard
import com.socialmediaseo.app.ui.viewmodel.ResultsViewModel
import com.socialmediaseo.app.util.copyToClipboard
import com.socialmediaseo.app.util.shareText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ResultsScreen(
    viewModel: ResultsViewModel,
    onNavigateResult: (String) -> Unit,
    onBack: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current

    LaunchedEffect(Unit) {
        viewModel.events.collect { event ->
            when (event) {
                is ResultsViewModel.Event.Navigate -> onNavigateResult(event.resultId)
                is ResultsViewModel.Event.Message ->
                    Toast.makeText(context, event.text, Toast.LENGTH_SHORT).show()
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Generated result") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(onClick = { viewModel.toggleFavorite() }) {
                        Icon(
                            imageVector = if (state.isFavorite) Icons.Filled.Star else Icons.Filled.StarBorder,
                            contentDescription = "Toggle favorite"
                        )
                    }
                }
            )
        }
    ) { padding ->
        val result = state.result
        if (result == null) {
            Box(Modifier.padding(padding).fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(state.notice ?: "Loading result…")
            }
            return@Scaffold
        }

        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(onClick = { context.copyToClipboard("Social media SEO result", viewModel.copyAllText()) }) {
                    Text("Copy all")
                }
                OutlinedButton(onClick = { viewModel.regenerate() }) { Text("Regenerate") }
                OutlinedButton(onClick = { context.shareText(viewModel.shareText()) }) { Text("Share") }
            }

            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(onClick = { viewModel.saveEdits() }) { Text("Save edits") }
                Text(
                    "Source: ${result.meta.source}",
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.align(Alignment.CenterVertically)
                )
            }

            if (result.meta.truncated.isNotEmpty()) {
                Text(
                    "Shortened to fit platform limits: ${result.meta.truncated.joinToString(", ")}",
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
                )
            }

            SectionCard(title = "Title suggestions") {
                state.titles.forEachIndexed { index, title ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = title,
                            onValueChange = { viewModel.updateTitle(index, it) },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        CopyButton(title, "Title ${index + 1}")
                    }
                    Text(
                        "${title.length} / ${result.meta.limits.title}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }

            SectionCard(title = if (result.meta.tagStyle == "comma") "Tags" else "Hashtags") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = state.tagString,
                        onValueChange = viewModel::updateTagString,
                        modifier = Modifier.weight(1f),
                        label = { Text("tagString") },
                        maxLines = 4
                    )
                    CopyButton(state.tagString, "Tags")
                }
                Text(
                    "${state.tagString.length} / ${result.meta.limits.tagsChars} characters",
                    style = MaterialTheme.typography.bodySmall
                )
            }

            SectionCard(title = "Keywords") {
                KeywordEditor("Primary", state.keywords.primary) { index, value ->
                    viewModel.updateKeyword("primary", index, value)
                }
                KeywordEditor("Secondary", state.keywords.secondary) { index, value ->
                    viewModel.updateKeyword("secondary", index, value)
                }
                KeywordEditor("Long-tail", state.keywords.longTail) { index, value ->
                    viewModel.updateKeyword("longTail", index, value)
                }
                CopyButton(viewModel.copyAllKeywords(), "Keywords")
            }

            SectionCard(title = "Description / caption") {
                OutlinedTextField(
                    value = state.description,
                    onValueChange = viewModel::updateDescription,
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 4,
                    maxLines = 10
                )
                val overLimit = state.description.length > result.meta.limits.description
                Text(
                    "${state.description.length} / ${result.meta.limits.description} characters" +
                        if (overLimit) " — over platform limit" else "",
                    color = if (overLimit) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodySmall
                )
                Text(
                    "Server counts: title ${result.meta.charCount.title} · description ${result.meta.charCount.description} · tags ${result.meta.charCount.tags}",
                    style = MaterialTheme.typography.bodySmall
                )
                CopyButton(state.description, "Description")
            }

            if (state.hook.isNotBlank()) {
                SectionCard(title = "Hook") {
                    OutlinedTextField(
                        value = state.hook,
                        onValueChange = viewModel::updateHook,
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 4
                    )
                    CopyButton(state.hook, "Hook")
                }
            }

            if (state.cta.isNotBlank()) {
                SectionCard(title = "Call to action") {
                    OutlinedTextField(
                        value = state.cta,
                        onValueChange = viewModel::updateCta,
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 3
                    )
                    CopyButton(state.cta, "CTA")
                }
            }

            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun KeywordEditor(
    label: String,
    values: List<String>,
    onValueChange: (Int, String) -> Unit
) {
    Text(label, style = MaterialTheme.typography.titleSmall)
    values.forEachIndexed { index, value ->
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = value,
                onValueChange = { onValueChange(index, it) },
                modifier = Modifier.weight(1f),
                singleLine = true
            )
            CopyButton(value, label)
        }
    }
}

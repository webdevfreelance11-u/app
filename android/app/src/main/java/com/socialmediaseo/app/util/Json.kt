package com.socialmediaseo.app.util

import kotlinx.serialization.json.Json

/** Single JSON configuration for the API contract and Room payload storage. */
val appJson: Json = Json {
    ignoreUnknownKeys = true
    coerceInputValues = true
    isLenient = true
    encodeDefaults = true
    explicitNulls = false
}

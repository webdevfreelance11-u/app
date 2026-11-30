package com.socialmediaseo.app.data.local

import androidx.room.TypeConverter
import com.socialmediaseo.app.data.remote.GenerationResult
import com.socialmediaseo.app.util.appJson
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import java.util.Calendar
import java.util.TimeZone

/** Room persists the exact GenerationResult JSON in generation_entity.payload. */
class Converters {
    @TypeConverter
    fun resultToJson(value: GenerationResult): String = appJson.encodeToString(value)

    @TypeConverter
    fun jsonToResult(value: String): GenerationResult = appJson.decodeFromString(value)
}

fun GenerationEntity.toResult(): GenerationResult = appJson.decodeFromString(payload)

fun GenerationResult.toEntity(favorite: Boolean): GenerationEntity = GenerationEntity(
    id = id,
    payload = appJson.encodeToString(this),
    createdAt = isoToMillis(createdAt),
    favorite = favorite
)

internal fun isoToMillis(iso: String): Long = try {
    val dateParts = iso.substring(0, 10).split("-").map { it.toInt() }
    val timePart = iso.substring(11, minOf(19, iso.length))
    val timeParts = timePart.split(":")
    val millis = if (timeParts.size == 3) {
        val fraction = timeParts[2].substringAfter('.', "0").padEnd(3, '0').take(3).toIntOrNull() ?: 0
        fraction.toLong()
    } else 0L
    val calendar = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
        set(dateParts[0], dateParts[1] - 1, dateParts[2],
            timeParts[0].toIntOrNull() ?: 0,
            timeParts[1].toIntOrNull() ?: 0,
            timeParts[2].substringBefore('.').toIntOrNull() ?: 0)
    }
    calendar.timeInMillis + millis
} catch (e: Exception) {
    System.currentTimeMillis()
}

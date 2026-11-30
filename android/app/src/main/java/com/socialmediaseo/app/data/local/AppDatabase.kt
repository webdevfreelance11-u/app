package com.socialmediaseo.app.data.local

import android.content.Context
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverters
import androidx.room.Upsert
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "generation_entity")
data class GenerationEntity(
    @PrimaryKey val id: String,
    val payload: String,
    @ColumnInfo(name = "created_at") val createdAt: Long,
    val favorite: Boolean
)

@Dao
interface GenerationDao {
    @Query("SELECT * FROM generation_entity ORDER BY created_at DESC")
    fun observeAll(): Flow<List<GenerationEntity>>

    @Query("SELECT * FROM generation_entity WHERE favorite = 1 ORDER BY created_at DESC")
    fun observeFavorites(): Flow<List<GenerationEntity>>

    @Query("SELECT * FROM generation_entity WHERE id = :id LIMIT 1")
    suspend fun get(id: String): GenerationEntity?

    @Upsert
    suspend fun upsert(entity: GenerationEntity)

    @Query("UPDATE generation_entity SET favorite = :favorite WHERE id = :id")
    suspend fun setFavorite(id: String, favorite: Boolean)

    @Query("DELETE FROM generation_entity WHERE id = :id")
    suspend fun delete(id: String)

    @Query("DELETE FROM generation_entity")
    suspend fun clear()
}

@Database(entities = [GenerationEntity::class], version = 2, exportSchema = false)
@TypeConverters(Converters::class)
abstract class AppDatabase : RoomDatabase() {
    abstract fun generationDao(): GenerationDao

    companion object {
        val MIGRATION_1_2 = object : androidx.room.migration.Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE generation_entity ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0")
            }
        }

        fun build(context: Context): AppDatabase = Room.databaseBuilder(
            context.applicationContext,
            AppDatabase::class.java,
            "social_media_seo.db"
        ).addMigrations(MIGRATION_1_2).build()
    }
}

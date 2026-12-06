package com.imono.bashacare.data.local

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class SavedMistri(
    val name: String,
    val phone: String,
    val category: String,
    val lastUsedAt: Long = System.currentTimeMillis()
)

object MistriBookStore {
    private val memoryCache = mutableMapOf<String, List<SavedMistri>>()

    fun getSavedMistris(context: Context, buildingId: String): List<SavedMistri> {
        if (buildingId.isBlank()) return emptyList()
        memoryCache[buildingId]?.let { return it }
        val prefs = context.getSharedPreferences("bashacare_mistri_book", Context.MODE_PRIVATE)
        val jsonStr = prefs.getString("mistris_$buildingId", null) ?: return emptyList()
        return try {
            val jsonArray = JSONArray(jsonStr)
            val list = mutableListOf<SavedMistri>()
            for (i in 0 until jsonArray.length()) {
                val obj = jsonArray.getJSONObject(i)
                list.add(
                    SavedMistri(
                        name = obj.optString("name"),
                        phone = obj.optString("phone"),
                        category = obj.optString("category"),
                        lastUsedAt = obj.optLong("lastUsedAt", System.currentTimeMillis())
                    )
                )
            }
            val sorted = list.sortedByDescending { it.lastUsedAt }
            memoryCache[buildingId] = sorted
            sorted
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveOrUpdateMistri(context: Context, buildingId: String, name: String, phone: String, category: String) {
        val cleanName = name.trim()
        val cleanPhone = phone.trim()
        if (buildingId.isBlank() || cleanName.isBlank() || cleanPhone.isBlank()) return

        val current = getSavedMistris(context, buildingId).toMutableList()
        current.removeAll { it.phone == cleanPhone || it.name.equals(cleanName, ignoreCase = true) }
        current.add(0, SavedMistri(cleanName, cleanPhone, category, System.currentTimeMillis()))

        val taken = current.take(30)
        memoryCache[buildingId] = taken

        val jsonArray = JSONArray()
        taken.forEach { m ->
            val obj = JSONObject().apply {
                put("name", m.name)
                put("phone", m.phone)
                put("category", m.category)
                put("lastUsedAt", m.lastUsedAt)
            }
            jsonArray.put(obj)
        }

        val prefs = context.getSharedPreferences("bashacare_mistri_book", Context.MODE_PRIVATE)
        prefs.edit().putString("mistris_$buildingId", jsonArray.toString()).apply()
    }

    fun removeMistri(context: Context, buildingId: String, phone: String) {
        val cleanPhone = phone.trim()
        if (buildingId.isBlank() || cleanPhone.isBlank()) return

        val current = getSavedMistris(context, buildingId).toMutableList()
        current.removeAll { it.phone == cleanPhone }
        memoryCache[buildingId] = current

        val jsonArray = JSONArray()
        current.forEach { m ->
            val obj = JSONObject().apply {
                put("name", m.name)
                put("phone", m.phone)
                put("category", m.category)
                put("lastUsedAt", m.lastUsedAt)
            }
            jsonArray.put(obj)
        }

        val prefs = context.getSharedPreferences("bashacare_mistri_book", Context.MODE_PRIVATE)
        prefs.edit().putString("mistris_$buildingId", jsonArray.toString()).apply()
    }
}

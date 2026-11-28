package com.imono.bashacare.ui.i18n

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

enum class Language(val code: String, val label: String) {
    EN("en", "English"),
    BN("bn", "বাংলা")
}

object AppLanguageState {
    var currentLanguage by mutableStateOf(Language.EN)

    fun toggle() {
        currentLanguage = if (currentLanguage == Language.EN) Language.BN else Language.EN
    }
}

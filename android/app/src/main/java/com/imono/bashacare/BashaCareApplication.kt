package com.imono.bashacare

import android.app.Application
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.util.FirebaseEmulatorConfig

class BashaCareApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        AppThemeState.init(this)
        FirebaseEmulatorConfig.init()
    }
}

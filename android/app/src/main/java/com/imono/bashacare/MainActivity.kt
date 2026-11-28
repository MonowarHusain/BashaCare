package com.imono.bashacare

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.imono.bashacare.ui.components.AppTopBar
import com.imono.bashacare.ui.screens.CompleteJobScreen
import com.imono.bashacare.ui.screens.CreateTicketScreen
import com.imono.bashacare.ui.screens.LogProxyTicketScreen
import com.imono.bashacare.ui.screens.LoginScreen
import com.imono.bashacare.ui.screens.ManagerHomeScreen
import com.imono.bashacare.ui.screens.OnboardingScreen
import com.imono.bashacare.ui.screens.PendingApprovalScreen
import com.imono.bashacare.ui.screens.ReceiptScreen
import com.imono.bashacare.ui.screens.RegisterScreen
import com.imono.bashacare.ui.screens.ResidentHomeScreen
import com.imono.bashacare.ui.screens.TicketDetailResidentScreen
import com.imono.bashacare.ui.screens.VerifyEmailScreen
import com.imono.bashacare.ui.theme.BashaCareTheme
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.ui.viewmodel.RoleViewMode

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            BashaCareTheme {
                BashaCareMainApp()
            }
        }
    }
}

@Composable
fun BashaCareMainApp(
    viewModel: MainViewModel = viewModel()
) {
    val navController = rememberNavController()

    val firebaseUser by viewModel.firebaseUser.collectAsState()
    val userDoc by viewModel.userDoc.collectAsState()
    val activeBuilding by viewModel.activeBuilding.collectAsState()
    val pendingSyncCount by viewModel.pendingSyncCount.collectAsState()
    val roleViewMode by viewModel.roleViewMode.collectAsState()

    // Determine initial route based on Auth and Membership State
    val startDestination = when {
        firebaseUser == null -> "login"
        !firebaseUser!!.isEmailVerified && firebaseUser?.providerData?.any { it.providerId == "google.com" } != true -> "verify_email"
        userDoc == null -> "loading"
        userDoc!!.memberships.isEmpty() -> "onboarding"
        else -> {
            val bId = userDoc!!.activeBuildingId
            val m = userDoc!!.memberships[bId]
            when {
                bId.isEmpty() || m == null -> "onboarding"
                m.status == "pending" -> "pending_approval"
                roleViewMode == RoleViewMode.MANAGER && (m.role == "admin" || m.role == "manager") -> "manager_home"
                else -> "resident_home"
            }
        }
    }

    Scaffold(
        topBar = {
            if (firebaseUser != null) {
                AppTopBar(
                    user = userDoc,
                    activeBuilding = activeBuilding,
                    pendingSyncCount = pendingSyncCount,
                    roleViewMode = roleViewMode,
                    onToggleRole = { viewModel.toggleRoleViewMode() },
                    onSwitchBuilding = { bId -> viewModel.setActiveBuilding(bId) },
                    onSignOut = { viewModel.signOut() },
                    onManualSync = { viewModel.triggerManualSync() }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (startDestination == "loading") {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                NavHost(
                    navController = navController,
                    startDestination = startDestination
                ) {
                    composable("login") {
                        LoginScreen(
                            viewModel = viewModel,
                            onNavigateToRegister = { navController.navigate("register") },
                            onLoginSuccess = { }
                        )
                    }
                    composable("register") {
                        RegisterScreen(
                            viewModel = viewModel,
                            onNavigateToLogin = { navController.navigate("login") },
                            onRegisterSuccess = { navController.navigate("verify_email") }
                        )
                    }
                    composable("verify_email") {
                        VerifyEmailScreen(
                            viewModel = viewModel,
                            onVerified = { navController.navigate("onboarding") }
                        )
                    }
                    composable("onboarding") {
                        OnboardingScreen(
                            viewModel = viewModel,
                            onOnboardingComplete = { }
                        )
                    }
                    composable("pending_approval") {
                        PendingApprovalScreen(
                            viewModel = viewModel,
                            onSwitchBuilding = { navController.navigate("onboarding") }
                        )
                    }
                    composable("resident_home") {
                        ResidentHomeScreen(
                            viewModel = viewModel,
                            onCreateTicketClick = { navController.navigate("create_ticket") },
                            onTicketClick = { ticketId -> navController.navigate("ticket_detail/$ticketId") }
                        )
                    }
                    composable("create_ticket") {
                        CreateTicketScreen(
                            viewModel = viewModel,
                            onTicketCreated = { navController.popBackStack() }
                        )
                    }
                    composable(
                        route = "ticket_detail/{ticketId}",
                        arguments = listOf(navArgument("ticketId") { type = NavType.StringType })
                    ) { backStackEntry ->
                        val ticketId = backStackEntry.arguments?.getString("ticketId") ?: ""
                        TicketDetailResidentScreen(
                            ticketId = ticketId,
                            viewModel = viewModel,
                            onOpenReceipt = { id -> navController.navigate("receipt/$id") }
                        )
                    }
                    composable("manager_home") {
                        ManagerHomeScreen(
                            viewModel = viewModel,
                            onLogProxyTicketClick = { navController.navigate("log_proxy_ticket") },
                            onCompleteJobClick = { ticketId -> navController.navigate("complete_job/$ticketId") }
                        )
                    }
                    composable("log_proxy_ticket") {
                        LogProxyTicketScreen(
                            viewModel = viewModel,
                            onTicketCreated = { navController.popBackStack() }
                        )
                    }
                    composable(
                        route = "complete_job/{ticketId}",
                        arguments = listOf(navArgument("ticketId") { type = NavType.StringType })
                    ) { backStackEntry ->
                        val ticketId = backStackEntry.arguments?.getString("ticketId") ?: ""
                        CompleteJobScreen(
                            ticketId = ticketId,
                            viewModel = viewModel,
                            onCompleteSuccess = { navController.popBackStack() }
                        )
                    }
                    composable(
                        route = "receipt/{ticketId}",
                        arguments = listOf(navArgument("ticketId") { type = NavType.StringType })
                    ) { backStackEntry ->
                        val ticketId = backStackEntry.arguments?.getString("ticketId") ?: ""
                        ReceiptScreen(
                            ticketId = ticketId,
                            viewModel = viewModel
                        )
                    }
                }
            }
        }
    }
}

package com.imono.bashacare

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.imono.bashacare.ui.screens.ResidentTileHubScreen
import com.imono.bashacare.ui.screens.ResidentRepairsScreen
import com.imono.bashacare.ui.screens.NoticesScreen
import com.imono.bashacare.ui.screens.CreateTicketScreen
import com.imono.bashacare.ui.screens.TicketDetailResidentScreen
import com.imono.bashacare.ui.screens.*
import com.imono.bashacare.ui.theme.AppThemeState
import com.imono.bashacare.ui.theme.BashaCareTheme
import com.imono.bashacare.ui.viewmodel.MainViewModel
import com.imono.bashacare.ui.viewmodel.RoleViewMode

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AppThemeState.init(applicationContext)
        enableEdgeToEdge()
        setContent {
            val viewModel: MainViewModel = viewModel()
            val textScaleLevel by viewModel.textScaleLevel.collectAsState()
            val easyModeEnabled by viewModel.easyModeEnabled.collectAsState()

            BashaCareTheme(
                textScaleLevel = textScaleLevel,
                easyMode = easyModeEnabled
            ) {
                BashaCareMainApp(viewModel = viewModel)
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
    val roleViewMode by viewModel.roleViewMode.collectAsState()
    val syncError by viewModel.syncError.collectAsState()

    // Determine initial route based on Auth and Membership State
    val isVerified = firebaseUser?.isEmailVerified == true ||
            firebaseUser?.providerData?.any { it.providerId == "google.com" } == true ||
            firebaseUser?.email?.lowercase()?.endsWith("@bashacare.demo") == true ||
            (BuildConfig.USE_EMULATOR && firebaseUser?.email?.lowercase()?.endsWith("@bashacare.test") == true)



    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner, firebaseUser?.uid, userDoc) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME && firebaseUser != null) {
                viewModel.checkActivePaymentSession()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    LaunchedEffect(firebaseUser?.uid, userDoc) {
        if (firebaseUser != null) {
            viewModel.checkActivePaymentSession()
        }
    }

    LaunchedEffect(firebaseUser?.uid, isVerified, userDoc, roleViewMode) {
        if (firebaseUser == null) {
            val currentRoute = navController.currentDestination?.route
            if (currentRoute != null && currentRoute != "login" && currentRoute != "register") {
                navController.navigate("login") { popUpTo(0) { inclusive = true } }
            }
            return@LaunchedEffect
        }
        if (!isVerified) {
            val currentRoute = navController.currentDestination?.route
            if (currentRoute != "verify_email") {
                navController.navigate("verify_email") { popUpTo(0) { inclusive = true } }
            }
            return@LaunchedEffect
        }
        val u = userDoc ?: return@LaunchedEffect
        if (u.mustChangePassword) {
            val currentRoute = navController.currentDestination?.route
            if (currentRoute != "complete_profile") {
                navController.navigate("complete_profile") { popUpTo(0) { inclusive = true } }
            }
            return@LaunchedEffect
        }

        val bId = viewModel.resolveActiveBuildingId(u)
        val m = u.memberships[bId]
        val targetRoute = when {
            u.memberships.isEmpty() || bId.isEmpty() || m == null -> "onboarding"
            m.status.lowercase() != "approved" -> "pending_approval"
            m.isPureManagerRole() -> "manager_home"
            m.isAdminRole() -> if (m.hasResidentialFlat() && roleViewMode == RoleViewMode.RESIDENT) "resident_home" else "manager_home"
            else -> "resident_home"
        }

        val currentRoute = navController.currentDestination?.route
        if (currentRoute == null || currentRoute == "login" || currentRoute == "verify_email") {
            navController.navigate(targetRoute) {
                popUpTo(0) { inclusive = true }
            }
        }
    }

    LaunchedEffect(roleViewMode) {
        val currentRoute = navController.currentDestination?.route
        if (currentRoute == "resident_home" || currentRoute == "manager_home") {
            val targetRoute = if (roleViewMode == RoleViewMode.MANAGER) "manager_home" else "resident_home"
            if (currentRoute != targetRoute) {
                navController.navigate(targetRoute) {
                    popUpTo(0) { inclusive = true }
                }
            }
        }
    }

    fun navigateToTab(tabIndex: Int) {
        val bId = viewModel.resolveActiveBuildingId(userDoc)
        val m = userDoc?.memberships?.get(bId)
        val isManager = m?.isPureManagerRole() == true || (m?.isAdminRole() == true && roleViewMode == RoleViewMode.MANAGER)

        val homeRoute = if (isManager) "manager_home" else "resident_home"
        val repairsRoute = if (isManager) "manager_repairs" else "resident_repairs"

        val targetRoute = when (tabIndex) {
            0 -> homeRoute
            1 -> "bills_ledger"
            2 -> repairsRoute
            3 -> "notices"
            4 -> "feedback_list"
            else -> homeRoute
        }

        viewModel.navigateWithFeedback {
            val currentRoute = navController.currentDestination?.route
            if (currentRoute != targetRoute) {
                navController.navigate(targetRoute) {
                    popUpTo(navController.graph.findStartDestination().id) {
                        saveState = true
                    }
                    launchSingleTop = true
                    restoreState = true
                }
            }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        syncError?.let { errMsg ->
            Surface(
                color = Color(0xFFB91C1C),
                contentColor = Color.White,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Warning, contentDescription = null, tint = Color.White)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Sync Error: $errMsg",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color.White
                        )
                    }
                    IconButton(onClick = { viewModel.clearSyncError() }) {
                        Icon(Icons.Default.Close, contentDescription = "Dismiss", tint = Color.White)
                    }
                }
            }
        }

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
        val activeAdminSubScreen by viewModel.activeAdminSubScreen.collectAsState()
        when (activeAdminSubScreen) {
            com.imono.bashacare.ui.viewmodel.AdminSubScreen.ResidentsDirectory -> {
                com.imono.bashacare.ui.screens.ResidentsDirectoryScreen(
                    viewModel = viewModel,
                    onBack = { viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.None) }
                )
            }
            com.imono.bashacare.ui.viewmodel.AdminSubScreen.BuildingSettings -> {
                com.imono.bashacare.ui.screens.BuildingSettingsScreen(
                    viewModel = viewModel,
                    onBack = { viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.None) }
                )
            }
            else -> {
                NavHost(
                    navController = navController,
                    startDestination = "login"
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
                composable("complete_profile") {
                    CompleteProfileScreen(
                        viewModel = viewModel,
                        onProfileCompleted = {
                            val bId = viewModel.resolveActiveBuildingId(userDoc)
                            val m = userDoc?.memberships?.get(bId)
                            val targetRoute = when {
                                bId.isEmpty() || m == null -> "onboarding"
                                m.status.lowercase() != "approved" -> "pending_approval"
                                m.isPureManagerRole() -> "manager_home"
                                m.isAdminRole() -> if (m.hasResidentialFlat() && roleViewMode == RoleViewMode.RESIDENT) "resident_home" else "manager_home"
                                else -> "resident_home"
                            }
                            navController.navigate(targetRoute) {
                                popUpTo(0) { inclusive = true }
                            }
                        }
                    )
                }
                composable("pending_approval") {
                    PendingApprovalScreen(
                        viewModel = viewModel,
                        onSwitchBuilding = { navController.navigate("onboarding") }
                    )
                }
                composable("resident_home") {
                    val effectiveRole by viewModel.effectiveRole.collectAsState()
                    if (effectiveRole == "admin") {
                        com.imono.bashacare.ui.screens.AdminFusedHomeScreen(
                            viewModel = viewModel,
                            onNavigateToCreateTicket = { navController.navigate("create_ticket") },
                            onNavigateToUnverifiedReceipts = {
                                viewModel.setTicketInitialFilter("Unverified Receipts")
                                navigateToTab(2)
                            },
                            onNavigateToResidentsDirectory = {
                                viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.ResidentsDirectory)
                            },
                            onNavigateToBuildingSettings = {
                                viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.BuildingSettings)
                            },
                            onNavigateToBillsLedger = { navigateToTab(1) },
                            onNavigateToRepairs = { navigateToTab(2) },
                            onNavigateToTicketDetail = { ticketId -> navController.navigate("ticket_detail/$ticketId") },
                            onNavigateToNotices = { navController.navigate("notices") },
                            onNavigateToOperations = { navController.navigate("operations") },
                            onNavigateToFeedback = { navController.navigate("feedback_list") },
                            onNavigateToTab = { tab -> navigateToTab(tab) }
                        )
                    } else if (effectiveRole == "manager") {
                        ManagerTileHubScreen(
                            viewModel = viewModel,
                            onNavigateToManagerRepairs = { navigateToTab(2) },
                            onNavigateToMemberRequests = { navController.navigate("member_requests") },
                            onNavigateToNotices = { navController.navigate("notices") },
                            onNavigateToLogProxyJob = { navController.navigate("log_proxy_ticket") },
                            onNavigateToBillsLedger = { navigateToTab(1) },
                            onNavigateToBilling = { navController.navigate("service_billing") },
                            onNavigateToOperations = { navController.navigate("operations") },
                            onNavigateToSettings = { navigateToTab(4) },
                            onNavigateToFeedback = { navController.navigate("feedback_list") },
                            onNavigateToTab = { tab -> navigateToTab(tab) }
                        )
                    } else {
                        ResidentTileHubScreen(
                            viewModel = viewModel,
                            onNavigateToCreateTicket = { navController.navigate("create_ticket") },
                            onNavigateToRepairs = { navigateToTab(2) },
                            onNavigateToNotices = { navController.navigate("notices") },
                            onNavigateToBillsLedger = { navigateToTab(1) },
                            onNavigateToBilling = { navController.navigate("service_billing") },
                            onNavigateToOperations = { navController.navigate("operations") },
                            onNavigateToSettings = { navigateToTab(4) },
                            onNavigateToFeedback = { navController.navigate("feedback_list") },
                            onNavigateToTab = { tab -> navigateToTab(tab) }
                        )
                    }
                }
                composable("manager_home") {
                    val effectiveRole by viewModel.effectiveRole.collectAsState()
                    if (effectiveRole == "admin") {
                        com.imono.bashacare.ui.screens.AdminFusedHomeScreen(
                            viewModel = viewModel,
                            onNavigateToCreateTicket = { navController.navigate("create_ticket") },
                            onNavigateToUnverifiedReceipts = {
                                viewModel.setTicketInitialFilter("Unverified Receipts")
                                navigateToTab(2)
                            },
                            onNavigateToResidentsDirectory = {
                                viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.ResidentsDirectory)
                            },
                            onNavigateToBuildingSettings = {
                                viewModel.navigateToAdminSubScreen(com.imono.bashacare.ui.viewmodel.AdminSubScreen.BuildingSettings)
                            },
                            onNavigateToBillsLedger = { navigateToTab(1) },
                            onNavigateToRepairs = { navigateToTab(2) },
                            onNavigateToTicketDetail = { ticketId -> navController.navigate("ticket_detail/$ticketId") },
                            onNavigateToNotices = { navController.navigate("notices") },
                            onNavigateToOperations = { navController.navigate("operations") },
                            onNavigateToFeedback = { navController.navigate("feedback_list") },
                            onNavigateToTab = { tab -> navigateToTab(tab) }
                        )
                    } else {
                        ManagerTileHubScreen(
                            viewModel = viewModel,
                            onNavigateToManagerRepairs = { navigateToTab(2) },
                            onNavigateToMemberRequests = { navController.navigate("member_requests") },
                            onNavigateToNotices = { navController.navigate("notices") },
                            onNavigateToLogProxyJob = { navController.navigate("log_proxy_ticket") },
                            onNavigateToBillsLedger = { navigateToTab(1) },
                            onNavigateToBilling = { navController.navigate("service_billing") },
                            onNavigateToOperations = { navController.navigate("operations") },
                            onNavigateToSettings = { navigateToTab(4) },
                            onNavigateToFeedback = { navController.navigate("feedback_list") },
                            onNavigateToTab = { tab -> navigateToTab(tab) }
                        )
                    }
                }
                composable("resident_repairs") {
                    ResidentRepairsScreen(
                        viewModel = viewModel,
                        onBackClick = { navigateToTab(0) },
                        onCreateTicketClick = { navController.navigate("create_ticket") },
                        onTicketClick = { ticketId -> navController.navigate("ticket_detail/$ticketId") },
                        onNavigateToTab = { tab -> navigateToTab(tab) }
                    )
                }
                composable("manager_repairs") {
                    ManagerRepairsScreen(
                        viewModel = viewModel,
                        onBackClick = { navigateToTab(0) },
                        onLogProxyTicketClick = { navController.navigate("log_proxy_ticket") },
                        onCompleteJobClick = { ticketId -> navController.navigate("complete_job/$ticketId") },
                        onNavigateToTab = { tab -> navigateToTab(tab) }
                    )
                }
                composable("member_requests") {
                    MemberRequestsScreen(
                        viewModel = viewModel,
                        onBackClick = { navController.popBackStack() }
                    )
                }
                composable("notices") {
                    NoticesScreen(
                        viewModel = viewModel,
                        onBackClick = { navController.popBackStack() }
                    )
                }
                composable("bills_ledger") {
                    com.imono.bashacare.ui.screens.BillsLedgerScreen(
                        viewModel = viewModel,
                        onBackClick = { navigateToTab(0) },
                        onOpenReceipt = { id -> navController.navigate("receipt/$id") },
                        onNavigateToBilling = { navController.navigate("service_billing") },
                        onNavigateToOperations = { navController.navigate("operations") },
                        onNavigateToNotices = { navController.navigate("notices") },
                        onNavigateToMembers = { navController.navigate("member_requests") },
                        onNavigateToTab = { tab -> navigateToTab(tab) }
                    )
                }
                composable("service_billing") {
                    com.imono.bashacare.ui.screens.ServiceBillingScreen(
                        viewModel = viewModel,
                        lang = com.imono.bashacare.ui.i18n.AppLanguageState.currentLanguage,
                        onBack = { navController.popBackStack() }
                    )
                }
                composable("operations") {
                    com.imono.bashacare.ui.screens.OperationsScreen(
                        viewModel = viewModel,
                        lang = com.imono.bashacare.ui.i18n.AppLanguageState.currentLanguage,
                        onBack = { navController.popBackStack() }
                    )
                }
                composable("settings") {
                    SettingsScreen(
                        viewModel = viewModel,
                        onBackClick = { navigateToTab(0) },
                        onNavigateToNotices = { navController.navigate("notices") },
                        onNavigateToMembers = { navController.navigate("member_requests") },
                        onNavigateToOperations = { navController.navigate("operations") },
                        onNavigateToTab = { tab -> navigateToTab(tab) }
                    )
                }
                composable("create_ticket") {
                    CreateTicketScreen(
                        viewModel = viewModel,
                        onBackClick = { navController.popBackStack() },
                        onTicketCreated = { createdId ->
                            navController.navigate("ticket_detail/$createdId") {
                                popUpTo("create_ticket") { inclusive = true }
                                launchSingleTop = true
                            }
                        }
                    )
                }
                composable("log_proxy_ticket") {
                    LogProxyTicketScreen(
                        viewModel = viewModel,
                        onBackClick = { navController.popBackStack() },
                        onTicketCreated = { createdId ->
                            navController.navigate("ticket_detail/$createdId") {
                                popUpTo("log_proxy_ticket") { inclusive = true }
                                launchSingleTop = true
                            }
                        }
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
                        onBackClick = { navController.popBackStack() },
                        onOpenReceipt = { id -> navController.navigate("receipt/$id") },
                        onCompleteJobClick = { id -> navController.navigate("complete_job/$id") },
                        onNavigateToChat = { threadId ->
                            viewModel.openFeedbackThread(threadId)
                            navController.navigate("messages")
                        }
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
                        onBackClick = { navController.popBackStack() },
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
                        viewModel = viewModel,
                        onBackClick = { navController.popBackStack() }
                    )
                }
                composable("feedback_list") {
                    com.imono.bashacare.ui.screens.FeedbackListScreen(
                        viewModel = viewModel,
                        onNavigateBack = { navController.popBackStack() },
                        onNavigateToChat = { threadId -> navController.navigate("feedback_chat/$threadId") }
                    )
                }
                composable(
                    route = "feedback_chat/{threadId}",
                    arguments = listOf(navArgument("threadId") { type = NavType.StringType })
                ) { backStackEntry ->
                    val threadId = backStackEntry.arguments?.getString("threadId") ?: ""
                    com.imono.bashacare.ui.screens.FeedbackChatScreen(
                        threadId = threadId,
                        viewModel = viewModel,
                        onNavigateBack = { navController.popBackStack() }
                    )
                }
            }
        }
    }
}
}
}

package com.imono.bashacare.ui.i18n

import com.imono.bashacare.util.FormatUtils

object Strings {
    fun appTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "BashaCare"
        Language.BN -> "বাসাকেয়ার"
    }

    fun appSubtitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment Maintenance & Repair"
        Language.BN -> "অ্যাপার্টমেন্ট রক্ষণাবেক্ষণ ও মেরামতের সেবা"
    }

    // Auth
    fun emailOrUsername(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Email Address or Username"
        Language.BN -> "ইমেইল ঠিকানা বা ইউজারনেম"
    }

    fun password(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Password"
        Language.BN -> "পাসওয়ার্ড"
    }

    fun login(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Sign In"
        Language.BN -> "সাইন ইন করুন"
    }

    fun register(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Create New Account"
        Language.BN -> "নতুন অ্যাকাউন্ট খুলুন"
    }

    fun forgotPassword(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Forgot Password?"
        Language.BN -> "পাসওয়ার্ড ভুলে গেছেন?"
    }

    fun continueWithGoogle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Continue with Google"
        Language.BN -> "গুগল দিয়ে প্রবেশ করুন"
    }

    fun fullName(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Full Name"
        Language.BN -> "আপনার পুরো নাম"
    }

    fun username(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Username (a-z, 0-9, _)"
        Language.BN -> "ইউজারনেম (ছোট হাতের অক্ষর ও সংখ্যা)"
    }

    fun email(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Email Address"
        Language.BN -> "ইমেইল ঠিকানা"
    }

    fun phone(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Mobile Phone Number"
        Language.BN -> "মোবাইল নম্বর"
    }

    fun invalidBdMobile(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Enter a valid 11-digit Bangladesh mobile number (013–019)."
        Language.BN -> "সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (০১৩–০১৯)।"
    }

    fun alreadyHaveAccount(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Already have an account? Sign In"
        Language.BN -> "অ্যাকাউন্ট আছে? সাইন ইন করুন"
    }

    fun dontHaveAccount(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Don't have an account? Register"
        Language.BN -> "নতুন ব্যবহারকারী? রেজিস্ট্রেশন করুন"
    }

    // Verify Email
    fun verifyEmailTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Verify Your Email"
        Language.BN -> "ইমেইল ভেরিফাই করুন"
    }

    fun verifyEmailBody(email: String, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "A verification link was sent to $email. Please check your inbox and click the link to activate your account."
        Language.BN -> "$email ঠিকানায় ভেরিফিকেশন লিঙ্ক পাঠানো হয়েছে। ইনবক্স চেক করে লিঙ্কে ক্লিক করুন।"
    }

    fun iHaveVerified(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "I Have Verified"
        Language.BN -> "আমি ভেরিফাই করেছি"
    }

    fun resendEmail(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Resend Email"
        Language.BN -> "পুনরায় ইমেইল পাঠান"
    }

    fun signOut(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Sign Out"
        Language.BN -> "সাইন আউট"
    }

    // Onboarding
    fun onboardingTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment Setup"
        Language.BN -> "অ্যাপার্টমেন্ট যুক্ত করুন"
    }

    fun createBuildingTab(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Create Apartment"
        Language.BN -> "নতুন ভবন যুক্ত করুন"
    }

    fun joinBuildingTab(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Join Apartment"
        Language.BN -> "ভবনে যুক্ত হন"
    }

    fun buildingName(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment Name"
        Language.BN -> "ভবন বা অ্যাপার্টমেন্টের নাম"
    }

    fun buildingAddress(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Full Address"
        Language.BN -> "সম্পূর্ণ ঠিকানা"
    }

    fun flatNumber(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Flat Number (e.g., 4A)"
        Language.BN -> "ফ্ল্যাট নম্বর (যেমন: 4A)"
    }

    fun apartmentCode(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment Code"
        Language.BN -> "অ্যাপার্টমেন্ট কোড"
    }

    fun roleLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "My Role in Flat"
        Language.BN -> "আমার পরিচয়"
    }

    fun roleOwner(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Flat Owner"
        Language.BN -> "ফ্ল্যাটের মালিক"
    }

    fun roleTenant(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Tenant"
        Language.BN -> "ভাড়াটিয়া"
    }

    fun roleManager(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Building Manager"
        Language.BN -> "ভবন ম্যানেজার"
    }

    fun createApartmentButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Create Apartment & Start"
        Language.BN -> "অ্যাপার্টমেন্ট তৈরি করে শুরু করুন"
    }

    fun submitJoinRequestButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send Join Request"
        Language.BN -> "যুক্ত হওয়ার আবেদন পাঠান"
    }

    // Pending Approval
    fun pendingApprovalTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Approval Pending"
        Language.BN -> "অনুমোদনের অপেক্ষায়"
    }

    fun pendingApprovalBody(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Your request to join this building is pending manager approval. Please check with your building manager."
        Language.BN -> "আপনার যুক্ত হওয়ার আবেদনটি ভবন ম্যানেজারের অনুমোদনের অপেক্ষায় আছে। অনুগ্রহ করে অপেক্ষায় থাকুন।"
    }

    fun refreshStatus(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Refresh Status"
        Language.BN -> "স্ট্যাটাস রিফ্রেশ করুন"
    }

    fun switchBuilding(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Switch / Add Building"
        Language.BN -> "বিল্ডিং পরিবর্তন / নতুন যুক্ত করুন"
    }

    // Resident Home & Stitch Screen Tokens
    fun statusSaved(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Saved"
        Language.BN -> "সংরক্ষিত"
    }

    fun statusPendingSync(count: Int, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "$count Pending Sync"
        Language.BN -> "$count সিঙ্ক বাকি"
    }

    fun listenToCode(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Listen to Code"
        Language.BN -> "কোড শুনুন"
    }

    fun stopAudio(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Stop Audio"
        Language.BN -> "পড়া বন্ধ করুন"
    }

    fun otpBuildingManagerNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Share this completion code with your Building Manager after repair verification."
        Language.BN -> "মেরামত পাওয়ার পর এই সমাপ্তি কোডটি ভবন ম্যানেজারের সাথে শেয়ার করুন।"
    }

    fun viewBillPaymentInfo(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "View Bill & Payment Info"
        Language.BN -> "বিল ও পেমেন্ট তথ্য দেখুন"
    }

    fun reportProblemButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Report a Problem"
        Language.BN -> "নতুন সমস্যা জানান"
    }

    fun needsYourAction(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Needs Your Action"
        Language.BN -> "জরুরি পদক্ষেপ"
    }

    fun needsClosure(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Needs Closure"
        Language.BN -> "বন্ধ করা প্রয়োজন"
    }

    fun openAndCloseTicket(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Open & Close Ticket"
        Language.BN -> "টিকিট খুলুন ও বন্ধ করুন"
    }

    fun logBuildingIssue(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "+ Log Building / Flat Issue"
        Language.BN -> "+ নতুন কাজ / সমস্যা লিপিবদ্ধ করুন"
    }

    fun activateAccountOption(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "New Account / Activate with OTP"
        Language.BN -> "নতুন একাউন্ট / OTP দিয়ে সক্রিয় করুন"
    }

    fun forgotPasswordOption(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Forgot Password?"
        Language.BN -> "পাসওয়ার্ড ভুলে গেছেন?"
    }

    fun emergencyOtpOption(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Emergency One-Time OTP Login"
        Language.BN -> "জরুরি এককালীন ওটিপি লগইন"
    }

    fun useEmailPasswordInstead(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Sign in with Email / Username"
        Language.BN -> "ইমেইল / ইউজারনেম দিয়ে সাইন ইন"
    }

    fun usePhonePasswordInstead(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Sign in with Mobile Phone"
        Language.BN -> "মোবাইল নম্বর দিয়ে সাইন ইন"
    }

    fun createPasswordLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Create Password"
        Language.BN -> "নতুন পাসওয়ার্ড দিন"
    }

    fun newPasswordLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "New Password"
        Language.BN -> "নতুন পাসওয়ার্ড"
    }

    fun activateAndSignInBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Activate & Sign In"
        Language.BN -> "সক্রিয় করুন ও প্রবেশ করুন"
    }

    fun resetAndSignInBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reset Password & Sign In"
        Language.BN -> "পাসওয়ার্ড রিসেট ও প্রবেশ করুন"
    }

    fun emergencySignInBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Sign In with OTP"
        Language.BN -> "ওটিপি দিয়ে প্রবেশ করুন"
    }

    fun sendActivationCodeBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send Activation Code"
        Language.BN -> "অ্যাক্টিভেশন কোড পাঠান"
    }

    fun sendResetCodeBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send Reset Code"
        Language.BN -> "রিসেট কোড পাঠান"
    }

    fun sendEmergencyCodeBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send Emergency Code"
        Language.BN -> "জরুরি কোড পাঠান"
    }

    fun resetViaEmailLink(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reset via Email Link"
        Language.BN -> "ইমেইল লিংকের মাধ্যমে রিসেট"
    }

    fun backToPhoneLogin(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "← Back to Phone Sign In"
        Language.BN -> "← মোবাইল সাইন ইনে ফিরে যান"
    }

    fun showPasswordText(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Show"
        Language.BN -> "দেখুন"
    }

    fun hidePasswordText(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Hide"
        Language.BN -> "লুকান"
    }

    fun firstTimeHere(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "First time here?"
        Language.BN -> "প্রথমবার এসেছেন?"
    }

    fun activateAccount(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Activate Account"
        Language.BN -> "একাউন্ট সক্রিয় করুন"
    }

    fun loginWithSmsOtp(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Login with SMS OTP"
        Language.BN -> "এসএমএস ওটিপি দিয়ে প্রবেশ করুন"
    }

    fun backToSignIn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "← Back to Sign In"
        Language.BN -> "← সাইন ইনে ফিরে যান"
    }

    fun mobileTab(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Mobile"
        Language.BN -> "মোবাইল"
    }

    fun emailTab(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Email"
        Language.BN -> "ইমেইল"
    }

    fun activateYourAccountTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Activate Your Account"
        Language.BN -> "আপনার একাউন্ট সক্রিয় করুন"
    }

    fun resetPasswordTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reset Password via OTP"
        Language.BN -> "ওটিপি দিয়ে পাসওয়ার্ড রিসেট"
    }

    fun loginWithSmsOtpTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Login with SMS OTP"
        Language.BN -> "এসএমএস ওটিপি দিয়ে প্রবেশ করুন"
    }

    fun formatSmsError(code: String, lang: Language = AppLanguageState.currentLanguage): String {
        val clean = code.trim()
        val upper = clean.uppercase()
        val primaryKey = when {
            upper == "PHONE_NOT_REGISTERED" || upper.startsWith("PHONE_NOT_REGISTERED:") -> "PHONE_NOT_REGISTERED"
            upper == "COOLDOWN" || upper.startsWith("COOLDOWN:") -> "COOLDOWN"
            upper == "DAILY_LIMIT_REACHED" || upper.startsWith("DAILY_LIMIT_REACHED:") -> "DAILY_LIMIT_REACHED"
            upper == "INVALID_OTP" || upper.startsWith("INVALID_OTP:") -> "INVALID_OTP"
            upper == "INVALID_OTP_FORMAT" || upper.startsWith("INVALID_OTP_FORMAT:") -> "INVALID_OTP_FORMAT"
            upper == "OTP_EXPIRED" || upper.startsWith("OTP_EXPIRED:") -> "OTP_EXPIRED"
            upper == "OTP_MAX_ATTEMPTS" || upper.startsWith("OTP_MAX_ATTEMPTS:") -> "OTP_MAX_ATTEMPTS"
            upper == "SMS_INSUFFICIENT_BALANCE" || upper.startsWith("SMS_INSUFFICIENT_BALANCE:") -> "SMS_INSUFFICIENT_BALANCE"
            upper == "SMS_NOT_CONFIGURED" || upper.startsWith("SMS_NOT_CONFIGURED:") -> "SMS_NOT_CONFIGURED"
            upper == "SMS_PROVIDER_ERROR" || upper.startsWith("SMS_PROVIDER_ERROR:") -> "SMS_PROVIDER_ERROR"
            upper == "INVALID_PHONE" || upper.startsWith("INVALID_PHONE:") -> "INVALID_PHONE"
            upper == "ACCOUNT_NOT_ACTIVATED" || upper.startsWith("ACCOUNT_NOT_ACTIVATED:") -> "ACCOUNT_NOT_ACTIVATED"
            upper == "INVALID_CREDENTIALS" || upper.startsWith("INVALID_CREDENTIALS:") -> "INVALID_CREDENTIALS"
            upper == "USER_NOT_FOUND" || upper.startsWith("USER_NOT_FOUND:") -> "USER_NOT_FOUND"
            upper == "PASSWORD_REQUIRED" || upper.startsWith("PASSWORD_REQUIRED:") -> "PASSWORD_REQUIRED"
            upper == "WEAK_PASSWORD" || upper.startsWith("WEAK_PASSWORD:") -> "WEAK_PASSWORD"
            upper == "TOO_MANY_REQUESTS" || upper.startsWith("TOO_MANY_REQUESTS:") || upper == "RATE_LIMITED" || upper.startsWith("RATE_LIMITED:") -> "RATE_LIMITED"
            upper == "SENDER_ID_NOT_APPROVED" || upper.startsWith("SENDER_ID_NOT_APPROVED:") -> "SMS_NOT_CONFIGURED"
            upper == "SMS_BALANCE_LOW" || upper.startsWith("SMS_BALANCE_LOW:") -> "SMS_INSUFFICIENT_BALANCE"
            upper == "AUTH_GATEWAY_TIMEOUT" || upper.startsWith("AUTH_GATEWAY_TIMEOUT:") -> "AUTH_GATEWAY_TIMEOUT"
            else -> ""
        }

        return when (primaryKey) {
            "PHONE_NOT_REGISTERED" -> if (lang == Language.BN) "মোবাইল নম্বরটি নিবন্ধিত নয়। অ্যাডমিনের সাথে যোগাযোগ করুন।" else "Phone number is not registered. Please contact your building admin."
            "COOLDOWN" -> if (lang == Language.BN) "নতুন কোডের জন্য কিছুক্ষণ অপেক্ষা করুন।" else "Please wait before requesting another code."
            "DAILY_LIMIT_REACHED" -> if (lang == Language.BN) "দৈনিক এসএমএস কোডের সীমা (২৪ ঘণ্টায় ৬টি) শেষ হয়েছে। আগামীকাল আবার চেষ্টা করুন।" else "Daily SMS OTP limit reached (6 per 24 hours). Please try again tomorrow."
            "INVALID_OTP" -> if (lang == Language.BN) "ভুল ৬-ডিজিটের কোড। আবার চেষ্টা করুন।" else "Invalid 6-digit verification code."
            "INVALID_OTP_FORMAT" -> if (lang == Language.BN) "সঠিক ৬-ডিজিটের ভেরিফিকেশন কোড লিখুন।" else "Enter a valid 6-digit verification code."
            "OTP_EXPIRED" -> if (lang == Language.BN) "কোডের মেয়াদ শেষ হয়েছে। নতুন কোডের অনুরোধ করুন।" else "Verification code has expired. Please request a new code."
            "OTP_MAX_ATTEMPTS" -> if (lang == Language.BN) "সর্বোচ্চ চেষ্টার সীমা পার হয়েছে। নতুন কোড চান।" else "Maximum verification attempts exceeded. Please request a new code."
            "SMS_INSUFFICIENT_BALANCE" -> if (lang == Language.BN) "এসএমএস গেটওয়ে ব্যালেন্স শেষ। অ্যাডমিনের সাথে যোগাযোগ করুন।" else "SMS gateway balance is low. Please contact building admin."
            "SMS_NOT_CONFIGURED" -> if (lang == Language.BN) "এসএমএস গেটওয়ে সাময়িকভাবে অকার্যকর।" else "SMS gateway is temporarily unavailable."
            "SMS_PROVIDER_ERROR" -> if (lang == Language.BN) "এসএমএস পাঠাতে ব্যর্থ হয়েছে। পরে চেষ্টা করুন।" else "Failed to deliver SMS. Please try again later."
            "INVALID_PHONE" -> invalidBdMobile(lang)
            "ACCOUNT_NOT_ACTIVATED" -> if (lang == Language.BN) "একাউন্ট এখনও সক্রিয় নয়। সক্রিয় করতে নিচের 'নতুন একাউন্ট / OTP দিয়ে সক্রিয় করুন' বেছে নিন।" else "Account is not activated yet. Tap 'New Account / Activate with OTP' below to activate."
            "INVALID_CREDENTIALS" -> if (lang == Language.BN) "ভুল মোবাইল নম্বর বা পাসওয়ার্ড।" else "Invalid mobile number or password."
            "USER_NOT_FOUND" -> if (lang == Language.BN) "মোবাইল নম্বরটি নিবন্ধিত নয়।" else "Mobile number is not registered."
            "PASSWORD_REQUIRED" -> if (lang == Language.BN) "পাসওয়ার্ড প্রদান করুন।" else "Password is required."
            "WEAK_PASSWORD" -> if (lang == Language.BN) "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" else "Password must be at least 6 characters."
            "RATE_LIMITED" -> if (lang == Language.BN) "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।" else "Too many requests. Please wait a moment and try again."
            "AUTH_GATEWAY_TIMEOUT" -> if (lang == Language.BN) "সার্ভারের সাথে সংযোগে সময় বেশি লাগছে। আবার চেষ্টা করুন।" else "Authentication server timed out. Please try again."
            else -> clean
        }
    }

    fun adminFusedHomeTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Admin Command & Overview"
        Language.BN -> "অ্যাডমিন কমান্ড ও সারসংক্ষেপ"
    }

    fun auditReceiptsWithCount(count: Int, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Audit Receipts (${FormatUtils.toLocaleDigits(count, lang)})"
        Language.BN -> "রসিদ যাচাই (${FormatUtils.toLocaleDigits(count, lang)})"
    }

    fun viewFullLedger(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "View Full Ledger →"
        Language.BN -> "সম্পূর্ণ লেজার দেখুন →"
    }

    fun viewAllTickets(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "View All Tickets →"
        Language.BN -> "সব টিকিট দেখুন →"
    }

    fun recentMaintenanceTickets(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Recent Maintenance Tickets"
        Language.BN -> "সাম্প্রতিক মেরামতের টিকিট"
    }

    fun stepWhatNeedsRepair(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "1. What needs repair?"
        Language.BN -> "১. কিসের সমস্যা?"
    }

    fun stepSpeakProblem(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "2. Speak Problem (Voice-to-Text)"
        Language.BN -> "২. মুখে বলুন (ভয়েস-টু-টেক্সট)"
    }

    fun stepWrittenNotesPhotos(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "3. Written Note or Photo (Optional)"
        Language.BN -> "৩. লিখিত নোট বা ছবি (ঐচ্ছিক)"
    }

    fun stepUrgencyLevel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "4. How urgent is this?"
        Language.BN -> "৪. কতটা জরুরি?"
    }

    fun catPlumbingWater(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Plumbing & Water"
        Language.BN -> "প্লাম্বিং ও পানি"
    }

    fun catElectricalAc(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Electrical & AC"
        Language.BN -> "ইলেকট্রিক্যাল ও এসি"
    }

    fun catDoorLockIntercom(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Door, Lock & Intercom"
        Language.BN -> "দরজা, লক ও ইন্টারকম"
    }

    fun catLiftCommonArea(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Lift & Common Area"
        Language.BN -> "লিফট ও সাধারণ এলাকা"
    }

    fun catOtherIssue(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Other Issue"
        Language.BN -> "অন্যান্য সমস্যা"
    }

    fun speakProblemPrompt(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Tap microphone & speak problem..."
        Language.BN -> "মাইক্রোফোনে ট্যাপ করে সমস্যা বলুন..."
    }

    fun addPhotoOptional(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Add Photo (Optional • Up to 2)"
        Language.BN -> "ছবি যুক্ত করুন (ঐচ্ছিক • সর্বোচ্চ ২টি)"
    }

    fun urgencyStandardVisit(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Standard Visit"
        Language.BN -> "সাধারণ পরিদর্শন"
    }

    fun urgencyUrgentHelpNeeded(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Urgent Help Needed"
        Language.BN -> "জরুরি সাহায্য প্রয়োজন"
    }

    fun sendRepairRequest(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send Repair Request"
        Language.BN -> "মেরামতের আবেদন পাঠান"
    }

    fun bothStepsSyncedNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Both steps must be synced before this ticket locks."
        Language.BN -> "টিকিটটি লক করার আগে উভয় ধাপ সম্পন্ন করতে হবে।"
    }

    fun step1VendorReceipt(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Step 1 — Vendor Receipt Photo"
        Language.BN -> "ধাপ ১ — ভেন্ডর ক্যাশ মেমোর ছবি"
    }

    fun step2ResidentOtp(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Step 2 — Resident Completion Code"
        Language.BN -> "ধাপ ২ — ফ্ল্যাটের সমাপ্তি কোড"
    }

    fun uploadTakeReceiptPhoto(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Upload / Take Receipt Photo"
        Language.BN -> "ক্যাশ মেমোর ছবি আপলোড করুন"
    }

    fun submitCodeAndCloseTicket(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Submit Code & Close Ticket"
        Language.BN -> "কোড সাবমিট করে কাজ শেষ করুন"
    }

    fun offlineReassuranceNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Works offline — will verify and lock automatically when internet returns."
        Language.BN -> "অফলাইনে কাজ করবে — ইন্টারনেট এলে স্বয়ংক্রিয়ভাবে যাচাই ও লক হবে।"
    }

    fun invalidOtpInlineBanner(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Offline OTP did not match — please re-enter code from resident"
        Language.BN -> "অফলাইন কোড মিলেনি — অনুগ্রহ করে আবাসিক সদস্যের কাছ থেকে পুনরায় কোড নিন"
    }

    fun completedAndLocked(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Completed & Locked"
        Language.BN -> "সম্পন্ন ও লকড"
    }

    fun closedByManagerOtpVerified(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Closed by Manager • OTP Verified"
        Language.BN -> "ম্যানেজার কর্তৃক বন্ধকৃত • ওটিপি যাচাইকৃত"
    }

    fun vendorCashMemo(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Vendor Cash Memo"
        Language.BN -> "ভেন্ডর ক্যাশ মেমো"
    }

    fun unverifiedReceiptBadge(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Unverified Receipt"
        Language.BN -> "যাচাইহীন রসিদ"
    }

    fun receiptVerifiedBy(name: String, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> if (name.isNotBlank()) "Receipt Verified by $name" else "Receipt Verified"
        Language.BN -> if (name.isNotBlank()) "$name কর্তৃক রসিদ যাচাইকৃত" else "রসিদ যাচাইকৃত"
    }

    fun tapToZoomReceipt(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Tap to Zoom Receipt"
        Language.BN -> "জুম করে রসিদ দেখুন"
    }

    fun confirmReceiptMatchesCost(amount: String, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Ticket is already closed. Confirm this receipt matches the $amount repair cost."
        Language.BN -> "টিকিটটি আগেই বন্ধ করা হয়েছে। এই রসিদটি $amount খরচের সাথে মিলছে কিনা তা নিশ্চিত করুন।"
    }

    fun verifyReceiptButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Verify Receipt"
        Language.BN -> "রসিদ সত্যতা যাচাই করুন"
    }

    fun residentHomeTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "My Repair Requests"
        Language.BN -> "আমার ফ্ল্যাটের সমস্যার তালিকা"
    }

    fun createTicketButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Report a Problem"
        Language.BN -> "নতুন সমস্যা জানান"
    }

    fun tenantIsolationNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Showing tickets logged on or after your move-in date."
        Language.BN -> "আপনার ওঠার তারিখ বা তার পরের সমস্যার বিবরণ দেখানো হচ্ছে।"
    }

    // Create Ticket Screen
    fun scopeLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Where is the problem?"
        Language.BN -> "সমস্যাটি কোথায়?"
    }

    fun scopeInsideFlat(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Inside My Flat"
        Language.BN -> "ফ্ল্যাটের ভেতরে"
    }

    fun scopeCommonArea(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Common Building Area"
        Language.BN -> "বিল্ডিংয়ের কমন এলাকা"
    }

    fun categoryLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Problem Category"
        Language.BN -> "সমস্যার ধরন বেছে নিন"
    }

    fun catPlumbing(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Plumbing & Water Line"
        Language.BN -> "পানির লাইন"
    }

    fun catElectrical(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Electrical & Lights"
        Language.BN -> "ইলেকট্রিক"
    }

    fun catLiftGenerator(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Lift / Generator"
        Language.BN -> "লিফট/জেনারেটর"
    }

    fun catCivil(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Civil & Other Repair"
        Language.BN -> "সিভিল/অন্যান্য"
    }

    fun isInterFlatLeak(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Water leakage linked to another flat"
        Language.BN -> "অন্য ফ্ল্যাট থেকে পানির লিক"
    }

    fun preferredSlot(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Preferred Technician Visit Time"
        Language.BN -> "মিস্ত্রি আসার সুবিধাজনক সময়"
    }

    fun slotMorning(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "9:00 AM - 12:00 PM"
        Language.BN -> "সকাল ৯টা - ১২টা"
    }

    fun slotAfternoon(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "12:00 PM - 5:00 PM"
        Language.BN -> "দুপুর ১২টা - ৫টা"
    }

    fun slotEvening(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "5:00 PM - 9:00 PM"
        Language.BN -> "বিকাল ৫টা - রাত ৯টা"
    }

    fun ticketTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Problem Name / Short Title"
        Language.BN -> "সমস্যার নাম (সংক্ষেপে)"
    }

    fun ticketDescription(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Detailed Description"
        Language.BN -> "বিস্তারিত বিবরণ"
    }

    fun submitTicket(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Submit Repair Request"
        Language.BN -> "সমস্যা জানিয়ে জমা দিন"
    }

    // Ticket Details
    fun ticketDetailsTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Problem Details"
        Language.BN -> "সমস্যার বিবরণ"
    }

    fun completionOtpLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Completion Verification Code"
        Language.BN -> "কাজ শেষের কোড"
    }

    fun completionOtpDescription(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Give this 4-digit code to the manager ONLY when repair is complete."
        Language.BN -> "কাজ সম্পূর্ণ হলে এই কোডটি ম্যানেজারকে দিন।"
    }

    fun ownerPreApprovalNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Estimate exceeds ৳ 2,000. Flat owner pre-approval is required."
        Language.BN -> "খরচের হিসাব ৳ ২,০০০ এর বেশি। ফ্ল্যাট মালিকের পূর্ব-অনুমোদন প্রয়োজন।"
    }

    fun approveEstimate(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Approve Estimate"
        Language.BN -> "হ্যাঁ, অনুমোদন করুন"
    }

    fun rejectEstimate(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reject Request"
        Language.BN -> "বাতিল করুন"
    }

    fun confirmAndLockBill(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Confirm Bill & Lock Record"
        Language.BN -> "বিল নিশ্চিত ও লক করুন"
    }

    // Bottom Nav Tab Labels
    fun tabHome(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Home"
        Language.BN -> "হোম"
    }

    fun tabTicketsShort(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Tickets"
        Language.BN -> "টিকেট"
    }

    fun tabBillsShort(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Bills"
        Language.BN -> "বিল"
    }

    fun tabNoticesShort(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Notices"
        Language.BN -> "নোটিশ"
    }

    fun tabMessagesShort(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Messages"
        Language.BN -> "বার্তা"
    }

    fun tabAccountShort(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Account"
        Language.BN -> "অ্যাকাউন্ট"
    }

    // Manager Screen
    fun managerHomeTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Manager Dashboard"
        Language.BN -> "ম্যানেজার ড্যাশবোর্ড"
    }

    fun tabTickets(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Repair Requests"
        Language.BN -> "সমস্যার তালিকা"
    }

    fun tabMembers(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Member Requests"
        Language.BN -> "মেম্বার রিকোয়েস্ট"
    }

    fun tabNotices(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Notice Board"
        Language.BN -> "নোটিশ বোর্ড"
    }

    fun logProxyTicket(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Log Problem for Resident"
        Language.BN -> "বাসিন্দার পক্ষে সমস্যা টাইপ করুন"
    }

    fun postNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Post New Notice"
        Language.BN -> "নতুন নোটিশ পোস্ট করুন"
    }

    fun approveMember(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Approve Member"
        Language.BN -> "মেম্বার অনুমোদন করুন"
    }

    fun rejectMember(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reject Request"
        Language.BN -> "আবেদন নাকচ করুন"
    }

    // Job Completion & Costing Form
    fun completeJobTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Job Completion & Costing"
        Language.BN -> "কাজ সমাপ্তি ও খরচের হিসাব"
    }

    fun vendorName(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Technician / Vendor Name"
        Language.BN -> "মিস্ত্রি ও ভেন্ডারের নাম"
    }

    fun vendorPhone(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Technician Phone Number"
        Language.BN -> "মিস্ত্রির ফোন নম্বর"
    }

    fun callButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Call Now"
        Language.BN -> "কল করুন"
    }

    fun partsCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Parts & Materials Cost (BDT)"
        Language.BN -> "যন্ত্রাংশ ও মালামাল খরচ (৳)"
    }

    fun laborCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Labor Cost / Mozuri (BDT)"
        Language.BN -> "মজুরি খরচ (৳)"
    }

    fun pettyCashCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Petty Cash Spent (Max ৳ 500)"
        Language.BN -> "খুচরা খরচ (সর্বোচ্চ ৳৫০০)"
    }

    fun totalCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Total Expense"
        Language.BN -> "মোট খরচ"
    }

    fun paidFrom(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Paid From"
        Language.BN -> "অর্থের উৎস"
    }

    fun paidFromPettyCash(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Manager Petty Cash"
        Language.BN -> "ম্যানেজার পেটি ক্যাশ"
    }

    fun paidFromCommitteeFund(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Committee Fund"
        Language.BN -> "কমিটি ফান্ড"
    }

    fun chargedTo(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Charged To"
        Language.BN -> "যার খরচে"
    }

    fun chargedToFlat(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Individual Flat"
        Language.BN -> "নির্দিষ্ট ফ্ল্যাট"
    }

    fun chargedToCommonFund(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Common Building Fund"
        Language.BN -> "বিল্ডিং কমন ফান্ড"
    }

    fun enterResidentOtp(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Resident 4-Digit Code"
        Language.BN -> "বাসিন্দার ৪ সংখ্যার কাজ শেষের কোড"
    }

    fun residentNotHomeNote(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "If blank or incorrect, status moves to 'Awaiting Verification'."
        Language.BN -> "খালি রাখলে বা ভুল দিলে টিকেটটি 'যাচাইয়ের অপেক্ষায়' অবস্থায় থাকবে।"
    }

    fun emergencyOverride(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Emergency Override (Skip Pre-Approval)"
        Language.BN -> "জরুরি অবস্থা (অনুমোদন ছাড়াই কাজ শুরু)"
    }

    fun emergencyReason(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Emergency Reason"
        Language.BN -> "জরুরি কাজের সুনির্দিষ্ট কারণ"
    }

    fun saveJobCompletion(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Save Repair Record"
        Language.BN -> "কাজের হিসাব সংরক্ষণ করুন"
    }

    // Receipt & Share
    fun receiptTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Maintenance Payment Receipt"
        Language.BN -> "রক্ষণাবেক্ষণ খরচের রসিদ"
    }

    fun shareReceipt(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Share / WhatsApp"
        Language.BN -> "শেয়ার করুন / WhatsApp"
    }

    // Statuses
    fun statusLabel(status: String, lang: Language = AppLanguageState.currentLanguage): String = when (status) {
        "open" -> if (lang == Language.EN) "Open" else "উন্মুক্ত"
        "awaiting_approval" -> if (lang == Language.EN) "Awaiting Approval" else "অনুমোদনের অপেক্ষায়"
        "in_progress" -> if (lang == Language.EN) "In Progress" else "কাজ চলছে"
        "awaiting_verification" -> if (lang == Language.EN) "Awaiting Verification" else "যাচাইয়ের অপেক্ষায়"
        "completed" -> if (lang == Language.EN) "Completed" else "সম্পন্ন"
        "rejected" -> if (lang == Language.EN) "Rejected" else "বাতিল"
        else -> status
    }

    // Offline chip
    fun offlinePendingChip(count: Int, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Offline ($count Pending Sync)"
        Language.BN -> "অফলাইন ($count টি সিঙ্ক বাকি)"
    }

    // Dialog & Empty States
    fun submitEstimateTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Submit Estimate / Emergency Override"
        Language.BN -> "আনুমানিক খরচ বা জরুরি ওভাররাইড"
    }

    fun estimatedCostLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Estimated Cost (BDT)"
        Language.BN -> "আনুমানিক খরচ (৳)"
    }

    fun estimateApprovalNote(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Estimates > ৳ 2,000 require flat owner pre-approval."
        Language.BN -> "৳ ২,০০০ টাকার বেশি খরচে ফ্ল্যাট মালিকের প্রাক-অনুমোদন প্রয়োজন।"
    }

    fun noticeTitleLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Notice Title"
        Language.BN -> "নোটিশের শিরোনাম"
    }

    fun noticeMessageLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Notice Message"
        Language.BN -> "নোটিশের বার্তা"
    }

    fun noTicketsQueue(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "No repair requests in queue."
        Language.BN -> "কোনো মেরামতের আবেদন নেই।"
    }

    fun noPendingRequests(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "No pending member requests."
        Language.BN -> "কোনো পেন্ডিং মেম্বার আবেদন নেই।"
    }

    fun noNoticesPosted(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "No notices posted."
        Language.BN -> "কোনো নোটিশ পোস্ট করা হয়নি।"
    }

    fun noFlatTicketsFound(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "No repair requests found for your flat."
        Language.BN -> "আপনার ফ্ল্যাটের কোনো সমস্যা নথিভুক্ত নেই।"
    }

    fun submitButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Submit"
        Language.BN -> "জমা দিন"
    }

    fun cancelButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Cancel"
        Language.BN -> "বাতিল"
    }

    fun postButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Post Notice"
        Language.BN -> "পোস্ট করুন"
    }

    fun billLockedMessage(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Bill Locked & Certified"
        Language.BN -> "বিল চূড়ান্ত (লক করা)"
    }

    fun itemizedExpenseBill(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Itemized Expense Summary"
        Language.BN -> "আইটেমভিত্তিক খরচের হিসাব"
    }

    // Accounting & Operations
    fun serviceBillingTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Service Charge Billing"
        Language.BN -> "সার্ভিস চার্জ ও বিলিং"
    }

    fun buildingOperationsTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Building Operations"
        Language.BN -> "ভবন পরিচালনা"
    }

    fun generatorDieselTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Generator Diesel Log"
        Language.BN -> "জেনারেটর ডিজেল লগ"
    }

    fun staffPayrollTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Staff Payroll & Overheads"
        Language.BN -> "স্টাফ বেতন ও খরচ"
    }

    fun preventiveSchedulesTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Maintenance Schedules"
        Language.BN -> "রক্ষণাবেক্ষণ সূচি"
    }

    fun sendNrbDigestTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send NRB Monthly Email Digest"
        Language.BN -> "প্রবাসী (NRB) বাড়িওয়ালাদের ইমেইল ডাইজেস্ট"
    }

    fun submitTrxIdCta(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Pay / Submit TrxID"
        Language.BN -> "পরিশোধ / TrxID জমা দিন"
    }

    fun verifyTrxIdCta(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Verify & Send Receipt"
        Language.BN -> "যাচাই করুন ও রসিদ পাঠান"
    }

    fun payWithBkashTest(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Pay with bKash (Test)"
        Language.BN -> "বিকাশে পরিশোধ (টেস্ট)"
    }

    fun voiceSelectionTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Voice"
        Language.BN -> "কণ্ঠস্বর"
    }

    fun voiceAutoBest(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Auto (Best Available)"
        Language.BN -> "স্বয়ংক্রিয় (সেরা ভয়েস)"
    }

    fun voiceAutoBestShort(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Auto (Best)"
        Language.BN -> "স্বয়ংক্রিয় (সেরা)"
    }

    fun installBanglaVoiceTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Install Better Bangla Voice"
        Language.BN -> "উন্নত বাংলা ভয়েস ডাউনলোড"
    }

    fun installBanglaVoiceSubtitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Free Google voice pack for clearer Bangla"
        Language.BN -> "স্পষ্ট বাংলা উচ্চারণের জন্য ফ্রি গুগল ভয়েস প্যাক"
    }

    fun ttsSampleUtterance(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Flat 5B, total bill ৳ 3,550. Completion code is 4, 8, 2, 9."
        Language.BN -> "ফ্ল্যাট 5B, মোট বিল ৳ ৩,৫৫০। কোড হলো চার, আট, দুই, নয়।"
    }

    fun neuralVoicePersonaTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Neural Voice Persona"
        Language.BN -> "নিউরাল কণ্ঠস্বর (অনলাইন)"
    }

    fun neuralVoicePersonaSubtitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Female (Kore) or Male (Charon)"
        Language.BN -> "নারী (Kore) বা পুরুষ (Charon)"
    }

    fun offlineBanglaVoiceTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Bangla Voice"
        Language.BN -> "বাংলা কণ্ঠস্বর"
    }

    fun noOfflineBanglaVoiceDetected(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "No local Bangla voice pack installed on this phone"
        Language.BN -> "আপনার ফোনে কোনো অফলাইন বাংলা ভয়েস ইনস্টল করা নেই"
    }

    fun issuePhotosLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Issue Photos"
        Language.BN -> "সমস্যার ছবি"
    }

    fun addPhotoBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "+ Add Photo"
        Language.BN -> "+ ছবি যোগ করুন"
    }

    fun unverifiedReceiptsLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Unverified Receipts"
        Language.BN -> "যাচাইহীন রসিদ"
    }

    fun verifyReceiptBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Verify Receipt"
        Language.BN -> "রসিদ যাচাই করুন"
    }

    fun receiptVerifiedBadge(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Receipt Verified"
        Language.BN -> "রসিদ যাচাইকৃত"
    }

    fun pendingSyncBadge(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Pending Sync"
        Language.BN -> "সিঙ্ক বাকি"
    }

    fun shareRecord(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Share"
        Language.BN -> "শেয়ার করুন"
    }

    fun readSummary(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Read My Summary"
        Language.BN -> "সারসংক্ষেপ শুনুন"
    }

    fun easyViewMode(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Easy View"
        Language.BN -> "সহজ ভিউ"
    }

    fun textSize(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Text Size"
        Language.BN -> "লেখার আকার"
    }

    fun unverifiedReceiptStatus(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Unverified Receipt"
        Language.BN -> "রসিদ যাচাই বাকি"
    }

    fun paidStatus(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Paid"
        Language.BN -> "পরিশোধিত"
    }

    fun dueStatus(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Due"
        Language.BN -> "বকেয়া"
    }

    fun loadingLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Loading..."
        Language.BN -> "লোড হচ্ছে..."
    }

    fun updatingViewLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Updating view..."
        Language.BN -> "তথ্য আপডেট হচ্ছে..."
    }

    fun addPhotosTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Add Photos (Optional)"
        Language.BN -> "ছবি যোগ করুন (ঐচ্ছিক)"
    }

    fun takePhoto(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Take Photo"
        Language.BN -> "ছবি তুলুন"
    }

    fun chooseFromGallery(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Choose Gallery"
        Language.BN -> "গ্যালারি থেকে নিন"
    }

    fun photoLimitReached(max: Int = 2, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Maximum $max photos attached"
        Language.BN -> "সর্বোচ্চ ${FormatUtils.toLocaleDigits(max.toString(), lang)}টি ছবি যুক্ত হয়েছে"
    }

    fun removePhoto(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Remove"
        Language.BN -> "মুছুন"
    }

    fun uploadReceiptPhoto(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Add Receipt Photo"
        Language.BN -> "রসিদের ছবি দিন"
    }

    fun tapToZoom(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Tap photo to zoom"
        Language.BN -> "বড় করে দেখতে ছবিতে চাপ দিন"
    }

    fun cameraUnavailable(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Camera unavailable on this device"
        Language.BN -> "এই ডিভাইসে ক্যামেরা পাওয়া যায়নি"
    }

    fun issuePhotosTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Issue Photos (Optional)"
        Language.BN -> "সমস্যার ছবি (ঐচ্ছিক)"
    }

    fun issuePhotosHelper(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Up to 3 photos • Auto-compressed for fast upload"
        Language.BN -> "সর্বোচ্চ ৩টি ছবি • দ্রুত আপলোডের জন্য অটো-সংকুচিত"
    }

    fun proofOfWorkTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Proof of Work (Optional)"
        Language.BN -> "কাজ শেষের প্রমাণ (ঐচ্ছিক)"
    }

    fun proofOfWorkHelper(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Up to 2 photos showing completed repair"
        Language.BN -> "কাজ শেষের ২টি পর্যন্ত ছবি"
    }

    fun receiptPhotosTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Vendor Receipt / Cash Memo"
        Language.BN -> "ভাউচার / ক্যাশ মেমোর ছবি"
    }

    fun receiptPhotosRequired(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Required when cost > ৳0"
        Language.BN -> "খরচ থাকলে বাধ্যতামূলক"
    }

    fun receiptPhotosHelper(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Up to 2 slips"
        Language.BN -> "সর্বোচ্চ ২টি রসিদ"
    }

    fun retryPhoto(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Retry"
        Language.BN -> "পুনরায় চেষ্টা"
    }

    fun savedStatus(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Saved"
        Language.BN -> "সংরক্ষিত"
    }

    fun ticketLockedPhotosNote(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Ticket locked — photos cannot be deleted"
        Language.BN -> "টিকিট লক করা — ছবি মোছা সম্ভব নয়"
    }

    fun feedbackAndChat(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Feedback & Chat"
        Language.BN -> "মতামত ও চ্যাট"
    }

    fun newFeedbackBtn(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "+ New Feedback / Future Issue"
        Language.BN -> "+ নতুন মতামত / সমস্যা"
    }

    fun filterAll(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "All"
        Language.BN -> "সব"
    }

    fun filterOpen(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Open"
        Language.BN -> "খোলা"
    }

    fun filterResolved(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Resolved"
        Language.BN -> "মীমাংসিত"
    }

    fun categoryFutureIssue(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Future Issue"
        Language.BN -> "ভবিষ্যৎ সমস্যা"
    }

    fun categorySuggestion(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Suggestion"
        Language.BN -> "পরামর্শ"
    }

    fun categoryBilling(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Billing Query"
        Language.BN -> "বিলিং প্রশ্ন"
    }

    fun categoryGeneral(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "General"
        Language.BN -> "সাধারণ"
    }

    fun subjectLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Subject"
        Language.BN -> "বিষয়"
    }

    fun subjectPlaceholder(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Short summary of topic..."
        Language.BN -> "বিষয় সংক্ষেপে লিখুন..."
    }

    fun messageLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Message"
        Language.BN -> "বার্তা"
    }

    fun messagePlaceholder(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Write details..."
        Language.BN -> "বিস্তারিত বিবরণ লিখুন..."
    }

    fun writeMessagePlaceholder(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Write a message..."
        Language.BN -> "বার্তা লিখুন..."
    }

    fun markResolved(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Mark Resolved"
        Language.BN -> "মীমাংসিত করুন"
    }

    fun reopenThread(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reopen"
        Language.BN -> "পুনরায় খুলুন"
    }

    fun noFeedbackThreads(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "No feedback or messages yet."
        Language.BN -> "এখনও কোন মতামত বা বার্তা নেই।"
    }

    fun createFeedbackTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "New Feedback / Request"
        Language.BN -> "নতুন মতামত / অনুরোধ"
    }

    fun sendButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Send"
        Language.BN -> "পাঠান"
    }
}

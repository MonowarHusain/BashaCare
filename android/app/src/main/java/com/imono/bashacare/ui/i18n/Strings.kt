package com.imono.bashacare.ui.i18n

object Strings {
    fun appTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "BashaCare"
        Language.BN -> "বাসাকেয়ার"
    }

    fun appSubtitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment & Flat Maintenance Management"
        Language.BN -> "অ্যাপার্টমেন্ট ও ফ্ল্যাট রক্ষণাবেক্ষণ ব্যবস্থা"
    }

    // Auth
    fun emailOrUsername(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Email or Username"
        Language.BN -> "ইমেইল বা ইউজারনেম"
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
        Language.BN -> "পুরো নাম"
    }

    fun username(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Username (a-z, 0-9, _)"
        Language.BN -> "ইউজারনেম (a-z, 0-9, _)"
    }

    fun email(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Email Address"
        Language.BN -> "ইমেইল ঠিকানা"
    }

    fun phone(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Phone Number"
        Language.BN -> "ফোন নম্বর"
    }

    fun alreadyHaveAccount(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Already have an account? Sign In"
        Language.BN -> "অ্যাকাউন্ট আছে? সাইন ইন করুন"
    }

    fun dontHaveAccount(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Don't have an account? Register"
        Language.BN -> "অ্যাকাউন্ট নেই? রেজিস্ট্রেশন করুন"
    }

    // Verify Email
    fun verifyEmailTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Verify Your Email"
        Language.BN -> "আপনার ইমেইল ভেরিফাই করুন"
    }

    fun verifyEmailBody(email: String, lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "A verification link was sent to $email. Please check your inbox and click the link to activate your account."
        Language.BN -> "একটি ভেরিফিকেশন লিঙ্ক $email ঠিকানায় পাঠানো হয়েছে। অনুগ্রহ করে আপনার ইনবক্স চেক করে লিঙ্কটিতে ক্লিক করুন।"
    }

    fun iHaveVerified(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "I Have Verified"
        Language.BN -> "আমি ভেরিফাই করেছি"
    }

    fun resendEmail(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Resend Verification Email"
        Language.BN -> "পুনরায় ইমেইল পাঠান"
    }

    fun signOut(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Sign Out"
        Language.BN -> "সাইন আউট"
    }

    // Onboarding
    fun onboardingTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment Setup"
        Language.BN -> "অ্যাপার্টমেন্ট সেটআপ"
    }

    fun createBuildingTab(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Create Apartment"
        Language.BN -> "নতুন অ্যাপার্টমেন্ট তৈরি"
    }

    fun joinBuildingTab(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Join Apartment"
        Language.BN -> "অ্যাপার্টমেন্টে যুক্ত হন"
    }

    fun buildingName(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Apartment Name (e.g., Green Valley Haven)"
        Language.BN -> "অ্যাপার্টমেন্টের নাম"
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
        Language.EN -> "6-Char Apartment Code (e.g., BSH-4821)"
        Language.BN -> "৬ সংখ্যার অ্যাপার্টমেন্ট কোড"
    }

    fun roleLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "I am a"
        Language.BN -> "আমার ভূমিকা"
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
        Language.BN -> "বিল্ডিং ম্যানেজার"
    }

    fun createApartmentButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Create Apartment & Continue"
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
        Language.EN -> "Your membership request for this building is pending manager approval. Please wait or contact your building manager."
        Language.BN -> "এই বিল্ডিংয়ে আপনার যুক্ত হওয়ার আবেদনটি পেন্ডিং অবস্থায় আছে। অনুগ্রহ করে ভবন ম্যানেজারের অনুমোদনের জন্য অপেক্ষা করুন।"
    }

    fun refreshStatus(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Refresh Status"
        Language.BN -> "স্ট্যাটাস রিফ্রেশ করুন"
    }

    fun switchBuilding(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Switch Building / Add Building"
        Language.BN -> "বিল্ডিং পরিবর্তন / নতুন যুক্ত করুন"
    }

    // Resident Screen
    fun residentHomeTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "My Flat Tickets"
        Language.BN -> "আমার ফ্ল্যাটের টিকেটসমূহ"
    }

    fun createTicketButton(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "+ Report Issue / Create Ticket"
        Language.BN -> "+ নতুন ইস্যু টিকেট খুলুন"
    }

    fun tenantIsolationNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Showing tickets logged on or after your move-in date."
        Language.BN -> "আপনার ওঠার তারিখ বা তার পরের টিকেট প্রদর্শিত হচ্ছে।"
    }

    // Create Ticket Screen
    fun scopeLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Issue Scope"
        Language.BN -> "সমস্যার আওতা"
    }

    fun scopeInsideFlat(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Inside Flat"
        Language.BN -> "ফ্ল্যাটের ভেতরে"
    }

    fun scopeCommonArea(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Common Building Area"
        Language.BN -> "বিল্ডিংয়ের কমন এলাকা"
    }

    fun categoryLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Category"
        Language.BN -> "ক্যাটাগরি"
    }

    fun isInterFlatLeak(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Inter-Flat Leakage / Conflict"
        Language.BN -> "অন্য ফ্ল্যাটের সাথে পানির লিক/লিঙ্ক"
    }

    fun preferredSlot(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Preferred Visit Slot"
        Language.BN -> "পরিদর্শনের উপযুক্ত সময়"
    }

    fun ticketTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Issue Title"
        Language.BN -> "সমস্যার নাম"
    }

    fun ticketDescription(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Detailed Description"
        Language.BN -> "বিস্তারিত বিবরণ"
    }

    fun submitTicket(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Submit Ticket"
        Language.BN -> "টিকেট জমা দিন"
    }

    // Ticket Details
    fun ticketDetailsTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Ticket Details"
        Language.BN -> " টিকেটের বিস্তারিত"
    }

    fun completionOtpLabel(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Completion Verification OTP"
        Language.BN -> "কাজ সমাপ্তির ওটিপি (OTP)"
    }

    fun completionOtpDescription(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Share this 4-digit code with the technician/manager ONLY after the repair is satisfactorily completed."
        Language.BN -> "কাজ সঠিকভাবে শেষ হওয়ার পর শুধুমাত্র টেকনিশিয়ান বা ম্যানেজারকে এই ৪ সংখ্যার কোডটি দিন।"
    }

    fun ownerPreApprovalNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Estimate exceeds 2,000 BDT limit. Owner pre-approval is required."
        Language.BN -> "আনুমানিক খরচ ২,০০০ টাকার বেশি। ফ্ল্যাট মালিকের প্রাক-অনুমোদন প্রয়োজন।"
    }

    fun approveEstimate(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Approve Estimate"
        Language.BN -> "খরচ অনুমোদন করুন"
    }

    fun rejectEstimate(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Reject Ticket"
        Language.BN -> "টিকেট বাতিল করুন"
    }

    fun confirmAndLockBill(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Confirm Bill & Lock Ticket"
        Language.BN -> "বিল নিশ্চিত করুন ও টিকেট লক করুন"
    }

    // Manager Screen
    fun managerHomeTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Manager Dashboard"
        Language.BN -> "ম্যানেজার ড্যাশবোর্ড"
    }

    fun tabTickets(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Ticket Queue"
        Language.BN -> "টিকেট কিউ"
    }

    fun tabMembers(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Join Requests"
        Language.BN -> "মেম্বার রিকোয়েস্ট"
    }

    fun tabNotices(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Notices"
        Language.BN -> "নোটিশ বোর্ড"
    }

    fun logProxyTicket(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "+ Log Proxy Ticket"
        Language.BN -> "+ প্রক্সি টিকেট টাইপ করুন"
    }

    fun postNotice(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "+ Post Notice"
        Language.BN -> "+ নতুন নোটিশ পোস্ট"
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
        Language.EN -> "Complete Work & Costing"
        Language.BN -> "কাজ সমাপ্তি ও খরচের হিসাব"
    }

    fun vendorName(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Vendor / Technician Name"
        Language.BN -> "মিস্ত্রি / ভেন্ডারের নাম"
    }

    fun vendorPhone(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Vendor Phone Number"
        Language.BN -> "ভেন্ডারের ফোন নম্বর"
    }

    fun partsCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Parts / Materials Cost (BDT)"
        Language.BN -> "যন্ত্রাংশ / মালামাল খরচ (টাকা)"
    }

    fun laborCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Labor Cost / Mozuri (BDT)"
        Language.BN -> "মজুরি খরচ (টাকা)"
    }

    fun pettyCashCost(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Petty Cash Spent (Max 500 BDT)"
        Language.BN -> "পেটি ক্যাশ খরচ (সর্বোচ্চ ৫০০ টাকা)"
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
        Language.EN -> "Committee Main Fund"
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
        Language.EN -> "Resident 4-Digit OTP"
        Language.BN -> "বাসিন্দার ৪ সংখ্যার ওটিপি"
    }

    fun residentNotHomeNote(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "If left blank or incorrect, ticket will move to 'Awaiting Verification' state."
        Language.BN -> "খালি রাখলে বা ভুল দিলে টিকেটটি 'যাচাইয়ের অপেক্ষায়' অবস্থায় জমা হবে।"
    }

    fun emergencyOverride(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Emergency Override (Skip Pre-Approval)"
        Language.BN -> "জরুরি অবস্থা (অনুমোদন ছাড়াই কাজ শুরু)"
    }

    fun emergencyReason(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Emergency Justification Reason"
        Language.BN -> "জরুরি কাজের কারণ"
    }

    fun saveJobCompletion(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Save & Submit Job Record"
        Language.BN -> "কাজের রেকর্ড সংরক্ষণ করুন"
    }

    // Receipt & Share
    fun receiptTitle(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Maintenance Payment Receipt"
        Language.BN -> "রক্ষণাবেক্ষণ খরচের রসিদ"
    }

    fun shareReceipt(lang: Language = AppLanguageState.currentLanguage) = when (lang) {
        Language.EN -> "Share Receipt (WhatsApp/Email)"
        Language.BN -> "রসিদ শেয়ার করুন"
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
}

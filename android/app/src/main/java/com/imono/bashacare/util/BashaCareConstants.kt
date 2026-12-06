package com.imono.bashacare.util

/**
 * Shared financial thresholds, canonical status/role strings, and backend API endpoints.
 */
object BashaCareConstants {
    const val APPROVAL_THRESHOLD_BDT = 2000.0
    const val PETTY_CASH_CAP_BDT = 500.0
    const val DEFAULT_VACANT_DISCOUNT_PCT = 40

    const val ROLE_ADMIN = "admin"
    const val ROLE_MANAGER = "manager"
    const val ROLE_OWNER = "owner"
    const val ROLE_TENANT = "tenant"

    const val STATUS_OPEN = "open"
    const val STATUS_AWAITING_APPROVAL = "awaiting_approval"
    const val STATUS_PENDING_APPROVAL = "pending_approval"
    const val STATUS_IN_PROGRESS = "in_progress"
    const val STATUS_AWAITING_VERIFICATION = "awaiting_verification"
    const val STATUS_COMPLETED = "completed"
    const val STATUS_REJECTED = "rejected"

    const val BILL_STATUS_UNPAID = "unpaid"
    const val BILL_STATUS_SUBMITTED = "submitted"
    const val BILL_STATUS_PAID = "paid"

    const val EXPENSE_DIESEL = "diesel"
    const val EXPENSE_PAYROLL = "payroll"
    const val EXPENSE_STAFF_SALARY = "staff_salary"
    const val EXPENSE_LIFT_AMC = "lift_amc"
    const val EXPENSE_UTILITY = "utility"
    const val EXPENSE_OTHER = "other"

    const val BASE_API_URL = "https://bashacare-web.vercel.app"
    const val ENDPOINT_INVITE_MEMBER = "$BASE_API_URL/api/invite-member"
    const val ENDPOINT_VERIFY_BILL_PAYMENT = "$BASE_API_URL/api/verify-bill-payment"
    const val ENDPOINT_SEND_MONTHLY_DIGEST = "$BASE_API_URL/api/send-monthly-digest"
    const val ENDPOINT_TTS = "$BASE_API_URL/api/tts"
}

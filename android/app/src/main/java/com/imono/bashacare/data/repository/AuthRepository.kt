package com.imono.bashacare.data.repository

import com.google.firebase.auth.AuthCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
import com.imono.bashacare.data.model.User
import com.imono.bashacare.data.model.UsernameDoc
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class AuthRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance(),
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    val currentUser: FirebaseUser?
        get() = auth.currentUser

    val authStateFlow: Flow<FirebaseUser?> = callbackFlow {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        auth.addAuthStateListener(listener)
        awaitClose { auth.removeAuthStateListener(listener) }
    }

    suspend fun login(emailOrUsernameInput: String, passwordInput: String): FirebaseUser {
        val input = emailOrUsernameInput.trim()
        val password = passwordInput.trim()

        if (input.isEmpty() || password.isEmpty()) {
            throw IllegalArgumentException("Email/Username and Password cannot be empty.")
        }

        val targetEmail = if (input.contains("@")) {
            input
        } else {
            val usernameLower = input.lowercase()
            val docSnap = db.collection("usernames").document(usernameLower).get().await()
            if (!docSnap.exists()) {
                throw IllegalStateException("Username '$input' not found.")
            }
            val usernameDoc = docSnap.toObject(UsernameDoc::class.java)
            usernameDoc?.email ?: throw IllegalStateException("Email for username '$input' not found.")
        }

        val result = auth.signInWithEmailAndPassword(targetEmail, password).await()
        return result.user ?: throw IllegalStateException("Authentication failed.")
    }

    suspend fun register(
        fullName: String,
        usernameInput: String,
        emailInput: String,
        phoneInput: String,
        passwordInput: String
    ): FirebaseUser {
        val usernameLower = usernameInput.trim().lowercase()
        val email = emailInput.trim()
        val fullNameTrim = fullName.trim()
        val phone = phoneInput.trim()
        val password = passwordInput.trim()

        val usernameRegex = Regex("^[a-z0-9_]+$")
        if (!usernameRegex.matches(usernameLower)) {
            throw IllegalArgumentException("Username can only contain lowercase letters, numbers, and underscores.")
        }

        // Check if username already taken
        val existingUsernameSnap = db.collection("usernames").document(usernameLower).get().await()
        if (existingUsernameSnap.exists()) {
            throw IllegalStateException("Username '$usernameLower' is already taken.")
        }

        // Create auth user
        val authResult = auth.createUserWithEmailAndPassword(email, password).await()
        val user = authResult.user ?: throw IllegalStateException("Failed to create user.")

        // Send email verification
        try {
            user.sendEmailVerification().await()
        } catch (e: Exception) {
            e.printStackTrace()
        }

        // Batch write usernames/{username} and users/{uid}
        val batch = db.batch()
        val usernameRef = db.collection("usernames").document(usernameLower)
        batch.set(usernameRef, UsernameDoc(email = email, uid = user.uid))

        val userRef = db.collection("users").document(user.uid)
        val userObj = User(
            uid = user.uid,
            fullName = fullNameTrim,
            username = usernameLower,
            email = email,
            phone = phone,
            activeBuildingId = "",
            memberships = emptyMap()
        )
        batch.set(userRef, userObj)

        batch.commit().await()

        return user
    }

    suspend fun signInWithCredential(credential: AuthCredential): FirebaseUser {
        val result = auth.signInWithCredential(credential).await()
        val user = result.user ?: throw IllegalStateException("Google sign in failed.")

        // Ensure user document exists in Firestore
        val userRef = db.collection("users").document(user.uid)
        val docSnap = userRef.get().await()
        if (!docSnap.exists()) {
            val rawEmail = user.email ?: ""
            val baseUsername = if (rawEmail.contains("@")) rawEmail.split("@")[0] else "user_${user.uid.take(5)}"
            val cleanUsername = baseUsername.lowercase().replace("[^a-z0-9_]".toRegex(), "_")

            val batch = db.batch()
            batch.set(db.collection("usernames").document(cleanUsername), UsernameDoc(email = rawEmail, uid = user.uid))
            val newUser = User(
                uid = user.uid,
                fullName = user.displayName ?: "User",
                username = cleanUsername,
                email = rawEmail,
                phone = user.phoneNumber ?: "",
                activeBuildingId = "",
                memberships = emptyMap()
            )
            batch.set(userRef, newUser)
            batch.commit().await()
        }
        return user
    }

    suspend fun sendPasswordReset(emailOrUsernameInput: String) {
        val input = emailOrUsernameInput.trim()
        if (input.isEmpty()) {
            throw IllegalArgumentException("Please enter your email or username.")
        }
        val targetEmail = if (input.contains("@")) {
            input
        } else {
            val usernameLower = input.lowercase()
            val docSnap = db.collection("usernames").document(usernameLower).get().await()
            if (!docSnap.exists()) {
                throw IllegalStateException("Username '$input' not found.")
            }
            docSnap.toObject(UsernameDoc::class.java)?.email
                ?: throw IllegalStateException("Email not found for username.")
        }
        auth.sendPasswordResetEmail(targetEmail).await()
    }

    suspend fun reloadUserAndCheckVerified(): Boolean {
        val user = auth.currentUser ?: return false
        user.reload().await()
        return user.isEmailVerified
    }

    suspend fun resendVerificationEmail() {
        val user = auth.currentUser ?: throw IllegalStateException("No authenticated user.")
        user.sendEmailVerification().await()
    }

    fun getUserFlow(uid: String): Flow<User?> = callbackFlow {
        if (uid.isEmpty()) {
            trySend(null)
            close()
            return@callbackFlow
        }
        val listener = db.collection("users").document(uid)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    trySend(null)
                    return@addSnapshotListener
                }
                if (snapshot != null && snapshot.exists()) {
                    trySend(snapshot.toObject(User::class.java))
                } else {
                    trySend(null)
                }
            }
        awaitClose { listener.remove() }
    }

    fun signOut() {
        auth.signOut()
    }
}

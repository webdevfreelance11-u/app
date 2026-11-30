package com.socialmediaseo.app.util

import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.FirebaseAuthRecentLoginRequiredException
import com.socialmediaseo.app.data.remote.ApiException
import java.io.IOException
import java.net.SocketTimeoutException

/** Maps technical failures to short, friendly UI messages. */
fun Throwable.friendlyMessage(): String = when (this) {
    is ApiException -> error.friendlyMessage
    is SocketTimeoutException -> "The server took too long to respond. Please try again."
    is IOException -> "No internet connection. Check your connection and try again."
    is FirebaseAuthRecentLoginRequiredException ->
        "For your security, please sign out and sign in again before changing this."
    is FirebaseAuthException -> when (errorCode) {
        "ERROR_INVALID_EMAIL" -> "That email address looks invalid."
        "ERROR_WRONG_PASSWORD" -> "Incorrect email or password."
        "ERROR_EMAIL_ALREADY_IN_USE" -> "An account already exists for this email. Try signing in."
        "ERROR_WEAK_PASSWORD" -> "Please choose a stronger password (at least 6 characters)."
        "ERROR_USER_NOT_FOUND" -> "No account found for this email. Create one first."
        "ERROR_POPUP_CLOSED" -> "Google sign-in was cancelled."
        else -> message ?: "Sign-in failed. Please try again."
    }
    else -> message?.takeIf { it.isNotBlank() } ?: "Something went wrong. Please try again."
}

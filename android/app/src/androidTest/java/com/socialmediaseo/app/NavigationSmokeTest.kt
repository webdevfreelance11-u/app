package com.socialmediaseo.app

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NavigationSmokeTest {

    @get:Rule
    val composeTestRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun bottomBarNavigatesToSettings() {
        composeTestRule.onNodeWithText("Generate").assertIsDisplayed()
        composeTestRule.onNodeWithText("Mixer").assertIsDisplayed()
        composeTestRule.onNodeWithText("Settings").performClick()
        composeTestRule.onNodeWithText("Theme").assertIsDisplayed()
    }
}

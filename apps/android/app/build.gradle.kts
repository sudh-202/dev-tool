plugins {
    id("com.android.application")
}

// apps/android/build.sh passes these; apps/android/publish-update.sh sets the build number.
// The build number is minutes on the clock, so every build is newer than the one before.
val buildNumber = providers.gradleProperty("devtool.build").orNull?.toInt()
    ?: (System.currentTimeMillis() / 60_000L).toInt()
val appVersion = providers.gradleProperty("devtool.version").orNull
    ?: rootProject.file("../VERSION").readText().trim()
// THE site constant. Change the default here, or build with DEVTOOL_SITE=http://10.0.2.2:7771 (emulator → Mac dev server).
val site = providers.gradleProperty("devtool.site").orNull ?: "https://allinonedevtools.pages.dev"

android {
    namespace = "app.devtool"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig {
        applicationId = "in.sudh.devtool"
        minSdk = 26
        targetSdk = 36
        versionCode = buildNumber
        versionName = appVersion
        resValue("string", "site_url", site)
    }
    buildTypes {
        // Debug and release both use this Mac's debug key (~/.android/debug.keystore), so the self-updater's
        // APK (release) installs over a debug build and vice versa.
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    buildFeatures { resValues = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.browser:browser:1.8.0")                 // Chrome Custom Tabs (Google sign-in)
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")   // pull to refresh
}

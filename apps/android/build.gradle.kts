// Same Android Gradle Plugin and Kotlin as Agent House, so the build reuses its cache on the external drive.
buildscript {
    dependencies { classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.21") }
}
plugins {
    id("com.android.application") version "9.5.3" apply false
}

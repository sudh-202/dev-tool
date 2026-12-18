# JavaScript bridge methods are called by name from the page.
-keepclassmembers class app.devtool.MainActivity$Bridge { @android.webkit.JavascriptInterface <methods>; }

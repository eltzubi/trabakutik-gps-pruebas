import java.io.File

plugins { id("com.android.application") }

// LA PRO SALE DE AQUI CON -Ppro=true (19 dic 2026, el autor: «junta»). Sin la propiedad se compila la publica de
// siempre, igual que antes: com.trabakutik.gps, «Trabakutik GPS», su icono, y BuildConfig.PRO=false. Con ella,
// com.trabakutik.gps.pro, «Trabakutik», el icono del sendero, BuildConfig.PRO=true, y la pagina (nuevo.html), los
// datos y las fotos de la galeria DENTRO del APK (MainActivity.shouldInterceptRequest). El numero de la Pro lo pone
// su flujo (.github/workflows/pro-apk.yml) con -PproVersionCode y -PproVersionName.
val pro = (findProperty("pro") as String?) == "true"
val archivosPro = layout.buildDirectory.dir("pro-assets")
if (pro) {
 val empaquetaPro by tasks.registering(Sync::class) {
  from(rootProject.projectDir.parentFile) {
   include("nuevo.html", "vendor/leaflet/**", "vendor/trabakutik-navegacion-nucleo/*.js", "data/*.json")
  }
  from(file("src/pro/assets"))
  into(archivosPro)
 }
 tasks.configureEach {
  if (name == "mergeDebugAssets" || name.contains("DebugLint") || name.startsWith("lintVital") || name == "lintDebug") dependsOn(empaquetaPro)
 }
}

android {
 namespace = "com.trabakutik.gps"
 // valhalla-mobile (solo la Pro) pide compilar contra Android 36.
 compileSdk = if (pro) 36 else 35
 sourceSets.getByName("main").java.srcDir(if (pro) "src/pro/java" else "src/publica/java")
 buildFeatures { buildConfig = true }
 defaultConfig { applicationId = "com.trabakutik.gps"; minSdk = 26; targetSdk = 35; versionCode = 195; versionName = "1.0.71" }
 defaultConfig {
  manifestPlaceholders["nombreApp"] = "Trabakutik GPS"
  manifestPlaceholders["icono"] = "@drawable/trabakutik_icon"
  buildConfigField("boolean", "PRO", "false")
 }
 // Ninguna de las dos sale depurable (26 dic 2026): la publica lo era hasta la 1.0.69 y, con un cable y el movil
 // desbloqueado, se podian leer sus datos. Antes esta linea solo valia para la Pro.
 buildTypes.getByName("debug") { isDebuggable = false }
 if (pro) {
  defaultConfig {
   applicationId = "com.trabakutik.gps.pro"
   versionCode = ((findProperty("proVersionCode") as String?) ?: "22").toInt()
   versionName = (findProperty("proVersionName") as String?) ?: "1.2.0"
   manifestPlaceholders["nombreApp"] = "Trabakutik"
   manifestPlaceholders["icono"] = "@mipmap/sendero_launcher"
   buildConfigField("boolean", "PRO", "true")
  }
  // Solo los moviles de verdad: sin las dos de emulador la APK pesa la mitad.
  defaultConfig { ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") } }
  // El permiso para saber si hay conexion y si es itinerancia antes de bajar el mapa: solo en la Pro.
  sourceSets.getByName("debug").manifest.srcFile("src/pro/AndroidManifest.xml")
  sourceSets.getByName("debug").assets.srcDir(tasks.named("empaquetaPro"))
 }
 compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
 // SIEMPRE LA MISMA FIRMA. Sin esto cada APK salia con la llave de depuracion
 // que se inventa cada maquina nueva de GitHub, y Android no deja instalar
 // encima una app firmada con otra llave: habia que desinstalar en cada
 // version, y desinstalar borra las grabaciones. La llave y su contraseña son los
 // secretos FIRMA_P12_B64 y FIRMA_CLAVE: el flujo decodifica la llave en una carpeta
 // temporal y pasa la ruta en FIRMA_P12. En el repositorio no hay ninguna llave (la
 // antigua, publica, se retiro el 22 dic 2026; ver docs/decisiones.md). Sin secretos (una
 // PR, o compilando en casa) se firma como antes, y ese APK no se publica: el flujo lo
 // comprueba.
 val llaveFija = System.getenv("FIRMA_P12")?.takeIf { it.isNotEmpty() }?.let { File(it) }
 val claveFirma = System.getenv("FIRMA_CLAVE")
 if (llaveFija != null && llaveFija.exists() && !claveFirma.isNullOrEmpty()) {
  signingConfigs {
   create("fija") {
    storeFile = llaveFija; storeType = "pkcs12"; storePassword = claveFirma
    keyAlias = "trabakutik"; keyPassword = claveFirma
   }
  }
  buildTypes { getByName("debug") { signingConfig = signingConfigs.getByName("fija") } }
 }
}

// La unica dependencia del proyecto, y entra solo por el FileProvider: es el
// que espera cualquier app que reciba un GPX por la hoja de compartir.
dependencies { implementation("androidx.core:core:1.13.1") }
// El mapa sin conexion (Valhalla 3.9, licencia MIT) solo entra en la Pro.
if (pro) dependencies {
 implementation("io.github.rallista:valhalla-mobile:0.6.6")
 implementation("com.squareup.moshi:moshi-kotlin:1.15.1")
}

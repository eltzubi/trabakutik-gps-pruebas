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
 compileSdk = 35
 buildFeatures { buildConfig = true }
 defaultConfig { applicationId = "com.trabakutik.gps"; minSdk = 26; targetSdk = 35; versionCode = 182; versionName = "1.0.58" }
 defaultConfig {
  manifestPlaceholders["nombreApp"] = "Trabakutik GPS"
  manifestPlaceholders["icono"] = "@drawable/trabakutik_icon"
  buildConfigField("boolean", "PRO", "false")
 }
 if (pro) {
  defaultConfig {
   applicationId = "com.trabakutik.gps.pro"
   versionCode = ((findProperty("proVersionCode") as String?) ?: "22").toInt()
   versionName = (findProperty("proVersionName") as String?) ?: "1.2.0"
   manifestPlaceholders["nombreApp"] = "Trabakutik"
   manifestPlaceholders["icono"] = "@mipmap/sendero_launcher"
   buildConfigField("boolean", "PRO", "true")
  }
  buildTypes.getByName("debug") { isDebuggable = false }
  sourceSets.getByName("debug").assets.srcDir(tasks.named("empaquetaPro"))
 }
 compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
 // SIEMPRE LA MISMA FIRMA. Sin esto cada APK salia con la llave de depuracion
 // que se inventa cada maquina nueva de GitHub, y Android no deja instalar
 // encima una app firmada con otra llave: habia que desinstalar en cada
 // version, y desinstalar borra las grabaciones. La llave la crea el flujo la
 // primera vez con el secreto FIRMA_CLAVE y la deja en android/firma/; sin la
 // contraseña no sirve de nada. Sin secreto (una PR, o compilando en casa) se
 // firma como antes, y ese APK no se publica: el flujo lo comprueba.
 // FIRMA_P12: la llave que el flujo decodifica del secreto FIRMA_P12_B64 en una carpeta temporal
 // (2 dic 2026). Sin ella, la antigua del repositorio.
 val llaveFija = System.getenv("FIRMA_P12")?.takeIf { it.isNotEmpty() }?.let { File(it) } ?: rootProject.file("firma/trabakutik.p12")
 val claveFirma = System.getenv("FIRMA_CLAVE")
 if (llaveFija.exists() && !claveFirma.isNullOrEmpty()) {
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

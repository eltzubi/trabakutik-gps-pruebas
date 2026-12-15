import java.io.File

plugins { id("com.android.application") }
val aprendizajePrueba = providers.gradleProperty("aprendizajePrueba").orNull == "true"
val archivosAprendizaje = layout.buildDirectory.dir("aprendizaje-assets")
if (aprendizajePrueba) {
 // Las compilaciones locales usan la copia incluida, incluso sin red.
 val actualizaRelatos by tasks.registering(Exec::class) {
  onlyIf { System.getenv("GITHUB_ACTIONS") == "true" }
  workingDir(rootProject.projectDir.parentFile)
  commandLine("python3", "scripts/descripciones.py")
  isIgnoreExitValue = true
  doLast {
   if (executionResult.get().exitValue != 0) logger.warn("No se pudieron actualizar las descripciones. Se usa la copia incluida.")
  }
 }
 val empaquetaAprendizaje by tasks.registering(Sync::class) {
  dependsOn(actualizaRelatos)
  from(rootProject.projectDir.parentFile) {
   include("nuevo.html", "vendor/leaflet/**", "vendor/trabakutik-navegacion-nucleo/*.js", "data/*.json")
  }
  into(archivosAprendizaje)
 }
 tasks.configureEach {
  if (name == "mergeDebugAssets") dependsOn(empaquetaAprendizaje)
 }
}

android {
 namespace = "com.trabakutik.gps"
 compileSdk = 35
 buildFeatures { buildConfig = true }
 defaultConfig {
  applicationId = "com.trabakutik.gps"; minSdk = 26; targetSdk = 35; versionCode = 189; versionName = "1.0.65"
  manifestPlaceholders["nombreApp"] = "Trabakutik GPS"
  buildConfigField("boolean", "APRENDIZAJE_PRUEBA", "false")
 }
 if (aprendizajePrueba) {
  buildTypes.getByName("debug") {
   applicationIdSuffix = ".aprendizaje"
   versionNameSuffix = "-aprendizaje"
   manifestPlaceholders["nombreApp"] = "Trabakutik GPS Pruebas"
   buildConfigField("boolean", "APRENDIZAJE_PRUEBA", "true")
  }
  sourceSets.getByName("debug").assets.srcDir(archivosAprendizaje)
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

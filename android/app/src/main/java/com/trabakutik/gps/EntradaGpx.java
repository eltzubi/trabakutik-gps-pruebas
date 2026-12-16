package com.trabakutik.gps;

import java.io.File;
import java.io.IOException;

/**
 * Un GPX que llega de otra aplicacion con una direccion file:// no puede ser
 * un fichero de la propia app (14 dic 2026, revision de seguridad del puente
 * con el autor). Sin esto, cualquier app instalada podia mandar
 * «file:///data/data/com.trabakutik.gps/...» y Trabakutik abria uno de sus
 * ficheros internos -grabaciones, preferencias- como si fuera una ruta. No
 * salia de la app, pero no tiene por que leerlos nadie mas que ella.
 *
 * Sin nada de Android, para poder probarlo con javac a secas.
 */
final class EntradaGpx {
    private EntradaGpx() {}

    /** true si la ruta cae dentro de la carpeta privada de la app (o no se puede resolver). */
    static boolean esPrivada(String ruta, String carpetaApp) {
        if (ruta == null || carpetaApp == null) return true;
        try {
            // La ruta de verdad, sin «..» ni enlaces: «/sdcard/../data/data/...»
            // o /data/user/0 (que apunta a /data/data) no la esquivan.
            String r = new File(ruta).getCanonicalPath();
            String c = new File(carpetaApp).getCanonicalPath();
            return r.equals(c) || r.startsWith(c + File.separator);
        } catch (IOException e) {
            return true;
        }
    }
}

"""Prueba el adaptador real de PRO en la JVM con org.json. Uso en la ficha T07."""
from pathlib import Path
import os
import subprocess
import tempfile

paquete = Path("android/app/src/pro/java/com/trabakutik/gps")
jar = Path(os.environ["JSON_JAR"]).resolve(strict=True)
codigo = """package com.trabakutik.gps;
import static com.trabakutik.gps.GuiaDinamica.*;
import java.util.*;
import org.json.*;

class Ajuste {
    static void exige(boolean ok, String motivo) {
        if (!ok) throw new AssertionError(motivo);
    }
    static class Motor implements CaminosDesvio.Motor {
        int llamadas;
        final String primero, segundo;
        JSONObject original;
        Motor(String primero, String segundo) { this.primero=primero; this.segundo=segundo; }
        public String calcula(String json) { throw new AssertionError("no hay destino"); }
        public String traza(String json) throws Exception {
            JSONObject q=new JSONObject(json);
            exige(q.getInt("best_paths")==2,"mantener alternativas");
            exige(q.getString("costing").equals("bicycle"),"respetar perfil");
            JSONObject opciones=q.getJSONObject("trace_options");
            if (++llamadas==1) {
                original=q;
                exige(!opciones.has("interpolation_distance"),"primero el ajuste normal");
            } else {
                exige(llamadas==2,"máximo un reintento");
                exige(opciones.remove("interpolation_distance").toString().equals("15"),"segundo ajuste");
                exige(original.similar(q),"conservar todos los puntos y márgenes");
            }
            String tipo=llamadas==1?primero:segundo;
            if (tipo.equals("fallo")) throw new IllegalStateException("Map Match algorithm failed to find path");
            if (tipo.equals("sin mapa")) throw new IllegalStateException("map tiles missing");
            if (tipo.equals("vacio")) return "{}";
            if (tipo.equals("error")) return new JSONObject().put("error","Map Match algorithm failed to find path").toString();
            JSONArray puntos=q.getJSONArray("shape");
            for (int i=0;i<puntos.length();i++) {
                puntos.getJSONObject(i).put("type","matched").put("edge_index",0)
                    .put("distance_from_trace_point",tipo.equals("lejos")?12:0);
            }
            JSONArray alts=new JSONArray();
            if (tipo.equals("paralela")) alts.put(new JSONObject().put("confidence_score",0.85));
            JSONObject via=new JSONObject().put("way_id",31).put("use","track")
                .put("travel_mode",tipo.equals("a pie")?"pedestrian":"bicycle");
            return new JSONObject().put("matched_points",puntos).put("edges",new JSONArray().put(via))
                .put("alternate_paths",alts).put("confidence_score",1).toString();
        }
    }
    static void caso(String uno,String dos,int n,int acc,int esperado,boolean valida) throws Exception {
        List<double[]> gps=new ArrayList<>();
        for(int i=0;i<n;i++) gps.add(new double[]{i*5./111195,0});
        Motor motor=new Motor(uno,dos);
        Solicitud q=new Solicitud(8000,BTT,1,5,0,acc,gps,List.of(),1);
        CaminoLibre.Via v=CaminosDesvio.camino(q,motor);
        exige((v!=null)==valida && (!valida||v.id()==31),uno+" y "+dos+" vía incorrecta");
        exige(motor.llamadas==esperado,uno+" y "+dos+" número de consultas");
    }
    public static void main(String[] args) throws Exception {
        caso("ok","fallo",7,5,1,true);
        for (String falta:List.of("fallo","error","vacio")) {
            caso(falta,"ok",7,5,2,true);
            caso(falta,"fallo",7,5,2,false);
            caso(falta,"ok",7,12,1,false);
            caso(falta,"ok",3,5,1,false);
        }
        caso("sin mapa","ok",7,5,1,false);
        for (String rechazo:List.of("paralela","lejos","a pie")) {
            caso(rechazo,"ok",7,5,1,false);
            caso("fallo",rechazo,7,5,2,false);
        }
        System.out.println("OK: reintento limitado, perfil, señal y vías alternativas");
    }
}
"""
with tempfile.TemporaryDirectory() as carpeta:
    prueba = Path(carpeta) / "Ajuste.java"
    prueba.write_text(codigo, encoding="utf-8")
    clases = [paquete / (nombre + ".java") for nombre in
              ("GuiaDinamica", "CaminoLibre", "ControlDesvio", "CaminosDesvio")]
    subprocess.run(["javac", "-cp", jar, "-d", carpeta, *clases, prueba], check=True)
    subprocess.run(["java", "-cp", os.pathsep.join((carpeta, str(jar))),
                    "com.trabakutik.gps.Ajuste"], check=True)

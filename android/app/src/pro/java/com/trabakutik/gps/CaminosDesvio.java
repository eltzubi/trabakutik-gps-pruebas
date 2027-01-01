package com.trabakutik.gps;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.*;
import static com.trabakutik.gps.GuiaDinamica.*;

/** Adaptador de Valhalla local. Nunca envía ni guarda posiciones. */
final class CaminosDesvio {
    interface Motor {
        String traza(String json) throws Exception;
        String calcula(String json) throws Exception;
    }
    private static JSONObject punto(double[] p) throws Exception {
        return new JSONObject().put("lat",p[0]).put("lon",p[1]);
    }
    private static JSONObject perfil(Solicitud q) throws Exception {
        String modo=q.perfil()==2?"bicycle":"pedestrian";
        JSONObject opciones=new JSONObject().put("use_ferry",0);
        if(q.perfil()==2)opciones.put("bicycle_type","Mountain");
        return new JSONObject().put("costing",modo).put("costing_options",new JSONObject().put(modo,opciones));
    }
    private static double[] coord(JSONArray xy) throws Exception {
        double lat=xy.getDouble(1),lon=xy.getDouble(0);
        if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))throw new IllegalArgumentException();
        return new double[]{lat,lon};
    }
    private record Ajuste(double[] punto,JSONObject via) {}
    static CaminoLibre.Via camino(Solicitud q,Motor motor)throws Exception{
        Ajuste ajuste=reconoce(q,motor);
        if(ajuste==null)return null;
        JSONObject via=ajuste.via();
        long id=via.optLong("way_id",0);
        if(id<=0)return null;
        JSONArray nombres=via.optJSONArray("names");
        String nombre=nombres==null?"":nombres.optString(0,"").trim();
        if(nombre.isEmpty())nombre=switch(via.optString("use")){
            case "track" -> "Pista";
            case "path","footway","bridleway" -> "Sendero";
            case "cycleway" -> "Vía ciclista";
            case "road" -> "Carretera o calle";
            default -> "Camino sin nombre";
        };
        return new CaminoLibre.Via(id,nombre.length()>60?nombre.substring(0,59)+"…":nombre);
    }
    // A veces Meili no encuentra una secuencia entre las aristas de la huella.
    // Reagrupar las mismas muestras una sola vez. Una respuesta dudosa nunca se
    // sustituye buscando otra que guste más. Los dos intentos son una sola lectura.
    private static JSONObject ajusta(JSONObject peticion,Solicitud q,Motor motor) throws Exception {
        for(int intento=0;intento<2;intento++){
            if(intento==1){
                if(!(q.precision()>0&&q.precision()<=8)||q.huella().size()<6
                  ||!(distancia(q.huella().get(0),q.ultimo())>=20))return null;
                peticion.getJSONObject("trace_options").put("interpolation_distance",15);
            }
            String texto;
            try{texto=motor.traza(peticion.toString());}
            catch(Exception e){
                if(!falloAjuste(e.getMessage()))return null;
                continue;
            }
            JSONObject datos=new JSONObject(texto);
            if(datos.has("matched_points"))return datos;
            if(datos.length()!=0&&!falloAjuste(datos.optString("error")))return null;
        }
        return null;
    }
    private static boolean falloAjuste(String error){
        return error!=null&&(error.contains("Map Match algorithm failed to find path")
            ||error.contains("map_snap algorithm failed to snap"));
    }
    private static Ajuste reconoce(Solicitud q, Motor motor) throws Exception {
        JSONArray gps=new JSONArray();
        for(double[] p:q.huella())gps.put(punto(p));
        JSONObject peticion=perfil(q).put("shape",gps).put("best_paths",2).put("shape_match","map_snap")
            .put("trace_options",new JSONObject().put("search_radius",24).put("gps_accuracy",Math.max(4,q.precision())));
        JSONObject r=ajusta(peticion,q,motor);
        if(r==null||r.optJSONArray("matched_points")==null)return null;
        JSONArray matches=r.getJSONArray("matched_points"),alts=r.optJSONArray("alternate_paths");
        int n=matches.length();
        if(n<3||n!=gps.length()||r.optDouble("confidence_score",0)<0.7)return null;
        for(int i=0;alts!=null&&i<alts.length();i++)
            if(alts.getJSONObject(i).optDouble("confidence_score",1)>=0.7)return null;
        for(int i=n-3;i<n;i++){
            JSONObject m=matches.getJSONObject(i);
            String tipo=m.getString("type");
            if(!("matched".equals(tipo)||"interpolated".equals(tipo))
              ||m.getDouble("distance_from_trace_point")>Math.min(10,q.precision()+3)
              ||m.optBoolean("begin_route_discontinuity")||m.optBoolean("end_route_discontinuity"))return null;
        }
        JSONObject actual=matches.getJSONObject(n-1);
        JSONObject via=r.getJSONArray("edges").getJSONObject(actual.getInt("edge_index"));
        if(!via.getString("travel_mode").equals(q.perfil()==2?"bicycle":"pedestrian")
            ||via.optBoolean("roundabout")||via.optBoolean("toll")||via.optInt("sac_scale")>1
            ||"ferry".equals(via.optString("use"))||"none".equals(via.optString("traversability")))return null;
        double[] aqui={actual.getDouble("lat"),actual.getDouble("lon")};
        if(distancia(q.ultimo(),aqui)>Math.min(10,q.precision()+3))return null;
        return new Ajuste(aqui,via);
    }
    private static Opcion lee(Solicitud q,Meta meta,JSONObject r,double[] aqui) throws Exception {
        double largo=r.getDouble("distance");
        if(!(largo>0&&largo<=3500))return null;
        JSONArray puntos=r.getJSONObject("geometry").getJSONArray("coordinates");
        if(puntos.length()<2||puntos.length()>5000)return null;
        List<double[]> forma=new ArrayList<>();
        for(int i=0;i<puntos.length();i++)forma.add(coord(puntos.getJSONArray(i)));
        if(distancia(aqui,forma.get(0))>4)return null;
        List<Nudo> nudos=new ArrayList<>();
        JSONArray tramos=r.getJSONArray("legs");
        if(tramos.length()!=1)return null;
        JSONArray pasos=tramos.getJSONObject(0).getJSONArray("steps");
        if(pasos.length()<2)return null;
        for(int i=0;i<pasos.length();i++){
            JSONObject paso=pasos.getJSONObject(i);
            if(!paso.getString("mode").equals(q.perfil()==2?"cycling":"walking"))return null;
            String tipo=paso.getJSONObject("maneuver").getString("type");
            if(tipo.contains("roundabout")||tipo.contains("rotary")||tipo.contains("ramp")
              ||"uturn".equals(paso.getJSONObject("maneuver").optString("modifier")))return null;
            JSONArray cruces=paso.getJSONArray("intersections");
            for(int j=0;j<cruces.length();j++){
                JSONObject cruce=cruces.getJSONObject(j);
                int k=cruce.getInt("geometry_index");
                if(k<0||k>=forma.size()||distancia(coord(cruce.getJSONArray("location")),forma.get(k))>3)return null;
                if(k==0||k==forma.size()-1)continue;
                int salida=cruce.getInt("out"),entrada=cruce.getInt("in"),permitidas=0;
                JSONArray permisos=cruce.getJSONArray("entry"),rumbos=cruce.getJSONArray("bearings");
                if(salida==entrada||!permisos.getBoolean(salida)||permisos.length()!=rumbos.length())return null;
                boolean dudosa=false;
                for(int s=0;s<permisos.length();s++){
                    if(s==entrada||!permisos.getBoolean(s))continue;
                    permitidas++;
                    if(s!=salida&&Math.abs(giro(rumbos.getDouble(salida),rumbos.getDouble(s)))<25)dudosa=true;
                }
                nudos.add(new Nudo(k,permitidas,dudosa));
            }
        }
        return interpreta(q,meta,forma,nudos);
    }
    static List<Opcion> busca(Solicitud q,Motor motor) throws Exception {
        List<Opcion> resultado=new ArrayList<>();
        Ajuste ajuste=reconoce(q,motor);
        if(ajuste==null)return resultado;
        double[] aqui=ajuste.punto();
        for(Meta meta:q.metas()){
            JSONArray puntos=new JSONArray().put(punto(aqui).put("heading",(int)q.rumbo())
                .put("heading_tolerance",48).put("radius",10)).put(punto(meta.punto()).put("radius",10));
            JSONObject pide=perfil(q).put("locations",puntos).put("format","osrm").put("shape_format","geojson")
                .put("units","kilometers").put("directions_type","maneuvers").put("alternates",1);
            String respuesta;
            try{respuesta=motor.calcula(pide.toString());}
            catch(Exception sinEnlace){continue;}
            JSONObject datos=new JSONObject(respuesta);
            JSONArray rutas=datos.optJSONArray("routes");
            if(!"Ok".equals(datos.optString("code"))||rutas==null)continue;
            for(int i=0;i<rutas.length();i++){
                Opcion o=lee(q,meta,rutas.getJSONObject(i),aqui);
                if(o!=null)resultado.add(o);
            }
        }
        return resultado;
    }
}

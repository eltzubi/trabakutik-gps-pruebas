
// El almacenamiento antiguo mezcla href del catálogo y fechas de creación locales.
function idsHistorial(valores){
 if(!Array.isArray(valores))return [];
 return [...new Set(valores.filter(id=>typeof id==='string'?id.length>0:Number.isFinite(id)&&id>0))].slice(0,12);
}
function rutasRecientes(valores,catalogo,propias){
 const resultado=[];
 for(const id of idsHistorial(valores)){
  const indice=catalogo.findIndex(t=>t.href===id);
  if(indice>=0){resultado.push({indice});continue}
  const item=propias.find(r=>r?.created===id);
  if(item&&Array.isArray(item.points)&&item.points.length>1)resultado.push({item});
 }
 return resultado;
}
if(typeof module==='object'&&module?.exports)module.exports={idsHistorial,rutasRecientes};

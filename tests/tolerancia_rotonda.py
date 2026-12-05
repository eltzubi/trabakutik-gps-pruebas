#!/usr/bin/env python3
from pathlib import Path
import subprocess,tempfile
root=Path(__file__).resolve().parents[1]
pkg=root/'android/app/src/main/java/com/trabakutik/gps'
java=r'''
package com.trabakutik.gps;
class TestAnillo {
 static void require(boolean v){if(!v)throw new AssertionError();}
 public static void main(String[] args){
  double lat=43.2,lon=-2.5,r=30;
  require(ToleranciaRotonda.enAnillo(lat,lon,r,lat+30/111195.0,lon,5,40));
  require(ToleranciaRotonda.enAnillo(lat,lon,r,lat-30/111195.0,lon,5,-40));
  require(!ToleranciaRotonda.enAnillo(lat,lon,r,lat+55/111195.0,lon,5,40));
  require(!ToleranciaRotonda.enAnillo(lat,lon,r,lat,lon,5,40));
  require(!ToleranciaRotonda.enAnillo(lat,lon,r,lat+30/111195.0,lon,25,40));
  require(!ToleranciaRotonda.enAnillo(lat,lon,r,lat+30/111195.0,lon,5,500));
 }
}
'''
with tempfile.TemporaryDirectory() as temp:
 p=Path(temp)/'TestAnillo.java';p.write_text(java)
 subprocess.run(['javac','-d',temp,str(pkg/'NavigationMetrics.java'),str(pkg/'ToleranciaRotonda.java'),str(p)],check=True)
 subprocess.run(['java','-cp',temp,'com.trabakutik.gps.TestAnillo'],check=True)

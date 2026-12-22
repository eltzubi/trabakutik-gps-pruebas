# Google Play: lo que se averiguó el 7 de diciembre de 2026 (para MÁS ADELANTE)

El autor lo dejó claro: **Google Play es para más adelante**. Esto no es un plan ni una decisión, solo lo que
siete lecturas del código y una búsqueda dejaron apuntado para no repetirlo. Cada afirmación lleva su fuente:
**[código]** leído en el repositorio; **[web]** resumen de una búsqueda sobre la documentación oficial (las
páginas oficiales NO se abrieron enteras, así que hay que releerlas el día que se haga); **[previo]**
conocimiento sin verificar. Las normas de Google cambian: nada de esto vale sin volver a comprobarlo.

## Decisiones que el autor aún no ha tomado
- Qué app se sube: la pública (`com.trabakutik.gps`), la de aprendizaje (`.aprendizaje`) o una nueva. Un
  `applicationId` es definitivo una vez publicado.
- Si lo aprendido se queda siempre en el móvil o puede enviarse (cambia la política de privacidad).
- Tipo de cuenta de Google Play (personal u organización).

## Lo que hoy NO está listo (todo [código])
- Solo hay compilaciones **debug**: no hay `buildTypes.release`, ni R8/minify, ni `bundleRelease` (el `.aab` que pide
  Play). La firma es una llave fija pensada para instalar sobre instalaciones sueltas; la llave antigua,
  que estuvo en el repositorio **público**, se retiró el 22 de diciembre de 2026 (ver `decisiones.md`).
- `targetSdk 35`. La rama `play-store/pruebas-internas` (antigua, v1.0.3, historia sin base común con main) ya usa 36 y
  trae un flujo `google-play-internal.yml` que sube un `.aab` como artefacto; **no debe fusionarse tal cual**, solo
  sirve de idea.
- Permisos del manifiesto: `SEND_SMS`, `USE_FULL_SCREEN_INTENT`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, ubicación
  fina y servicio en primer plano de tipo ubicación. No declara `ACCESS_BACKGROUND_LOCATION`.
- No hay política de privacidad en ninguna rama. No hay pruebas instrumentadas ni en dispositivo (solo Python sobre el
  código fuente, Node y `lintDebug`).

## Riesgos que el informe encontró (con fuente)
1. **`SEND_SMS` (el SOS)**: [web] la política de SMS/registro de llamadas lo reserva a apps que son el gestor
   predeterminado, con excepciones caso por caso mediante formulario de declaración; alternativa: abrir la app de
   mensajes con un Intent y que el usuario pulse Enviar. Es el bloqueo principal, y el SOS automático tras caída
   quedaría con aprobación incierta.
2. **Cuenta personal**: [web] las creadas desde el 13/11/2023 necesitan una prueba cerrada con 12 testers durante
   14 días antes de pedir producción; las de organización no.
3. **Nivel de API objetivo**: [web] apps nuevas y actualizaciones deben apuntar a API 36 desde el 31/08/2026.
4. **Formato**: [previo] Play exige Android App Bundle para apps nuevas y Play App Signing (la llave actual pasaría a
   ser de subida). Fuente encontrada: solo un blog de 2021; verificar.
5. **Declaraciones en Play Console**: [web] servicio en primer plano (ubicación), ubicación precisa, seguridad de los
   datos, política de privacidad en la ficha y dentro de la app.
6. **Pantalla completa y exclusión de batería**: [previo] `USE_FULL_SCREEN_INTENT` solo se admite para llamadas y
   alarmas; `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` se rechaza salvo casos concretos. Sin fuente de búsqueda.
7. **El puente JavaScript del WebView, la clasificación de contenido y el SOS como app de emergencia**: [previo], sin
   fuente.

## Herramientas encontradas en el catálogo (no instaladas)
«Mobile Release Check: Play and App Store Readiness» (revisa SDK objetivo, firma de depuración, permisos, claves),
«Android Emulator QA Plugin» (requiere emulador), «appfoyer» (redacta política de privacidad y páginas de tienda,
pero es un servidor remoto: enviaría código fuera). Instalar cualquiera requiere el visto bueno del autor.

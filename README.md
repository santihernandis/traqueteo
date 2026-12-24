# 🚂 Traqueteo

Juego de trenes por turnos para 2 a 5 personas, cada una con su móvil: roba cartas,
tiende vías por España y Portugal o por el metro de Madrid y cumple tus billetes secretos.

**Jugar:** https://santihernandis.github.io/traqueteo/

## Cómo se juega
1. Una persona escribe su nombre y pulsa **Crear sala**.
2. Las demás escanean el QR, abren el enlace o escriben el código.
3. El anfitrión pulsa **Empezar**. Las reglas están en **Cómo se juega**.

## En la tele
Abre la web en un ordenador conectado a la tele (o en el navegador de la tele), escribe el código
de la sala y pulsa **Usar esta pantalla como tele**. Solo muestra lo que es público.

## Cómo funciona
- Web estática. El móvil del anfitrión guarda la partida y aplica las reglas.
- Los móviles se comunican por un servidor MQTT público y gratuito (EMQX; si no responde, HiveMQ).
  No tiene garantías de servicio.
- El anfitrión debe tener el juego abierto en pantalla para que los demás puedan jugar.
  Si bloquea el móvil o recarga, la partida sigue al volver.
- Los mensajes no van cifrados. Es un juego entre amigos: quien sepa programar y tenga el
  código de la sala podría hacer trampas.

## Desarrollo
`node --test` prueba las reglas (`juego.js`). El mapa y los billetes están en `mapa.js`.

## Publicar con GitHub Pages
La web se publica desde la rama `gh-pages`. Para actualizarla: `git push origin main main:gh-pages`.

## Créditos
[MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT, ver `LICENSE-mqtt.md`) y
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase (MIT).

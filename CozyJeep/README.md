# Huckepack

Ein gemütliches 3D-Fahrspiel: Mit einem Jeep über eine Insel mit sieben Biomen fahren und Kisten ausliefern, die mit Spanngurten und Expandern auf dem Dach festgezurrt sind.

- Grafik: [Three.js](https://threejs.org) 0.187
- Physik: [Jolt Physics](https://github.com/jrouwe/JoltPhysics), als WebAssembly über [JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js) 1.1.2 (offizieller Browser-Port derselben Bibliothek)

## Starten

```
npm install
npm start      # http://localhost:8080
npm test       # Autopilot fährt alle 12 Straßen mit voller Ladung ab
node tests/sim.mjs 0,4 14 --ohne-gurte   # Vergleich ohne Gurte
```

Kein Build-Schritt. `index.html` braucht nur einen Webserver und Internet für die CDN-Bibliotheken.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/world.js` | Insel, Biome, Straßen, Fluss, Bewuchs (nur Daten) |
| `js/physics.js` | Jolt: Höhenfeld, Fahrzeug, Kisten, Kräfte der Gurte, Auftrieb |
| `js/cargo.js` | Kistentypen, Packen auf dem Dach, Gurtmodell |
| `js/terrain.js`, `flora.js`, `towns.js`, `jeep.js`, `sky.js`, `fx.js` | Darstellung |
| `js/audio.js` | Erzeugte Klänge und Musik |
| `js/main.js` | Spielablauf, Kamera, Eingabe, Oberfläche |

## Wie die Gurte funktionieren

Jede Kiste ist ein eigener dynamischer Körper. Ein Gurt liegt in einer senkrechten Ebene zwischen zwei Ankern am Dachträger; sein Weg ist die obere konvexe Hülle aller Kistenquerschnitte in dieser Ebene. Aus der Dehnung folgt die Zugkraft, die an jedem Knick auf die Kiste und an den Ankern auf den Jeep wirkt. Spanngurte sind steif, setzen sich mit der Zeit und rutschen bei Überlast. Expander sind weich und federn.

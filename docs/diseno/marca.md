# Marca BlackHellHeim (documento de diseño)

Versión: 2 (propuesta aprobada por David) · Fecha: 2026-11-12

## 1. Identidad
- Nombre visible: BlackHellHeim
- Frase corta: Playeras con alma mexicana
- Tono de voz: oscuro, orgulloso, directo, con humor mexicano
- Idioma de la interfaz: español de México
- Estética: oscura con alma mexicana. Inspiración general en el cartel de lucha libre, el papel picado, la talavera y el Día de Muertos. Todo se dibuja con elementos originales; no se copia ninguna marca, personaje ni ilustración existente.

## 2. Paleta v3 «Catedral nocturna» (solo modo oscuro)
| Uso | Token | Color |
|---|---|---|
| Primario (botones): carmesí | primario / primario-hover | #B01030 / #8E0C26 |
| Acento (enlaces, foco): plata hueso | acento | #DDD5E3 |
| Detalle: violeta de vitral | turquesa (nombre heredado) | #A98FEA |
| Ornamento y brillo (no texto) | sangre | #E2415C |
| Fondos | fondo / fondo-profundo / tarjeta / elevada | #0A080C / #050406 / #141118 / #1D1823 |
| Texto / secundario | texto / texto-secundario | #ECE7EE / #A99FB3 |
| Bordes | borde | #34293B |
| Éxito / Error / Aviso | exito / error / aviso | #52C08A / #FF7A88 / #E6B450 |
- Los errores siempre llevan icono y texto, no solo color. El carmesí no se usa como texto pequeño.

## 3. Tipografía (SIL OFL, autoalojadas con @fontsource, sin CDN)
- Títulos: Cinzel (variable, serif inscripcional), en mayúsculas con tracking amplio.
- Logo y acentos góticos: Pirata One (blackletter), solo en el logotipo y el hero.
- Texto: Inter (peso variable). Base 16 px.

## 4. Logo y monograma
- Logo principal: provisional, en texto con la fuente de títulos ("BLACKHELLHEIM"), en SVG, archivo docs/diseno/logo.svg
- Monograma: "BH" dentro de un escudo con borde recortado tipo papel picado, SVG propio y original, archivo docs/diseno/monograma.svg (provisional)
- Elemento decorativo: franja repetible tipo papel picado, hecha en SVG propio, para separadores y bordes
- Icono de la PWA: se genera desde el monograma, en 192x192 y 512x512, con versión maskable
- Todo lo marcado como provisional se sustituirá más adelante sin cambiar la interfaz

## 5. Forma de los componentes
- Esquinas: redondeadas leves (4 px)
- Sombras: ninguna; la separación se hace con bordes de 1 px
- Botones: primario relleno; secundario con contorno del color de borde
- Foco visible en todos los elementos interactivos, con el color de acento
- Precios en pesos mexicanos (MXN), formato es-MX

## 6. Reglas para el agente
- Usar solo estos colores, fuentes y activos; no inventar otros.
- Lo marcado como provisional se anota como tal; no tratarlo como definitivo.
- Fuentes e imágenes: solo con licencia libre; registrar la licencia.
- No reproducir marcas, personajes ni ilustraciones existentes, aunque sean mexicanas o de películas.

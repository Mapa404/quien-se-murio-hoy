# ¿Quién se murió hoy?

Web que muestra las figuras públicas argentinas que fallecieron en el día, con foto, fecha de nacimiento, edad y las notas de los diarios que lo informaron.

## Cómo funciona

1. **GitHub Actions** corre `scripts/actualizar.mjs` cada media hora.
2. El script lee los RSS de Infobae, Clarín, La Nación, Página/12, Perfil, Ámbito, TN y búsquedas de Google News.
3. Detecta titulares de fallecimientos ("Murió…", "Falleció…", "Adiós a…") y extrae el nombre. Descarta aniversarios, familiares ("murió el padre de…") y hechos policiales.
4. Busca a la persona en Wikipedia/Wikidata. **Solo se publica si tiene artículo**: así la lista queda limitada a figuras públicas. De ahí salen nacimiento, descripción, nacionalidad y foto con licencia libre (Wikimedia Commons).
5. Guarda todo en `data/muertes.json` (últimos 60 días) y hace commit en la rama `datos`. La web (HTML + CSS + JS, sin build) lee ese archivo.

Si Wikipedia todavía no cargó la fecha de muerte, la ficha aparece como *sin confirmar* y usa la fecha de la primera nota.

## Correr a mano

```bash
node scripts/actualizar.mjs
```

También se puede disparar desde **Actions → Actualizar fallecimientos → Run workflow**.

## Deploy

Sitio estático: Vercel o GitHub Pages, sin configuración. La web lee los datos directo de la rama `datos` del repo. Esa rama tiene los deploys de Vercel desactivados, así que las actualizaciones automáticas no consumen el límite de 100 deploys por día del plan gratuito (los deploys cancelados por `ignoreCommand` también cuentan). `data/muertes.json` en `main` queda como copia de respaldo.

# Datos de ¿Quién se murió hoy?

Esta rama solo guarda `data/muertes.json`. La actualiza la GitHub Action cada media hora y la web la lee directo desde acá.

Está separada de `main` para que los commits de datos no generen deploys en Vercel (el plan gratuito tiene un límite de 100 por día, y hasta los deploys cancelados cuentan). El `vercel.json` de esta rama desactiva los deploys.

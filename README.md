# Garpen

Dividí gastos de planes con amigos al toque, sin registro y 100% offline. Pensada para usar desde el celular en el momento o en el viaje de regreso.

## Funcionalidades

- **Sin cuentas ni registro:** abrís la app, creás el plan y cargás gastos al instante.
- **100% Offline (PWA):** instalable en la pantalla de inicio; los planes y contactos frecuentes se guardan localmente en el dispositivo.
- **Subgrupos automáticos (`11 → 8 → 5`):** detecta y recuerda los subgrupos que ya usaste en un plan (`Todos`, `Último grupo`, `Grupo de X`) para no destildar personas una y otra vez.
- **Carga rápida de participantes:** pegado inteligente de listas de WhatsApp (numeradas, con comas, saltos de línea o emojis), reutilización de grupos previos y agenda local de amigos frecuentes con Alias/CBU/CVU.
- **Suma rápida inline:** ingresá `40000+24000` directo en el campo de monto sin salir a la calculadora.
- **Cálculo exacto y liquidación mínima:** aritmética entera en centavos, reparto determinista de restos, múltiples pagadores, montos exactos y simplificación de deudas (cancelaciones exactas + greedy).
- **Resumen para WhatsApp y enlace de solo lectura:** genera el texto listo para compartir (con Alias/CBU/CVU solo de quienes cobran) y un enlace comprimido `#v=...` sin backend con selector **"¿Quién sos?"** y filtro **"Tus gastos"**.

## Stack tecnológico

- React 19 + TypeScript (strict) + Vite 6
- Tailwind CSS v4 + Lucide React
- Zustand + `localStorage` (`PlanRepository`)
- `lz-string` (links de solo lectura autocontenidos)
- `vite-plugin-pwa` (manifest + service worker)
- Vitest

## Comandos

```bash
npm install      # Instalar dependencias
npm run dev      # Servidor de desarrollo
npm run test     # Ejecutar tests unitarios
npm run build    # Build de producción + PWA en dist/
npm run preview  # Vista previa local del build
```

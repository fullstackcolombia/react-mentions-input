# react-mentions-input 💬

**Menciones para cajas de texto en React**: `@personas`, `#etiquetas` o el disparador que quieras,
sobre un `<textarea>` o `<input>` real, guardadas en un solo texto.

[English](https://github.com/fullstackcolombia/react-mentions-input/blob/main/README.md)

![Caja con dos menciones resaltadas y la lista de sugerencias, tema claro](https://unpkg.com/@fullstackcolombia/react-mentions-input@0.1.1/docs/light.png)

![La misma caja en tema oscuro](https://unpkg.com/@fullstackcolombia/react-mentions-input@0.1.1/docs/dark.png)

## DEMO

Pruébalo en tu navegador: **[probar-plugins.vercel.app/react-mentions-input](https://probar-plugins.vercel.app/react-mentions-input)**

## Características

- Varios disparadores, listas fijas o desde el servidor, y creación de elementos nuevos.
- Menciones atómicas, deshacer y rehacer, copiar y pegar entre cajas.
- Formularios (`name`, `required`, `reset`), envío con Enter y lectura en el servidor.
- Temas claro, oscuro y automático; español e inglés. Sin dependencias. React 18 y 19.

## Instalación

```bash
npm install @fullstackcolombia/react-mentions-input
```

## Inicio rápido

```tsx
import { MentionsInput } from '@fullstackcolombia/react-mentions-input';
import '@fullstackcolombia/react-mentions-input/styles.css';

const personas = [{ id: 'u1', label: 'Ana Ruiz', description: 'Diseño' }];

export function Comentario() {
  return (
    <MentionsInput
      locale="es"
      aria-label="Comentario"
      placeholder="Escribe @ para mencionar"
      triggers={[{ char: '@', name: 'Personas', items: personas }]}
      onChange={(valor) => console.log(valor)} // "Hola @[Ana Ruiz](u1) "
    />
  );
}
```

## Usos frecuentes

Mostrar un texto guardado:

```tsx
import { MentionsText } from '@fullstackcolombia/react-mentions-input';

export function Mensaje({ valor }: { valor: string }) {
  return <MentionsText value={valor} />;
}
```

Leer las menciones en el servidor:

```ts
import { parseMentions, toPlainText } from '@fullstackcolombia/react-mentions-input/server';

export function leer(valor: string) {
  return {
    ids: parseMentions(valor, ['@']).map((mencion) => mencion.id),
    resumen: toPlainText(valor, ['@']).slice(0, 120),
  };
}
```

> ⚠️ **Los ids vienen del cliente.** Antes de guardar o notificar, valídalos contra los usuarios
> que puede ver quien escribe (misma empresa, mismo proyecto).

## Cosas a tener en cuenta

- El `value` controlado se debe actualizar en el mismo ciclo que `onChange`.
- Un disparador propio (fuera de `@ # $ % & + / = ^`) se debe pasar también al leer.
- Los datos guardados con el marcado por defecto de `react-mentions` se leen sin convertir.
- Aún sin probar a mano: IME, lectores de pantalla, Safari y móvil real.

La referencia completa (props, ref, temas, teclado y migración) está en el
[README en inglés](https://github.com/fullstackcolombia/react-mentions-input/blob/main/README.md#-api-reference).

## Licencia

MIT © [FullStack Colombia](https://fullstackcolombia.com) · También nuestro:
[react-image-markup](https://www.npmjs.com/package/@fullstackcolombia/react-image-markup)

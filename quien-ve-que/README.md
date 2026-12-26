# Quién ve qué

Dos organizaciones comparten una base de datos. La revisión entra como cada persona, intenta once cosas y compara lo que pasó con lo que debía pasar. [Abrir](https://jvictormaynard.github.io/demos/quien-ve-que/).

## Los cinco fallos

- Una regla que solo pregunta si la persona entró, no de qué organización es
- Un resumen (vista) que lee las tablas con los permisos de quien lo creó
- Una persona que puede cambiar su propio rol
- Un desembolso que apunta al proyecto de otra organización
- Una función con acceso total que no pregunta quién la llama

El último abre dos puertas, así que son seis intentos los que pasaban cuando no debían. Los otros cinco comprueban que los arreglos no rompen lo que sí debe funcionar y que nadie entra sin cuenta.

## Cómo está hecho

[esquema.sql](esquema.sql) es la base como llegó, [arreglos.sql](arreglos.sql) cierra los fallos y [pruebas.js](pruebas.js) tiene los intentos. La página y las pruebas usan los mismos archivos, sobre [PGlite](https://pglite.dev), un Postgres que corre en el navegador.

```
npm install
npm test
```

Hace falta Node 22. Son cinco pruebas; una quita los arreglos de uno en uno y exige que vuelva algún fallo.

No revisa el código de la aplicación, los archivos guardados fuera de la base ni las claves. Los datos son inventados. Hecho con Claude Code.

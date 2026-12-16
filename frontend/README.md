# Frontend — Férulas 3D Studio (Angular)

SPA en Angular 22 (standalone + signals) con Tailwind CSS v4, PrimeNG y un
visor 3D basado en three.js. Consume la API REST del [`backend/`](../backend/)
bajo `/api/...`.

## Development server

To start a local development server, run:

```bash
npm start
```

Abre `http://localhost:4200/`. La app se recarga automáticamente al editar
cualquier archivo fuente.

En desarrollo, la app llama directamente a `http://localhost:8000/api` (la
URL está en cada servicio, `src/app/servicio/*.service.ts`). Django permite
CORS desde `http://localhost:4200`, así que arranca primero el backend desde
`backend/ferulas3d/`.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

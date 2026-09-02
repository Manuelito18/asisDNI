<div align="center">

# asisDNI

**Sistema de gestión de asistencia y tesorería para el departamento de DNI de la iglesia**

Aplicación móvil (Android) construida con Expo / React Native y Supabase

</div>

---

## Tabla de contenidos

- [Descripción](#descripción)
- [Características](#características)
- [Tecnologías](#tecnologías)
- [Arquitectura del proyecto](#arquitectura-del-proyecto)
- [Requisitos previos](#requisitos-previos)
- [Configuración del entorno](#configuración-del-entorno)
- [Base de datos](#base-de-datos)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Compilación con EAS Build](#compilación-con-eas-build)
- [Guía de contribución](#guía-de-contribución)
- [Licencia](#licencia)

---

## Descripción

**asisDNI** es una aplicación móvil orientada a la administración del **departamento DNI**
de la iglesia. Permite registrar la asistencia de alumnos y miembros por clases y periodos,
gestionar la tesorería (ofrendas y transacciones con doble control) y generar reportes, todo
ello respaldado por un backend en **Supabase** con seguridad a nivel de base de datos
mediante políticas de acceso (RLS) por roles.

> 📱 **Plataforma soportada:** por el momento la aplicación se distribuye y prueba
> **exclusivamente en Android**. Los soportes de iOS y Web del stack Expo quedan fuera del
> alcance actual del proyecto.

La autenticación y la autorización se resuelven en la base de datos: los roles
(`admin`, `pastor`, `tesorero`, `maestro`, `asistente`) determinan qué operaciones puede
realizar cada usuario. El primer usuario registrado obtiene automáticamente el rol de
administrador.

## Características

- **Autenticación** con sesión persistente (Supabase Auth + almacenamiento local vía `expo-sqlite`).
- **Gestión de clases y periodos** académicos, con envío de sesiones sujeto a validaciones de integridad.
- **Gestión de miembros, alumnos y apoderados**, con carga de fotografías (galería/cámara).
- **Registro de asistencia** por clase y sesión.
- **Finanzas y tesorería**: transacciones y ofrendas con flujo de doble control.
- **Reportes** y exportación a CSV.
- **Auditoría** de acciones y **gestión de usuarios** para administradores.
- **Modo offline** con cola de operaciones cifrada y sincronización posterior.
- **Bloqueo de sesión** con autenticación biométrica (`expo-local-authentication`).
- Interfaz construida con **NativeWind v2** (Tailwind CSS) y tokens de marca centralizados en `tailwind.config.js`.

## Tecnologías

| Capa               | Tecnología                                         |
| ------------------ | -------------------------------------------------- |
| Framework          | Expo SDK 54 · React Native 0.81 · React 19.1       |
| Navegación         | Expo Router 6 (basada en archivos)                 |
| Backend / BD       | Supabase (PostgreSQL, Auth, Storage, RPC)          |
| Cliente de datos   | `@supabase/supabase-js`                            |
| Estilos            | NativeWind v2 · Tailwind CSS 3.3.2                 |
| Almacenamiento     | `expo-sqlite` · `expo-secure-store` · AsyncStorage |
| Calidad            | ESLint (flat config) · Prettier                    |
| CI/CD (builds)     | EAS Build                                          |
| Gestor de paquetes | pnpm (recomendado)                                 |

> El código de la aplicación está escrito en JavaScript (`.js` / `.jsx`). Toda la
> documentación funcional y los textos de interfaz se mantienen en español.

## Arquitectura del proyecto

```
asisDNI/
├── app/                     # Rutas (Expo Router)
│   ├── (auth)/              #   Login y registro (públicas)
│   ├── (tabs)/              #   Home, Clases, Miembros, Finanzas, Usuario
│   ├── (modals)/            #   Diálogos y vistas modales
│   └── _layout.js           #   Gate de sesión con Stack.Protected
├── src/
│   ├── screens/             # Implementación real de las pantallas
│   ├── components/
│   │   ├── ui/              #   Componentes reutilizables
│   │   └── panels/          #   Paneles de dominio
│   ├── auth/                # AuthContext (useAuth: session, profile, roles)
│   ├── offline/             # Contexto y sincronización offline
│   ├── hooks/ · lib/ · utils/ · theme/ · data/
├── services/
│   ├── supabase/            # Cliente Supabase y helpers de Storage
│   ├── api/subaseQuerrys/   # Consultas por dominio (clases, finanzas, miembros…)
│   ├── offline/             # Cola cifrada de operaciones pendientes
│   └── exportCsv.js         # Exportación de reportes
├── db/
│   └── nuevaDB.sql          # Fuente de verdad del esquema (tablas, RLS, RPC, buckets)
├── eas.json                 # Perfiles de build de EAS
└── app.json                 # Configuración de Expo
```

**Convenciones clave:**

- Las rutas bajo `app/` son envolventes delgadas; la lógica de UI vive en `src/screens/`.
- Las pantallas **nunca** invocan `supabase` directamente: todo acceso a datos pasa por
  `services/api/subaseQuerrys/`.
- El control de acceso se aplica en la base de datos (políticas RLS y funciones
  security-definer como `my_role()` o `is_class_staff()`), no en la interfaz.

## Requisitos previos

- [Node.js](https://nodejs.org/) ≥ 20
- [pnpm](https://pnpm.io/) (`corepack enable` o `npm i -g pnpm`)
- [Expo CLI](https://docs.expo.dev/get-started/installation/) (`pnpm global add expo` o vía `npx`)
- Una cuenta y un proyecto en [Supabase](https://supabase.com/)
- Para builds nativos locales: Android Studio (Android)
- Para builds en la nube: cuenta en [EAS](https://expo.dev/) y la CLI (`pnpm add -g eas-cli`)

## Configuración del entorno

1. Cree un proyecto en Supabase y obtenga la **URL** y la **clave anon/public** del
   panel _Project Settings → API_.
2. Copie la plantilla de variables y complete los valores:

   ```bash
   cp .env.example .env
   ```

   ```dotenv
   # .env
   EXPO_PUBLIC_SUPABASE_URL=https://<su-proyecto>.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=<su-clave-publishable>
   EXPO_PUBLIC_SENTRY_DSN=   # opcional, monitorización de errores
   ```

3. Las variables `EXPO_PUBLIC_*` son leídas en tiempo de compilación mediante
   `process.env` y quedan embebidas en el bundle. **No registre claves secretas
   (service_role) en el cliente.**

## Base de datos

El esquema completo (enums, tablas, políticas RLS, buckets de Storage, funciones RPC y un
trigger de auto-confirmación de correo solo para desarrollo) se define en
[`db/nuevaDB.sql`](db/nuevaDB.sql), que es la **única fuente de verdad**. No se utiliza
herramienta de migración automatizada:

1. Abra el **SQL Editor** de Supabase.
2. Ejecute el contenido de `db/nuevaDB.sql` sobre la base de datos del proyecto.
3. Para cambios posteriores, edite `db/nuevaDB.sql` y aplique el diff correspondiente en
   el SQL Editor.

> ⚠️ `nuevaDB.sql` incluye un bloque RESET **destructivo** (comentado). No lo active
> nunca sobre una base de datos con datos reales.

## Instalación y ejecución

```bash
# 1. Instalar dependencias (use pnpm; el proyecto mantiene pnpm-lock.yaml)
pnpm install

# 2. Configurar .env (ver sección anterior)

# 3. Arrancar el entorno de desarrollo de Expo
pnpm start

# Plataformas (Android es la plataforma objetivo actual)
pnpm run android   # expo run:android (compilación nativa local)

# Opcionales (no forman parte del alcance actual de la app):
# pnpm run ios     # requiere macOS + Xcode
# pnpm run web     # expo start --web

# Lint (aplica Prettier como regla de ESLint)
pnpm run lint
```

Al iniciar la aplicación, regístrese desde la pantalla de login: el primer usuario
cuenta con rol `admin` y puede crear y asignar el resto de roles desde
**Gestión de usuarios**.

## Compilación con EAS Build

El proyecto utiliza **EAS Build** con variables de entorno gestionadas desde la nube de
Expo. El perfil `preview` de `eas.json` referencia las variables mediante interpolación:

```json
"preview": {
  "android": { "buildType": "apk" },
  "env": {
    "EXPO_PUBLIC_SUPABASE_URL": "$EXPO_PUBLIC_SUPABASE_URL",
    "EXPO_PUBLIC_SUPABASE_KEY": "$EXPO_PUBLIC_SUPABASE_KEY"
  }
}
```

La referencia `$VARIABLE` se resuelve en tiempo de build contra los **Secrets/Variables de
EAS** del proyecto, de modo que las credenciales nunca quedan en el repositorio.

### Pasos

```bash
# 1. Iniciar sesión en Expo
eas login

# 2. Vincular el proyecto local con EAS (el projectId ya consta en app.json)
eas init

# 3. Registrar las variables de entorno en EAS (scope: proyecto)
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value "https://<su-proyecto>.supabase.co"
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_KEY  --value "<su-clave-anon>"

# (alternativa moderna) eas variables:create EXPO_PUBLIC_SUPABASE_URL --value "..." --environment production

# 4. Compilar según el perfil deseado (solo Android por el momento)
eas build --profile preview --platform android      # APK de prueba
eas build --profile preview3 --platform android     # Development Client
eas build --profile production --platform android   # Binario de producción

# 5. (Opcional) Publicar la actualización OTA
eas update --channel preview
```

Perfiles disponibles en `eas.json`:

| Perfil       | Propósito                                         |
| ------------ | ------------------------------------------------- |
| `preview`    | APK de Android con variables inyectadas desde EAS |
| `preview2`   | `assembleRelease` vía Gradle                      |
| `preview3`   | Development Client para depuración nativa         |
| `preview4`   | Distribución interna                              |
| `production` | Compilación para Google Play (Android)            |

## Guía de contribución

Las contribuciones son bienvenidas. Para mantener la consistencia del proyecto, siga este
flujo:

1. **Cree un fork** del repositorio y clone su copia:

   ```bash
   git clone https://github.com/manuelito18/asisDNI.git
   pnpm install
   ```

2. **Cree una rama** a partir de `main` con un nombre descriptivo:

   ```bash
   git checkout -b feature/gestion-de-reportes
   ```

3. **Respete las convenciones del código:**
   - Todo texto de interfaz, comentarios y documentación en **español**.
   - Use los tokens de color de `tailwind.config.js`; no escriba valores hexadecimales a
     mano.
   - El acceso a datos debe añadirse en `services/api/subaseQuerrys/`, nunca desde las
     pantallas.
    - Los cambios de esquema deben actualizarse en `db/nuevaDB.sql`, manteniéndola como
      reflejo exacto del estado de la base de datos.
   - El formato lo aplica **Prettier** a través de ESLint: ejecute `pnpm run lint` y
     corrija los avisos antes de entregar.

4. **Valide su cambio** en Android (`pnpm start` + `pnpm run android`, o Expo Go en un
   dispositivo Android) y compruebe que las políticas RLS cubren las nuevas consultas.

5. **Confirme con mensajes claros** (se recomienda el formato
   [Conventional Commits](https://www.conventionalcommits.org/)):

   ```bash
   git add <archivos>
   git commit -m "feat(finanzas): doble control en registro de ofrendas"
   git push origin feature/gestion-de-reportes
   ```

6. **Abra un Pull Request** describiendo el problema, la solución y las pruebas
   realizadas. Un mantenedor lo revisará y fusionará.

### Reportar incidencias

Abra un _issue_ indicando: versión de la app, dispositivo Android y versión de Android,
rol del usuario afectado, pasos de reproducción y —si es posible— el registro de error
correspondiente.

---

## Licencia

Este proyecto se distribuye bajo la licencia **MIT**. Consulte el archivo
[LICENSE](LICENSE) para más detalles.

<sub>Copyright © 2026 José Manuel Fernández Sandoval ([@manuelito18](https://github.com/manuelito18)) · Licencia MIT.</sub>

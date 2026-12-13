# Expense Manager

**Un espacio para registrar movimientos y entender tus finanzas personales.**

Expense Manager es una aplicación full-stack para registrar ingresos y gastos, consultar su evolución y generar informes. Combina una interfaz en Angular con una API REST en Spring Boot y almacenamiento en PostgreSQL.

> Proyecto personal orientado al aprendizaje y al uso local. Consulta las [consideraciones de seguridad](#seguridad-y-consideraciones) antes de utilizar datos reales.

## Funcionalidades

- **Transacciones:** creación, edición y eliminación de ingresos y gastos, con búsqueda, ordenación y paginación.
- **Dashboard:** balance, ingresos y gastos totales, indicadores y gráficos por categoría y evolución temporal.
- **Informes:** exportación del dashboard y del listado de transacciones a Excel y PDF.
- **Cuenta:** registro e inicio de sesión con JWT, edición del perfil, eliminación de transacciones y eliminación de la cuenta.
- **Interfaz:** tema claro y oscuro, guardado en el navegador.

## Tecnologías

| Área | Tecnologías |
| --- | --- |
| Frontend | Angular 20, TypeScript, Angular Material, Bootstrap y Chart.js |
| Exportación | ExcelJS y jsPDF |
| Backend | Java 17, Spring Boot 3.5.7, Spring Security y Spring Data JPA |
| Datos | PostgreSQL 15 |
| Contenedores | Docker Compose y Nginx |

```text
expense-manager/
├── backend/       # API Spring Boot, Maven Wrapper y Docker Compose
├── frontend/      # Aplicación Angular y configuración de Nginx
└── README.md
```

## Inicio con Docker

### Requisitos

- Docker con Docker Compose.
- OpenSSL para generar la clave JWT.

### 1. Configurar credenciales

Desde la raíz del repositorio:

```bash
cd backend
cp .env.example .env
```

Edita `backend/.env` y sustituye los valores `REPLACE_*` por valores propios. Compose utiliza `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` y `JWT_SECRET_KEY`; configura una contraseña de base de datos larga y única.

Genera una clave JWT en Base64 y copia el resultado en `JWT_SECRET_KEY`:

```bash
openssl rand -base64 48
```

Las variables `SPRING_DATASOURCE_*` del ejemplo solo son necesarias para ejecutar Spring Boot fuera de Compose. No compartas ni subas `.env`.

### 2. Construir y arrancar

Desde `backend/`:

```bash
docker compose up --build -d
docker compose ps
```

Abre `http://localhost:8080`, crea una cuenta y accede a la aplicación. La primera construcción puede tardar varios minutos. La aplicación espera a que PostgreSQL y el backend estén disponibles antes de iniciar el frontend.

Compose expone únicamente el frontend en `127.0.0.1:8080`. PostgreSQL y el backend solo son accesibles desde la red de Docker. Para utilizar otro puerto local, añade, por ejemplo, `APP_PORT=8081` en `backend/.env`.

Los datos se conservan en el volumen `pgdata`. Las variables `POSTGRES_*` inicializan la base de datos cuando ese volumen está vacío; cambiarlas después no modifica las credenciales de una base ya creada. Realiza copias de seguridad antes de actualizar o migrar datos.

Para consultar los registros o detener los contenedores sin borrar el volumen:

```bash
docker compose logs -f
docker compose stop
```

## Desarrollo local

Para el frontend se necesita Node.js compatible con Angular 20 y npm; por ejemplo, Node.js 20.19 o 22.12 como mínimo dentro de sus respectivas versiones principales.

Con la pila Docker anterior funcionando en el puerto predeterminado, ejecuta en otra terminal desde la raíz:

```bash
cd frontend
npm ci
npm start
```

Abre `http://localhost:4200`. El proxy de desarrollo reenvía `/api` a `http://localhost:8080`, donde Nginx lo dirige al backend. Si cambias `APP_PORT`, ajusta también `frontend/proxy.conf.json` para desarrollo.

Para ejecutar el backend fuera de Docker se necesita Java 17 y PostgreSQL accesible desde el equipo. Configura `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` y `JWT_SECRET_KEY` en el entorno. Compose no publica PostgreSQL en el host.

Desde `backend/`, si utilizas un `.env` de confianza con sintaxis compatible con una shell POSIX:

```bash
set -a
. ./.env
set +a
sh ./mvnw spring-boot:run
```

Copiar `.env` no exporta sus variables automáticamente. El Maven Wrapper incluido descarga Maven cuando es necesario. El frontend de desarrollo espera el backend en `localhost:8080`; detén primero el frontend de Compose si utiliza ese puerto.

Hibernate actualiza el esquema al arrancar. El inicializador crea los tipos «Gasto» e «Ingreso» si no existen categorías; las categorías opcionales más específicas no se precargan.

## API

La API utiliza JSON. Salvo los endpoints de autenticación, las peticiones requieren `Authorization: Bearer <token>`. En Docker, las rutas `/api` se sirven desde el mismo origen que el frontend.

| Método | Ruta | Autenticación | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Registrar usuario con `name`, `email` y `password`. |
| `POST` | `/api/auth/login` | No | Iniciar sesión con `email` y `password`; devuelve un token. |
| `GET` | `/api/expenses` | Sí | Obtener las transacciones del usuario. |
| `GET` | `/api/expenses/me` | Sí | Obtener las transacciones del usuario con un mensaje. |
| `POST` | `/api/expenses` | Sí | Crear una transacción. |
| `PUT` | `/api/expenses/{id}` | Sí | Actualizar una transacción propia. |
| `DELETE` | `/api/expenses/{id}` | Sí | Eliminar una transacción propia. |
| `POST` | `/api/expenses/reset` | Sí | Eliminar todas las transacciones propias. |
| `GET` | `/api/expenses/expense-categories` | Sí | Consultar categorías opcionales; admite `tipoId`. |
| `GET` | `/api/users/me` | Sí | Consultar el perfil. |
| `PUT` | `/api/users/me` | Sí | Actualizar el perfil. |
| `DELETE` | `/api/users/me` | Sí | Eliminar la cuenta y sus transacciones. |

## Build y pruebas

Desde `frontend/`:

```bash
npm run build
npm test -- --watch=false --browsers=ChromeHeadless
```

Las pruebas del frontend requieren Chrome o Chromium disponible para Karma.

Desde `backend/`:

```bash
sh ./mvnw -Dtest=SecurityBehaviorTests test
sh ./mvnw test
sh ./mvnw -DskipTests package
```

La prueba de contexto de Spring de la suite completa requiere variables de entorno válidas y una base de datos PostgreSQL accesible.

## Seguridad y consideraciones

- Las contraseñas nuevas usan bcrypt. Las contraseñas antiguas en MD5 o texto plano se migran al iniciar sesión correctamente; las cuentas que no vuelvan a entrar conservan su formato anterior. Una contraseña antigua de más de 72 bytes o una contraseña en texto plano de 32 caracteres hexadecimales necesita gestión manual, ya que el formato antiguo es ambiguo o excede el límite de bcrypt.
- Si una instalación anterior estuvo expuesta, considera comprometidas sus contraseñas y sus tokens: solicita el cambio de contraseña a todos los usuarios y rota `JWT_SECRET_KEY`. La migración automática no invalida una contraseña ya conocida por terceros.
- Las contraseñas nuevas deben tener al menos 8 caracteres y hasta 72 bytes en UTF-8. Las transacciones se consultan y modifican según el usuario autenticado; las respuestas no incluyen la entidad de usuario ni su contraseña.
- El token se guarda en `localStorage` y sigue siendo válido hasta su caducidad aunque se cambie la contraseña.
- Nginx limita los intentos de registro e inicio de sesión según la dirección del cliente que recibe.
- Revisa las dependencias con `npm audit`: ExcelJS mantiene dependencias transitivas con avisos de seguridad sin una actualización automática compatible. No se recomienda usar `npm audit fix --force` sin evaluar sus cambios incompatibles.
- `spring.jpa.hibernate.ddl-auto=update` no sustituye un sistema de migraciones ni una estrategia de copias de seguridad.

La configuración incluida está orientada al uso local y no está preparada para producción: requeriría, entre otras medidas, HTTPS, una estrategia de sesiones y revocación, protección de la infraestructura y una revisión de seguridad adicional.

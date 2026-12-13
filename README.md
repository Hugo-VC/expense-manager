# Expense Manager

**Un espacio para registrar movimientos y entender tus finanzas personales.**

Expense Manager es una aplicación full-stack que permite registrar ingresos y gastos, consultar su evolución y generar informes. Combina una interfaz en Angular con una API REST en Spring Boot y almacenamiento en PostgreSQL.

> Proyecto personal con limitaciones de seguridad y despliegue. Consulta la sección [Limitaciones y seguridad](#limitaciones-y-seguridad) antes de utilizarlo.

## Funcionalidades

- **Transacciones:** creación, edición y eliminación de ingresos y gastos, con búsqueda, ordenación y paginación.
- **Dashboard:** balance, ingresos y gastos totales, indicadores financieros y gráficos por categoría y evolución temporal.
- **Informes:** exportación del dashboard y del listado de transacciones a Excel y PDF.
- **Cuenta:** registro e inicio de sesión con JWT, edición del perfil, eliminación de transacciones y eliminación de la cuenta.
- **Interfaz:** tema claro y oscuro, guardado en el navegador.

## Tecnologías

| Área | Tecnologías |
| --- | --- |
| Frontend | Angular 20, TypeScript, Angular Material, Bootstrap y Chart.js |
| Exportación | ExcelJS, SheetJS y jsPDF |
| Backend | Java 17, Spring Boot 3.5.7, Spring Security y Spring Data JPA |
| Datos | PostgreSQL 15 |
| Infraestructura local | Docker Compose y Adminer |

El frontend utiliza componentes standalone de Angular. El backend expone una API REST protegida mediante tokens JWT.

## Estructura

```text
expense-manager/
├── backend/       # API Spring Boot, Maven Wrapper y Docker Compose
├── frontend/      # Aplicación Angular
└── README.md
```

## Requisitos

- Node.js compatible con Angular 20 y npm. Por ejemplo, Node.js 20.19 o 22.12 como mínimo dentro de sus respectivas versiones principales.
- Java 17 para ejecutar el backend en el equipo.
- Docker y Docker Compose para la base de datos.
- OpenSSL para generar la clave JWT.

El repositorio incluye Maven Wrapper; no es necesario instalar Maven globalmente.

## Inicio rápido

Los siguientes pasos usan Docker Compose para PostgreSQL y ejecutan el backend y el frontend en el equipo. Es la alternativa recomendada actualmente porque la construcción de la imagen del backend tiene una limitación descrita [más abajo](#docker-compose-completo).

### 1. Configurar el backend

Desde la raíz del repositorio:

```bash
cd backend
cp .env.example .env
```

Edita `backend/.env` en tu máquina:

1. Sustituye los valores `REPLACE_*` por credenciales locales. `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD` deben coincidir con `POSTGRES_USER` y `POSTGRES_PASSWORD`.
2. Mantén `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/expense_manager` para ejecutar Spring Boot fuera de Docker. El nombre de la base de datos debe coincidir con `POSTGRES_DB`.
3. Genera una clave JWT en Base64 con el siguiente comando y copia el resultado en `JWT_SECRET_KEY`:

   ```bash
   openssl rand -base64 48
   ```

No compartas ni subas el archivo `.env`. Utiliza valores propios y mantén la clave JWT en privado.

### 2. Iniciar PostgreSQL

Desde `backend/`:

```bash
docker compose up -d postgres
```

Espera a que PostgreSQL termine de arrancar antes de iniciar el backend. Los datos se conservan en el volumen de Docker Compose `pgdata`. Las variables `POSTGRES_*` inicializan la base de datos cuando el volumen está vacío; cambiar el archivo `.env` después no modifica las credenciales de una base ya creada.

### 3. Iniciar el backend

En una terminal, desde `backend/`, carga las variables y ejecuta Spring Boot:

```bash
set -a
. ./.env
set +a
sh ./mvnw spring-boot:run
```

Estos comandos usan una shell compatible con POSIX. Copiar `.env` no exporta sus variables automáticamente al proceso de Spring Boot: debes cargarlas como se muestra o configurarlas por otro medio. Antes de ejecutar `. ./.env`, comprueba que es un archivo de confianza y que sus valores respetan la sintaxis de la shell.

La API estará disponible en `http://localhost:8080`. Hibernate actualiza el esquema al arrancar y el inicializador crea los tipos «Gasto» e «Ingreso» si no existen categorías. Las categorías opcionales más específicas no se precargan.

### 4. Iniciar el frontend

En otra terminal, desde la raíz:

```bash
cd frontend
npm ci
npm start
```

Abre `http://localhost:4200`, crea una cuenta y accede a la aplicación. El frontend se conecta a `http://localhost:8080`.

### Docker Compose completo

El archivo [docker-compose.yml](backend/docker-compose.yml) define PostgreSQL, el backend y Adminer. La configuración prevista para ejecutar el backend en Docker requiere que `SPRING_DATASOURCE_URL` utilice `postgres` como host:

```text
jdbc:postgresql://postgres:5432/expense_manager
```

Después de configurar `backend/.env`, el comando previsto desde `backend/` es:

```bash
docker compose up --build
```

**Limitación actual:** en la comprobación realizada, la imagen `openjdk:17-jdk-slim` utilizada por el [dockerfile](backend/dockerfile) no estaba disponible en Docker Hub, por lo que la construcción del backend falló. Hasta actualizar esa imagen, utiliza el [inicio rápido](#inicio-rápido) con Spring Boot en el equipo. Compose tampoco espera explícitamente a que PostgreSQL esté listo antes de iniciar el backend.

Adminer es opcional: puede iniciarse con `docker compose up -d adminer` desde `backend/` y se accede en `http://localhost:8081`. Es una herramienta de desarrollo, no debe exponerse públicamente sin protección.

## API

La API utiliza JSON. Salvo los endpoints de autenticación, las peticiones requieren la cabecera `Authorization: Bearer <token>`.

| Método | Ruta | Autenticación | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Registrar usuario con `name`, `email` y `password`. |
| `POST` | `/api/auth/login` | No | Iniciar sesión con `email` y `password`; devuelve un token. |
| `GET` | `/api/expenses/me` | Sí | Obtener las transacciones del usuario. |
| `POST` | `/api/expenses` | Sí | Crear una transacción. |
| `PUT` | `/api/expenses/{id}` | Sí | Actualizar una transacción. |
| `DELETE` | `/api/expenses/{id}` | Sí | Eliminar una transacción. |
| `POST` | `/api/expenses/reset` | Sí | Eliminar las transacciones del usuario autenticado. |
| `GET` | `/api/expenses/expense-categories` | Sí | Consultar categorías opcionales; admite `tipoId`. |
| `GET` | `/api/users/me` | Sí | Consultar el perfil. |
| `PUT` | `/api/users/me` | Sí | Actualizar el perfil. |
| `DELETE` | `/api/users/me` | Sí | Eliminar la cuenta y sus transacciones. |

La autenticación no implica que todas las operaciones comprueben correctamente la propiedad de los datos; consulta las limitaciones siguientes.

## Build y pruebas

Desde `frontend/`:

```bash
npm run build
npm test
```

Las pruebas del frontend utilizan Karma y su configuración incluye Chrome. El comando `npm test` inicia el ejecutor de pruebas de Angular.

Desde `backend/`, con las variables de entorno cargadas y PostgreSQL disponible:

```bash
sh ./mvnw test
sh ./mvnw -DskipTests package
```

La prueba de contexto de Spring necesita la configuración del backend y acceso a la base de datos.

## Limitaciones y seguridad

- Las contraseñas nuevas se almacenan con MD5 y también se aceptan contraseñas antiguas en texto plano. Este mecanismo no es seguro para producción; sería necesario migrar a un algoritmo apropiado como Argon2 o bcrypt.
- Las operaciones de actualización y eliminación por ID no comprueban que la transacción pertenezca al usuario autenticado. Además, `GET /api/expenses` devuelve todas las transacciones a cualquier usuario autenticado. No utilices datos reales ni expongas la API públicamente sin corregir la autorización.
- Las respuestas de transacciones incluyen la entidad de usuario, que contiene el campo de contraseña. El token también se guarda en `localStorage` y se registra en la consola del navegador durante el inicio de sesión.
- La URL de la API está fijada a `localhost:8080`, CORS está configurado para desarrollo local y `spring.jpa.hibernate.ddl-auto` está en `update`.
- La construcción del backend en Docker está bloqueada por la imagen base indicada en [Docker Compose completo](#docker-compose-completo).

El proyecto está orientado al aprendizaje y requiere una revisión de seguridad y despliegue antes de cualquier uso real.

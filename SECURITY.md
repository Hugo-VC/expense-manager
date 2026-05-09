# Seguridad

## Secretos

- **No** subas `backend/.env` ni archivos con credenciales reales. Usa `backend/.env.example` como plantilla.
- El backend espera `JWT_SECRET_KEY` y las variables `SPRING_DATASOURCE_*` / `POSTGRES_*` definidas en el entorno o en `.env` (Docker).

## Si crees que un secreto se ha filtrado

1. Rota inmediatamente `JWT_SECRET_KEY` y las contraseñas de PostgreSQL.
2. Si el secreto llegó a un remoto Git público, considera el historial comprometido hasta limpiarlo o crear un repositorio nuevo con historial limpio.

## Reportar problemas

Si descubres una vulnerabilidad en este proyecto educativo, abre un issue privado al mantenedor o un pull request que no incluya datos sensibles.

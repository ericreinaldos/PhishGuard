"""Conexión del backend con la base de datos PostgreSQL de Supabase.

El frontend nunca habla con la base de datos: solo este módulo lo hace,
usando la cadena de conexión del pooler de Supabase (variable DATABASE_URL).
"""

from sqlalchemy import create_engine

from app.config import settings

# El engine gestiona un pool de conexiones reutilizables: abrir una conexión
# nueva por petición es lento y agotaría el límite del pooler de Supabase.
engine = create_engine(
    settings.database_url,
    # Antes de entregar una conexión del pool comprueba que sigue viva;
    # el pooler puede cerrar las conexiones inactivas.
    pool_pre_ping=True,
    # El pooler en modo sesión del plan gratuito admite pocas conexiones:
    # como máximo 5 fijas + 2 temporales en momentos de carga.
    pool_size=5,
    max_overflow=2,
)

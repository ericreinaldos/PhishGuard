import logging

from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.database import engine

logger = logging.getLogger(__name__)

app = FastAPI(
    title="PhishGuard API",
    description="Backend de PhishGuard: detección de phishing",
    version="0.1.0",
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "PhishGuard API"}


# Se define con "def" y no con "async def": el engine es síncrono, y FastAPI
# ejecuta las funciones "def" en un hilo aparte para no bloquear el servidor.
@app.get("/api/health/db")
def health_db():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except SQLAlchemyError:
        # El detalle (que puede incluir el host o el usuario) solo va al log
        # del servidor; al cliente se le da un mensaje genérico.
        logger.exception("Fallo en la comprobación de la base de datos")
        raise HTTPException(status_code=503, detail="Base de datos no disponible")
    return {"status": "ok", "database": "ok"}

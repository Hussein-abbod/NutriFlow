"""
NutriFlow — FastAPI application entry point.
"""

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import get_settings
from app.limiter import limiter, rate_limit_exceeded_handler
from app.routers import auth, users, onboarding, food_log, custom_foods, dashboard, coach
from app.utils.language import request_language
from app.utils.request_size import RequestSizeLimitMiddleware
from app.utils.token_transport import CLIENT_PLATFORM_HEADER
from app.utils.translations import translate

settings = get_settings()

# ---------- App ----------
app = FastAPI(
    title="NutriFlow API",
    description="Mobile-first nutrition tracking application",
    version="0.1.0",
)

# Attach limiter to app state (required by slowapi)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)


@app.exception_handler(StarletteHTTPException)
async def translated_http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """Errors in the user's language (`Accept-Language`); the services raise them in English."""
    if isinstance(exc.detail, str):
        exc.detail = translate(exc.detail, request_language(request))
    return await http_exception_handler(request, exc)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """
    422 with only `loc`, `msg` and `type`. FastAPI's default also echoes the rejected `input`,
    which leaks values such as passwords and crashes (500) on non-JSON values like NaN.
    """
    language = request_language(request)
    errors = [
        {
            "loc": list(error.get("loc", ())),
            "msg": translate(_clean_message(str(error.get("msg", ""))), language),
            "type": str(error.get("type", "")),
        }
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


def _clean_message(message: str) -> str:
    """Pydantic prefixes messages from our own validators with "Value error, "."""
    return message.removeprefix("Value error, ")


# ---------- Body size limit (inside CORS, so even a 413 carries CORS headers) ----------
app.add_middleware(RequestSizeLimitMiddleware)

# ---------- CORS (explicit allow-list, credentials for the refresh cookie) ----------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept-Language", CLIENT_PLATFORM_HEADER],
)

# ---------- Routers ----------
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(onboarding.router)
app.include_router(food_log.router)
app.include_router(custom_foods.router)
app.include_router(dashboard.router)
app.include_router(coach.router)


# ---------- Health check ----------
@app.get("/", tags=["Health"])
def root():
    """Health check endpoint."""
    return {"status": "healthy", "app": "NutriFlow API", "version": "0.1.0"}


@app.get("/health", tags=["Health"])
def health():
    """Detailed health check."""
    return {"status": "ok"}

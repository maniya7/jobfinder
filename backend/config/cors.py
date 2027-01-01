"""Minimal CORS support for the static JobFinder frontend during local development.

Allows the frontend (opened from file:// or a local dev server) to call the
Django API without requiring an extra third-party package.
"""

import os
import re

from django.http import HttpResponse


_LOCAL_ORIGIN = re.compile(r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$")


class LocalDevCorsMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response
        configured = [
            origin.strip()
            for origin in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
            if origin.strip()
        ]
        self.allowed_origins = set(configured) | {
            "null",
            "http://127.0.0.1:8000",
            "http://localhost:8000",
        }

    def _is_allowed(self, origin):
        return origin in self.allowed_origins or bool(_LOCAL_ORIGIN.match(origin))

    def __call__(self, request):
        origin = request.META.get("HTTP_ORIGIN")
        preflight = (
            request.method == "OPTIONS"
            and request.META.get("HTTP_ACCESS_CONTROL_REQUEST_METHOD")
        )

        response = HttpResponse(status=204) if preflight else self.get_response(request)

        if origin and self._is_allowed(origin):
            response["Access-Control-Allow-Origin"] = origin
            response["Vary"] = "Origin"
            response["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            response["Access-Control-Allow-Headers"] = "Authorization, Content-Type, Accept"
            response["Access-Control-Max-Age"] = "86400"

        return response

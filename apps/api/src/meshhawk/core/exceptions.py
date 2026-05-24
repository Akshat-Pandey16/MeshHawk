from __future__ import annotations

from fastapi import status


class MeshHawkError(Exception):
    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    code: str = "internal_error"
    message: str = "Something went wrong."

    def __init__(self, message: str | None = None) -> None:
        super().__init__(message or self.message)
        if message:
            self.message = message


class InvalidCredentialsError(MeshHawkError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "invalid_credentials"
    message = "Invalid email or password."


class TokenError(MeshHawkError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "invalid_token"
    message = "Authentication token is invalid or expired."


class NotFoundError(MeshHawkError):
    status_code = status.HTTP_404_NOT_FOUND
    code = "not_found"
    message = "Resource not found."


class ConflictError(MeshHawkError):
    status_code = status.HTTP_409_CONFLICT
    code = "conflict"
    message = "Resource conflict."


class UnprocessableError(MeshHawkError):
    status_code = 422
    code = "unprocessable"
    message = "Request cannot be processed."


class CaptureParseError(UnprocessableError):
    code = "capture_parse_error"
    message = "Capture file could not be parsed."


class LiveCaptureUnavailableError(MeshHawkError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    code = "live_capture_unavailable"
    message = "Live capture is not available on this host."

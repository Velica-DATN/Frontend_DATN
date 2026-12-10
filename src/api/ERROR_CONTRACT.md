# API error contract

Return a non-2xx HTTP status with this JSON shape:

```json
{
  "error": {
    "code": "OTP_COOLDOWN",
    "params": { "seconds": 30 },
    "requestId": "req-123"
  }
}
```

- Treat `code` as a stable identifier. Its wording is defined in [errorMessages.ts](../i18n/errorMessages.ts) in Vietnamese and English.
- Supply the named parameters required by the code as strings or finite numbers. For example, `OTP_INVALID_WITH_ATTEMPTS` expects `remaining`. Keep credentials and internal diagnostics out of `params`.
- `requestId` is optional. The HTTP adapter also accepts the `X-Request-ID` response header for correlation.
- In a service method, use `if (!response.ok) throw await apiErrorFromResponse(response)` before decoding the successful response. A new code should be added to the client catalog in both languages.
- Show one-off feedback with `tError(cause, fallback)` from `useI18n()`. Use `useLocalizedError()` for page or drawer errors that need to respond to a language switch. The fallback is a UI catalog key.
- An unknown code, malformed response or omitted required parameter uses the localized fallback. The client does not display an HTTP response's free-text message.

The current services run against local demo data. `DemoServiceError` is for local compatibility while existing mock messages migrate to codes.

/*
 * Every error the site can show, in one place: pages, API answers and messages in forms use the same words.
 * Nothing here says why something failed inside the server; that goes to the error log.
 */
export interface ErrorInfo {
  /** Stable name for programs. */
  code: string;
  title: string;
  message: string;
  /** What helps most: try again, sign in, or leave this page. */
  recovery: "retry" | "login" | "leave";
}

export const ERRORS = {
  400: { code: "BAD_REQUEST", title: "We couldn't read that request", message: "Something in the address or form wasn't right. Go back, check it and try again.", recovery: "leave" },
  401: { code: "UNAUTHENTICATED", title: "Please sign in", message: "You need to sign in to continue. If you were signed in before, your session has ended.", recovery: "login" },
  403: { code: "ACCESS_DENIED", title: "Access restricted", message: "You don't have permission to access this page.", recovery: "leave" },
  404: { code: "NOT_FOUND", title: "Page not found", message: "The page you're looking for may have been moved, deleted, or no longer exists.", recovery: "leave" },
  405: { code: "METHOD_NOT_ALLOWED", title: "That action isn't available", message: "This address can't be used that way.", recovery: "leave" },
  408: { code: "REQUEST_TIMEOUT", title: "That took too long", message: "Your connection may be slow. Please try again.", recovery: "retry" },
  409: { code: "CONFLICT", title: "This has changed", message: "Someone changed this while you had it open. Reload to see the latest, then try again.", recovery: "retry" },
  410: { code: "GONE", title: "No longer available", message: "This has been removed for good.", recovery: "leave" },
  413: { code: "PAYLOAD_TOO_LARGE", title: "That file is too large", message: "Choose a smaller file and try again.", recovery: "leave" },
  415: { code: "UNSUPPORTED_MEDIA_TYPE", title: "That file type isn't supported", message: "Use a JPG, PNG, WebP, AVIF or GIF image, or an MP4 or WebM video.", recovery: "leave" },
  422: { code: "INVALID_INPUT", title: "Please check the form", message: "Some details are missing or not valid.", recovery: "leave" },
  423: { code: "LOCKED", title: "Temporarily locked", message: "Access is locked for the moment. Please try again later.", recovery: "leave" },
  429: { code: "TOO_MANY_REQUESTS", title: "Too many requests", message: "Please wait a few minutes, then try again.", recovery: "retry" },
  500: { code: "INTERNAL_ERROR", title: "Something went wrong", message: "We hit an unexpected problem. Please try again in a moment.", recovery: "retry" },
  501: { code: "NOT_AVAILABLE", title: "Not available yet", message: "This feature isn't available at the moment.", recovery: "leave" },
  502: { code: "BAD_GATEWAY", title: "A connection problem on our side", message: "One of our services didn't answer properly. Please try again shortly.", recovery: "retry" },
  503: { code: "SERVICE_UNAVAILABLE", title: "Temporarily unavailable", message: "We're having a short interruption. Please try again in a few minutes.", recovery: "retry" },
  504: { code: "GATEWAY_TIMEOUT", title: "That took too long", message: "Our server didn't answer in time. Please try again.", recovery: "retry" },
} as const satisfies Record<number, ErrorInfo>;

export type ErrorStatus = keyof typeof ERRORS;

export const isErrorStatus = (n: number): n is ErrorStatus => Object.hasOwn(ERRORS, n);
export const errorInfo = (status: number): ErrorInfo => ERRORS[isErrorStatus(status) ? status : status >= 500 ? 500 : 400];

/** The body of every failed API answer. */
export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; status: number; requestId: string };
}

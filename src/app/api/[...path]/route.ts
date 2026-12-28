import { apiError } from "@/server/http";

/** Unknown API addresses answer in the same shape as every other API error, not with a page. */
const notFound = () => apiError(404, "There is nothing at this address.");

export { notFound as GET, notFound as POST, notFound as PUT, notFound as PATCH, notFound as DELETE };

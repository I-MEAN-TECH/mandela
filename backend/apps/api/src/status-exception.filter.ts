import { type ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import type { Response } from "express";

/**
 * Errors thrown with a numeric `status` property become that HTTP status
 * (parseInput throws 400s from zod failures); everything else stays 500.
 * Without this, a bad login payload surfaced as an unhandled 500.
 */
@Catch()
export class StatusExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const candidateStatus = exception instanceof HttpException
      ? exception.getStatus()
      : typeof exception === "object" && exception !== null && "status" in exception
        ? (exception as { status?: unknown }).status
        : undefined;
    const status = typeof candidateStatus === "number" && Number.isInteger(candidateStatus) && candidateStatus >= 400 && candidateStatus <= 599
      ? candidateStatus
      : 500;
    let message = "Internal server error";
    if (status < 500) {
      if (exception instanceof HttpException) {
        const response = exception.getResponse();
        if (typeof response === "string") message = response;
        else if (typeof response === "object" && response !== null && "message" in response) {
          const detail = (response as { message?: unknown }).message;
          if (typeof detail === "string") message = detail;
          else if (Array.isArray(detail) && detail.every((part) => typeof part === "string")) message = detail.join("; ");
          else message = exception.message;
        } else message = exception.message;
      } else if (exception instanceof Error) {
        message = exception.message;
      }
    }
    res.status(status).json({ statusCode: status, message });
  }
}

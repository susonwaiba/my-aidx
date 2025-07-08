export class BadRequestError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
  }
}

export class UnauthorizedError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
  }
}

export class ForbiddenError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
  }
}

export class NotFoundError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
  }
}

export class InternalServerError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
  }
}

export function handleServerErrorResponse(error: Error) {
  const resJson = {
    message: error?.message ?? '',
  }
  if (error instanceof BadRequestError) {
    return Response.json(resJson, {
      status: 400,
    })
  } else if (error instanceof UnauthorizedError) {
    return Response.json(resJson, {
      status: 401,
    })
  } else if (error instanceof ForbiddenError) {
    return Response.json(resJson, {
      status: 403,
    })
  } else if (error instanceof NotFoundError) {
    return Response.json(resJson, {
      status: 404,
    })
  } else if (error instanceof InternalServerError) {
    return Response.json(resJson, {
      status: 500,
    })
  }
  return undefined
}

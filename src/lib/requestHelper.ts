'use client'

import { toast } from 'sonner'

const NEXT_PUBLIC_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL

export const requestCommonHeaders = {
  'Content-Type': 'application/json',
}

export type RequestPostProps = {
  path: string
  data?: object | object[]
}

export type RequestPutProps = {
  path: string
  data?: object | object[]
}

export type RequestGetProps = {
  path: string
  params?: Record<string, string>
}

export type RequestDeleteProps = {
  path: string
}

export async function requestPost({ path, data }: RequestPostProps) {
  const url = `${NEXT_PUBLIC_API_BASE_URL}${path}`
  const body = data ? JSON.stringify(data) : undefined
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include', // Include cookies for session-based auth
      headers: {
        ...requestCommonHeaders,
      },
      body,
    })

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`, {
        cause: res,
      })
    }
    return await res.json()
  } catch (error: any) {
    try {
      const res = error?.cause as Response
      const data = await res.json()
      toast.error(data?.message ?? error?.message ?? 'Something went wrong')
      return data
    } catch {
      toast.error(error?.message ?? 'Something went wrong')
      return null
    }
  }
}

export async function requestPut({ path, data }: RequestPutProps) {
  const url = `${NEXT_PUBLIC_API_BASE_URL}${path}`
  const body = data ? JSON.stringify(data) : undefined
  try {
    const res = await fetch(url, {
      method: 'PUT',
      credentials: 'include', // Include cookies for session-based auth
      headers: {
        ...requestCommonHeaders,
      },
      body,
    })

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`, {
        cause: res,
      })
    }
    return await res.json()
  } catch (error: any) {
    try {
      const res = error?.cause as Response
      const data = await res.json()
      toast.error(data?.message ?? error?.message ?? 'Something went wrong')
      return data
    } catch {
      toast.error(error?.message ?? 'Something went wrong')
      return null
    }
  }
}

export async function requestGet({ path, params }: RequestGetProps) {
  const searchParams = new URLSearchParams()
  
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      searchParams.append(key, value)
    })
  }

  const url = `${NEXT_PUBLIC_API_BASE_URL}${path}?${searchParams.toString()}`

  console.log('url', url.toString())
  console.log('requestCommonHeaders', requestCommonHeaders)

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      credentials: 'include', // Include cookies for session-based auth
      headers: {
        ...requestCommonHeaders,
      },
    })

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`, {
        cause: res,
      })
    }
    return await res.json()
  } catch (error: any) {
    try {
      const res = error?.cause as Response
      const data = await res.json()
      toast.error(data?.message ?? error?.message ?? 'Something went wrong')
      return data
    } catch {
      toast.error(error?.message ?? 'Something went wrong')
      return null
    }
  }
}

export async function requestDelete({ path }: RequestDeleteProps) {
  const url = `${NEXT_PUBLIC_API_BASE_URL}${path}`
  try {
    const res = await fetch(url, {
      method: 'DELETE',
      credentials: 'include', // Include cookies for session-based auth
      headers: {
        ...requestCommonHeaders,
      },
    })

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`, {
        cause: res,
      })
    }
    return await res.json()
  } catch (error: any) {
    try {
      const res = error?.cause as Response
      const data = await res.json()
      toast.error(data?.message ?? error?.message ?? 'Something went wrong')
      return data
    } catch {
      toast.error(error?.message ?? 'Something went wrong')
      return null
    }
  }
}

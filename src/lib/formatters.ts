export const formatChatDate = (date: Date | string | null | undefined) => {
  if (!date) {
    return 'Unknown date'
  }

  try {
    const dateObj = date instanceof Date ? date : new Date(date)

    // Check if the date is valid
    if (isNaN(dateObj.getTime())) {
      return 'Invalid date'
    }

    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    // Check if it's today
    if (dateObj.toDateString() === today.toDateString()) {
      return 'Today'
    }
    // Check if it's yesterday
    else if (dateObj.toDateString() === yesterday.toDateString()) {
      return 'Yesterday'
    }
    // Check if it's within the last 7 days
    else if (dateObj > new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)) {
      return new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
      }).format(dateObj)
    }
    // Otherwise show the full date
    else {
      return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(dateObj)
    }
  } catch (error) {
    console.error('Error formatting chat date:', error, date)
    return 'Invalid date'
  }
}

export const formatShortestDate = (
  date: Date | string | null | undefined
): string => {
  if (!date) return '-'

  try {
    const dateObj = date instanceof Date ? date : new Date(date)

    if (isNaN(dateObj.getTime())) return '-'

    const now = new Date()
    const diffMs = now.getTime() - dateObj.getTime()

    const seconds = Math.floor(diffMs / 1000)
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)
    const days = Math.floor(hours / 24)
    const months = Math.floor(days / 30)
    const years = Math.floor(days / 365)

    if (years > 0) return `${years}Y`
    if (months > 0) return `${months}M`
    if (days > 0) return `${days}d`
    if (hours > 0) return `${hours}h`
    if (minutes > 0) return `${minutes}m`
    if (seconds > 0) return `${seconds}s`

    return '1s'
  } catch (error) {
    console.error('Error formatting chat date:', error, date)
    return 'Invalid date'
  }
}

export function formatDateTime(date: Date | string | null | undefined) {
  if (!date) {
    return null
  }
  let currentDate: Date
  if (typeof date === 'string') {
    currentDate = new Date(date)
  } else {
    currentDate = date
  }

  return currentDate.toLocaleString()
}

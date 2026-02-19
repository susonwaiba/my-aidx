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

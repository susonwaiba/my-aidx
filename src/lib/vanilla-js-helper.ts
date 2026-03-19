export function getCookie(name: string) {
  const nameEQ = name + '='
  // Split the document.cookie string into an array of individual cookies
  const ca = document.cookie.split(';')
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i]
    // Trim leading spaces from the cookie string
    while (c.charAt(0) === ' ') {
      c = c.substring(1)
    }
    // If the cookie string starts with the name we are looking for
    if (c.indexOf(nameEQ) === 0) {
      // Return the value part (after the name=)
      // Use decodeURIComponent() to handle special characters
      return decodeURIComponent(c.substring(nameEQ.length, c.length))
    }
  }
  return null // Return null if the cookie is not found
}

/**
 * Triggers a React change event from Vanilla JS
 * @param {HTMLElement} element - The input/textarea element
 * @param {string} value - The new value to set
 */
export function setReactInputValue(element: any, value: any) {
  // 1. Get the original native value setter
  const valueSetter = Object.getOwnPropertyDescriptor(element, 'value')?.set
  const prototype = Object.getPrototypeOf(element)
  const prototypeValueSetter = Object.getOwnPropertyDescriptor(
    prototype,
    'value'
  )?.set

  // 2. Call the setter through the prototype to bypass React's tracking
  if (prototypeValueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter.call(element, value)
  } else if (valueSetter) {
    valueSetter.call(element, value)
  } else {
    element.value = value // Fallback
  }

  // 3. Dispatch the 'input' event (React listens for 'input' to trigger 'onChange')
  // 'bubbles: true' is critical for React to see the event
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

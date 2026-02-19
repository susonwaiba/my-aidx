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

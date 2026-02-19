export interface GlobalContextProviderProps {
  children?: React.ReactNode | React.ReactNode[]
}
export function GlobalContextProvider({
  children,
}: GlobalContextProviderProps) {
  return <>{children}</>
}

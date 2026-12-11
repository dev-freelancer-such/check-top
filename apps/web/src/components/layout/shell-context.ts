import { createContext, useContext } from 'react'

interface ShellContextValueInterface {
  openCommandPalette: () => void
}

export const ShellContext = createContext<ShellContextValueInterface | null>(
  null,
)

export function useShell(): ShellContextValueInterface {
  const context = useContext(ShellContext)
  if (!context) throw new Error('useShell must be used inside <AppShell>')
  return context
}

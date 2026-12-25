import { AuthProvider } from '@/features/admin/auth/AuthContext'
import AppToaster from '@/shared/components/AppToaster'
import { useFlashNotice } from '@/shared/hooks/useFlashNotice'

function FlashNoticeListener() {
  useFlashNotice()
  return null
}

export function AppProviders({ children }) {
  return (
    <AuthProvider>
      <FlashNoticeListener />
      <AppToaster />
      {children}
    </AuthProvider>
  )
}

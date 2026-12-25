import OfflineGate from '@/shared/components/OfflinePage'
import { AppRoutes } from './routes'

function App() {
  return (
    <OfflineGate appLabel="KapadKart Admin">
      <AppRoutes />
    </OfflineGate>
  )
}

export default App

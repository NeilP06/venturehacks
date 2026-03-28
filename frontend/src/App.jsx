import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useTerritory } from './lib/useTerritory'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import ScanResults from './components/ScanResults'
import RoutePlanner from './components/RoutePlanner'
import Settings from './components/Settings'

export default function App() {
  const [routeItems, setRouteItems] = useState([])
  const [customEvents, setCustomEvents] = useState([])
  const [scanData, setScanData] = useState(null) // real backend scan results
  const { territory, addZip, removeZip } = useTerritory()

  const addCustomEvent = (event) => {
    setCustomEvents((prev) => {
      if (prev.find((e) => e.id === event.id)) return prev
      return [event, ...prev]
    })
  }

  return (
    <BrowserRouter>
      <Layout routeCount={routeItems.length}>
        <Routes>
          <Route path="/" element={<Dashboard territory={territory} customEvents={customEvents} />} />
          <Route
            path="/scan/:stormId"
            element={
              <ScanResults
                routeItems={routeItems}
                setRouteItems={setRouteItems}
                territory={territory}
                addZip={addZip}
                scanData={scanData}
                setScanData={setScanData}
              />
            }
          />
          <Route
            path="/route"
            element={
              <RoutePlanner
                routeItems={routeItems}
                setRouteItems={setRouteItems}
              />
            }
          />
          <Route
            path="/settings"
            element={
              <Settings
                territory={territory}
                addZip={addZip}
                removeZip={removeZip}
                addCustomEvent={addCustomEvent}
                setScanData={setScanData}
              />
            }
          />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}

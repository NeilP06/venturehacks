import { useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import ScanResults from './components/ScanResults'
import RoutePlanner from './components/RoutePlanner'
import Settings from './components/Settings'

export default function App() {
  const [routeItems, setRouteItems] = useState([])

  return (
    <BrowserRouter>
      <Layout routeCount={routeItems.length}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route
            path="/scan/:stormId"
            element={
              <ScanResults
                routeItems={routeItems}
                setRouteItems={setRouteItems}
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
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}

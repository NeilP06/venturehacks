import { useState, useEffect } from 'react'
import './App.css'

function App() {
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Call FastAPI backend
    fetch(import.meta.env.VITE_API_URL + '/health')
      .then(res => res.json())
      .then(data => {
        setMessage(data.status)
        setLoading(false)
      })
      .catch(err => {
        setMessage('Error connecting to backend')
        setLoading(false)
      })
  }, [])

  return (
    <div className="container">
      <h1>VH Full-Stack App</h1>
      <p>React Frontend + FastAPI Backend + Supabase</p>
      {loading ? (
        <p>Connecting to backend...</p>
      ) : (
        <p>Backend Status: <strong>{message}</strong></p>
      )}
    </div>
  )
}

export default App

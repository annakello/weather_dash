import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'
import WeatherDash from './components/WeatherDash'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
    <WeatherDash />
    </>
  )
}

export default App

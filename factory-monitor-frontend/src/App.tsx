import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MainLayout from './layout/MainLayout';
import MachinesPage from './pages/MachinesPage';
import SensorsPage from './pages/SensorsPage';
import AnalysisPage from './pages/AnalysisPage';
import { WebSocketProvider } from './context/WebSocketContext';

function App() {
  useEffect(() => {
    // Data verification logic is now handled by the backend seeding and API responses.
    // The frontend will consume data directly from the WebSocketContext.
    console.log('Frontend App: Initializing data fetching via WebSocketContext.');
  }, []);

  return (
    
    <WebSocketProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainLayout />}> 
            <Route path="machines" element={<MachinesPage />} />
            <Route path="sensors" element={<SensorsPage />} />
            <Route path="analysis" element={<AnalysisPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </WebSocketProvider>
  );
}

export default App;

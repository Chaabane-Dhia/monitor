// src/pages/MainDashboard.tsx
import FactoryCard from '../components/FactoryCard';
import { Factory } from '../types'; 
import { useWebSocket } from '../context/WebSocketContext'; 

export default function MainDashboard() {
  // Use the useWebSocket hook to get live data and loading state
  const { liveFactories, isLoadingData } = useWebSocket();

  // Show a loading indicatorg while data is being fetched
  if (isLoadingData) {
    return (
      <div className="flex justify-center items-center h-full text-white text-xl">
        Loading factories...
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Factories Overview</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* Render FactoryCards using data from liveFactories */}
        {liveFactories.map((factory: Factory) => (
          <FactoryCard
            key={factory.id}
            id={factory.id}
            name={factory.name}

          />
        ))}
      </div>
    </div>
  );
}

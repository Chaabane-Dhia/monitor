import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useWebSocket } from '../context/WebSocketContext';
import { Machine, Factory, Sensor } from '../types';
import io from 'socket.io-client';

// Define the type for the prediction status received from the backend
interface MachinePredictionStatus {
  machineId: string;
  modelExists: boolean;
  lastPrediction: string | null;
  confidence: number | null;
  lastPredictedAt: Date | null;
  isTraining: boolean;
}

// A simple reusable Card component
interface CardProps {
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
}

function Card({ children, onClick, className = '' }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={`bg-gray-900 rounded-xl p-4 shadow-lg transition-transform transform hover:scale-105 cursor-pointer ${className}`}
    >
      {children}
    </div>
  );
}

// Define the component for the prediction page
export default function PredictionPage() {
  const { liveFactories, liveMachines } = useWebSocket();
  const [predictionStatuses, setPredictionStatuses] = useState<Record<string, MachinePredictionStatus>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const socketRef = useRef<any | null>(null);
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    // Initialize WebSocket connection
    socketRef.current = io('http://localhost:5000'); // Connect to your NestJS server

    // Listen for real-time updates on prediction statuses
    socketRef.current.on('predictionStatusUpdated', (data: MachinePredictionStatus) => {
      setPredictionStatuses(prev => ({
        ...prev,
        [data.machineId]: data,
      }));
    });
    
    // Listen for model training completion status
    socketRef.current.on('trainingComplete', (data: { machineId: string; status: 'success' | 'failure'; message: string }) => {
      setPredictionStatuses(prev => ({
        ...prev,
        [data.machineId]: { ...prev[data.machineId], isTraining: false },
      }));
      if (data.status === 'success') {
        // Optionally, update modelExists to true and clear any previous error
        setPredictionStatuses(prev => ({
          ...prev,
          [data.machineId]: { ...prev[data.machineId], modelExists: true },
        }));
        setError(null);
      } else {
        setError(`Training failed: ${data.message}`);
      }
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Fetch initial prediction statuses
 

  const handleTrainModel = async () => {
    if (!selectedMachine || !file) {
      setError("Please select a machine and a training data file.");
      return;
    }

    setPredictionStatuses(prev => ({
      ...prev,
      [selectedMachine.id]: {
        ...prev[selectedMachine.id],
        isTraining: true,
      },
    }));
    setError(null); // Clear previous errors

    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch(`http://localhost:5000/ai/train/${selectedMachine.id}`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Training request failed.');
      }
      // Status update will be handled by the WebSocket event 'trainingComplete'
    } catch (err: any) {
      setError(err.message);
      setPredictionStatuses(prev => ({
        ...prev,
        [selectedMachine.id]: {
          ...prev[selectedMachine.id],
          isTraining: false,
        },
      }));
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setFile(event.target.files[0]);
    }
  };

  const getMachineFactory = useCallback((machineId: string) => {
    for (const factory of liveFactories) {
      if (factory.machines.includes(machineId)) {
        return factory;
      }
    }
    return null;
  }, [liveFactories]);

  const renderMachineCards = () => {
    if (loading) {
      return <p className="text-gray-400">Loading machine statuses...</p>;
    }
    if (error) {
      return <p className="text-red-500">Error: {error}</p>;
    }
    if (liveMachines.length === 0) {
      return <p className="text-gray-400">No machines available to display.</p>;
    }
  
    return liveMachines.map((machine) => {
      const status = predictionStatuses[machine.id];
      const factory = getMachineFactory(machine.id);
      const isSelected = selectedMachine?.id === machine.id;
  
      return (
        <Card
          key={machine.id}
          onClick={() => setSelectedMachine(machine)}
          className={`
            ${isSelected ? 'border-2 border-blue-500 ring-2 ring-blue-500' : 'border border-gray-700'}
            transition-all duration-300
          `}
        >
          <div className="flex flex-col h-full justify-between">
            <h3 className="text-xl font-bold mb-2 text-white">{machine.name}</h3>
            {factory && (
              <p className="text-sm text-gray-400 mb-2">Factory: {factory.name}</p>
            )}
            {status ? (
              <>
                <p className={`text-lg font-semibold ${status.lastPrediction === 'Failure' ? 'text-red-400' : 'text-green-400'}`}>
                  Status: {status.lastPrediction || 'Awaiting prediction'}
                </p>
                <p className="text-sm text-gray-500">
                  Confidence: {status.confidence !== null ? `${(status.confidence * 100).toFixed(2)}%` : 'N/A'}
                </p>
                <p className="text-sm text-gray-500">
                  Model Trained: {status.modelExists ? 'Yes' : 'No'}
                </p>
                {status.lastPredictedAt && (
                  <p className="text-sm text-gray-500">
                    Last Predicted: {new Date(status.lastPredictedAt).toLocaleString()}
                  </p>
                )}
              </>
            ) : (
              <p className="text-gray-500">Status: Not available</p>
            )}
          </div>
        </Card>
      );
    });
  };

  const renderMachineDetails = () => {
    if (!selectedMachine) {
      return (
        <div className="flex items-center justify-center h-full">
          <p className="text-gray-400">Select a machine to view details and train a model.</p>
        </div>
      );
    }
    const status = predictionStatuses[selectedMachine.id];
    const factory = getMachineFactory(selectedMachine.id);
    const hasModel = status?.modelExists;

    return (
      <div className="bg-gray-800 rounded-xl p-6 shadow-lg h-full overflow-y-auto">
        <h2 className="text-3xl font-bold text-white mb-2">{selectedMachine.name}</h2>
        {factory && (
          <p className="text-gray-400 text-lg mb-4">Factory: {factory.name}</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div className="bg-gray-700 p-4 rounded-lg">
            <h3 className="text-xl font-semibold text-white">Current Status</h3>
            <p className={`text-lg font-bold ${status?.lastPrediction === 'Failure' ? 'text-red-400' : 'text-green-400'}`}>
              {status?.lastPrediction || 'Awaiting prediction'}
            </p>
          </div>
          <div className="bg-gray-700 p-4 rounded-lg">
            <h3 className="text-xl font-semibold text-white">Confidence</h3>
            <p className="text-lg font-bold text-gray-300">
              {status?.confidence !== null ? `${(status.confidence * 100).toFixed(2)}%` : 'N/A'}
            </p>
          </div>
          <div className="bg-gray-700 p-4 rounded-lg">
            <h3 className="text-xl font-semibold text-white">Model Trained</h3>
            <p className="text-lg font-bold text-gray-300">
              {hasModel ? 'Yes' : 'No'}
            </p>
          </div>
          <div className="bg-gray-700 p-4 rounded-lg">
            <h3 className="text-xl font-semibold text-white">Last Predicted</h3>
            <p className="text-lg font-bold text-gray-300">
              {status?.lastPredictedAt ? new Date(status.lastPredictedAt).toLocaleString() : 'N/A'}
            </p>
          </div>
        </div>

        {/* Training Section */}
        <div className="mt-8 p-6 bg-gray-700 rounded-xl shadow-inner">
          <h3 className="text-2xl font-bold text-white mb-4">Train New Model</h3>
          <p className="text-gray-400 mb-4">
            Upload a CSV file with historical sensor data to train a new prediction model for this machine.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <input
              type="file"
              onChange={handleFileChange}
              accept=".csv"
              className="block w-full sm:w-auto text-sm text-gray-500
                file:mr-4 file:py-2 file:px-4
                file:rounded-full file:border-0
                file:text-sm file:font-semibold
                file:bg-blue-50 file:text-blue-700
                hover:file:bg-blue-100"
            />
            <button
              onClick={handleTrainModel}
              disabled={!file || predictionStatuses[selectedMachine.id]?.isTraining}
              className="py-2 px-6 rounded-full font-semibold text-white transition-all duration-200
              bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed shadow-lg"
            >
              {predictionStatuses[selectedMachine.id]?.isTraining ? 'Training...' : 'Start Training'}
            </button>
          </div>
        </div>

        {predictionStatuses[selectedMachine.id]?.isTraining && (
          <p className="mt-4 text-yellow-400 animate-pulse">Model training is in progress. This may take a few minutes. Status will update automatically.</p>
        )}

        {predictionStatuses[selectedMachine.id]?.modelExists && !predictionStatuses[selectedMachine.id]?.isTraining && (
          <p className="mt-4 text-green-400">This machine has a trained model ready for predictions.</p>
        )}

        {/* Error message display */}
        {error && (
          <div className="mt-4 p-4 rounded-lg bg-red-800 text-red-200">
            <p className="font-semibold">Error:</p>
            <p>{error}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6 sm:p-10 font-sans">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-extrabold text-center text-blue-400 mb-2">Predictive Maintenance</h1>
        <p className="text-center text-gray-400 mb-10">Monitor machine status and train models to predict failures.</p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Machine List */}
          <div className="md:col-span-2 space-y-4">
            <h2 className="text-2xl font-bold text-gray-200 mb-4">Select a Machine</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {renderMachineCards()}
            </div>
          </div>
          
          {/* Machine Details & Actions */}
          <div className="md:col-span-1">
            {renderMachineDetails()}
          </div>
        </div>
      </div>
    </div>
  );
};

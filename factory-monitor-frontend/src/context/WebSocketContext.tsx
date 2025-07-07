import React, { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import io from 'socket.io-client';
import { Factory, Machine, Sensor, SensorReading } from '../types';

// Define the shape of our WebSocket context
interface WebSocketContextType {
  liveFactories: Factory[];
  liveMachines: Machine[];
  liveSensors: Sensor[];
  isLoadingData: boolean;
}

// Create the context with a default undefined value
const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

// Define the WebSocketProvider component
export const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [liveFactories, setLiveFactories] = useState<Factory[]>([]);
  const [liveMachines, setLiveMachines] = useState<Machine[]>([]);
  const [liveSensors, setLiveSensors] = useState<Sensor[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const socketRef = useRef<any | null>(null);

  // Helper to process raw sensor data from API into frontend Sensor objects
  const processSensorData = useCallback((rawSensors: any[]): Sensor[] => {
    return rawSensors.map(sensor => {
      // Ensure sensor.readings is an array, even if it's null or undefined in raw data
      const readingsArray = sensor.readings ?? [];

      const processedReadings = readingsArray.map((reading: any) => ({
        ...reading,
        timestamp: new Date(reading.timestamp), // Ensure timestamp is a Date object
      })).sort((a: SensorReading, b: SensorReading) => a.timestamp.getTime() - b.timestamp.getTime()); // Sort readings by timestamp

      const latestValue = processedReadings.length > 0
        ? processedReadings[processedReadings.length - 1].value
        : 0; // Default to 0 if no readings

      return {
        ...sensor,
        value: latestValue, // Set the live value from the latest reading
        readings: processedReadings,
      };
    });
  }, []);

  // Function to fetch historical data from the backend REST API
  const fetchHistoricalData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      // Fetch Factories
      const factoriesResponse = await fetch('http://localhost:5000/api/factories'); // Corrected endpoint
      const factoriesData: Factory[] = await factoriesResponse.json();
      setLiveFactories(factoriesData);

      // Fetch Machines
      const machinesResponse = await fetch('http://localhost:5000/api/machines'); // Corrected endpoint
      const machinesData: Machine[] = await machinesResponse.json();
      setLiveMachines(machinesData);

      // Fetch Sensors with history
      const historicalSensorsResponse = await fetch('http://localhost:5000/api/sensors-with-history'); // Corrected endpoint
      const historicalSensorsData: any[] = await historicalSensorsResponse.json(); // Use any[] for raw data initially

      const processedSensors = processSensorData(historicalSensorsData);
      setLiveSensors(processedSensors);

    } catch (error) {
      console.error("WS_ERROR: Error fetching historical data:", error);
    } finally {
      setIsLoadingData(false);
    }
  }, [processSensorData]); // processSensorData is a dependency

  useEffect(() => {
    fetchHistoricalData();

    // Initialize WebSocket connection
    socketRef.current = io('http://localhost:5000'); // Connect to your backend WebSocket server

    socketRef.current.on('connect', () => {
      // console.log('WS_DEBUG: Connected to WebSocket server.');
    });

    socketRef.current.on('factoryUpdate', (updatedFactory: Factory) => {
      setLiveFactories(prev => {
        const existing = prev.find(f => f.id === updatedFactory.id);
        if (existing) {
          return prev.map(f => f.id === updatedFactory.id ? updatedFactory : f);
        }
        return [...prev, updatedFactory];
      });
    });

    socketRef.current.on('machineUpdate', (updatedMachine: Machine) => {
      setLiveMachines(prev => {
        const existing = prev.find(m => m.id === updatedMachine.id);
        if (existing) {
          return prev.map(m => m.id === updatedMachine.id ? updatedMachine : m);
        }
        return [...prev, updatedMachine];
      });
    });

    socketRef.current.on('sensorUpdate', (updatedSensorRaw: any) => {
      // Process the incoming raw sensor update to match frontend Sensor interface
      // Ensure updatedSensorRaw is treated as an array for processSensorData
      const [processedUpdatedSensor] = processSensorData([updatedSensorRaw]);

      setLiveSensors(prev => {
        const existingSensor = prev.find(s => s.id === processedUpdatedSensor.id);
        if (existingSensor) {
          // For live updates, we want to append new readings and update the 'value'
          const newReadings = [...existingSensor.readings, ...processedUpdatedSensor.readings]
            .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()); // Ensure sorted

          // Keep only the last X readings to prevent infinite growth if needed, e.g., last 1000
          const MAX_LIVE_READINGS = 1000; // Example limit
          const trimmedReadings = newReadings.slice(-MAX_LIVE_READINGS);


          return prev.map(s =>
            s.id === processedUpdatedSensor.id
              ? {
                  ...processedUpdatedSensor, // Take updated properties from the new sensor object
                  readings: trimmedReadings,
                  value: trimmedReadings.length > 0 ? trimmedReadings[trimmedReadings.length - 1].value : 0, // Update live value
                }
              : s
          );
        }
        // Add new sensor if it doesn't exist
        return [...prev, processedUpdatedSensor];
      });
    });


    socketRef.current.on('disconnect', () => {
      // console.log('WS_DEBUG: Disconnected from WebSocket server.');
    });

    socketRef.current.on('error', (err: any) => {
      console.error('WS_ERROR: WebSocket error:', err);
    });

    // Cleanup on component unmount
    return () => {
      // console.log('WS_DEBUG: Cleaning up WebSocket connection.');
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [fetchHistoricalData, processSensorData]); // Re-run effect if dependencies change

  const contextValue = useMemo(() => ({
    liveFactories,
    liveMachines,
    liveSensors,
    isLoadingData,
  }), [liveFactories, liveMachines, liveSensors, isLoadingData]);

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  );
};

// Custom hook to use the WebSocket context
export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  if (context === undefined) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
};

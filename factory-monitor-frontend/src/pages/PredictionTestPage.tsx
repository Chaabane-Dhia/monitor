import React, { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import io from 'socket.io-client';

// Define the shape of our WebSocket context
interface WebSocketContextType {
    liveFactories: any[]; // Assuming a broader type for simplicity
    liveMachines: any[];
    liveSensors: any[];
    isLoadingData: boolean;
}

// Create the context
const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

// Standalone WebSocketProvider for this test page
const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [liveFactories, setLiveFactories] = useState<any[]>([]);
    const [liveMachines, setLiveMachines] = useState<any[]>([]);
    const [liveSensors, setLiveSensors] = useState<any[]>([]);
    const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
    const socketRef = useRef<any | null>(null);

    const processSensorData = useCallback((rawSensors: any[]): any[] => {
        return rawSensors.map(sensor => ({
            ...sensor,
            readings: sensor.readings?.map((reading: any) => ({ ...reading, timestamp: new Date(reading.timestamp) })) ?? [],
        }));
    }, []);

    const fetchHistoricalData = useCallback(async () => {
        setIsLoadingData(true);
        try {
            const machinesResponse = await fetch('http://localhost:5000/api/machines');
            const machinesData = await machinesResponse.json();
            setLiveMachines(machinesData);

            const factoriesResponse = await fetch('http://localhost:5000/api/factories');
            const factoriesData = await factoriesResponse.json();
            setLiveFactories(factoriesData);

            const sensorsResponse = await fetch('http://localhost:5000/api/sensors');
            const sensorsData = await sensorsResponse.json();
            setLiveSensors(processSensorData(sensorsData));
        } catch (error) {
            console.error("Failed to fetch initial data:", error);
        } finally {
            setIsLoadingData(false);
        }
    }, [processSensorData]);

    useEffect(() => {
        fetchHistoricalData();

        socketRef.current = io('http://localhost:5000');

        socketRef.current.on('liveDataUpdate', (data: { factories: any[], machines: any[], sensors: any[] }) => {
            setLiveFactories(data.factories);
            setLiveMachines(data.machines);
            setLiveSensors(processSensorData(data.sensors));
        });

        socketRef.current.on('disconnect', () => {
            console.log('WS_DEBUG: Disconnected from WebSocket server.');
        });

        socketRef.current.on('error', (err: any) => {
            console.error('WS_ERROR: WebSocket error:', err);
        });

        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
            }
        };
    }, [fetchHistoricalData, processSensorData]);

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
const useWebSocket = () => {
    const context = useContext(WebSocketContext);
    if (context === undefined) {
        throw new Error('useWebSocket must be used within a WebSocketProvider');
    }
    return context;
};

// Define the shape of the prediction status, matching the backend
interface MachinePredictionStatus {
    machineId: string;
    modelExists: boolean;
    lastPrediction: string | null;
    confidence: number | null;
    lastPredictedAt: Date | null;
    isTraining: boolean;
    severity: string | null;
    advise: string | null;
    error_code: string | null;
}

// A new component to hold the page logic which depends on the context
const PredictionTestContent: React.FC = () => {
    // Get the list of machines from the WebSocket context
    const { liveMachines, isLoadingData } = useWebSocket();
    // State to store the real-time prediction statuses received from the backend
    const [predictionStatuses, setPredictionStatuses] = useState<Record<string, MachinePredictionStatus>>({});
    // Use a ref to hold the socket instance to prevent re-initialization on every render
    const socketRef = useRef<any | null>(null);

    // State for managing file content for training requests
    const [trainingFile, setTrainingFile] = useState<Record<string, File | null>>({});
    const [isTraining, setIsTraining] = useState<Record<string, boolean>>({});

    useEffect(() => {
        // Only proceed if machine data has been loaded and a socket doesn't already exist
        if (!isLoadingData && liveMachines.length > 0 && !socketRef.current) {
            console.log("Setting up WebSocket listeners for machine prediction statuses.");

            // Initialize a new WebSocket connection for this component
            const socket = io('http://localhost:5000'); // Use your backend URL here
            socketRef.current = socket;

            const handleStatusUpdate = (status: MachinePredictionStatus) => {
                console.log(`Received real status update for machine ${status.machineId}:`, status);
                setPredictionStatuses(prev => ({
                    ...prev,
                    [status.machineId]: status,
                }));
            };

            // Set up a listener for each machine's specific status event
            liveMachines.forEach(machine => {
                socket.on(`status-${machine.id}`, handleStatusUpdate);
            });

            // Cleanup function to disconnect and remove listeners
            return () => {
                if (socketRef.current) {
                    liveMachines.forEach(machine => {
                        socketRef.current.off(`status-${machine.id}`, handleStatusUpdate);
                    });
                    socketRef.current.disconnect();
                    socketRef.current = null;
                }
            };
        }
    }, [liveMachines, isLoadingData]);

    // Handles the file selection and updates the state
    const handleFileChange = (machineId: string, event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files[0]) {
            setTrainingFile(prev => ({
                ...prev,
                [machineId]: event.target.files![0],
            }));
        }
    };

    // Handles the training request to the backend
    const handleTrainRequest = async (machineId: string) => {
        const file = trainingFile[machineId];
        if (!file) {
            // Use a modal or a UI message instead of an alert
            console.error("Please select a file to train the model.");
            return;
        }

        setIsTraining(prev => ({ ...prev, [machineId]: true }));

        const reader = new FileReader();
        reader.onload = async (e) => {
            const referenceFileContent = e.target?.result as string;

            try {
                const response = await fetch('http://localhost:5000/ai/train', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        machineId,
                        referenceFileContent,
                    }),
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
                }

                console.log(`Training request sent successfully for machine ${machineId}.`);
                // The WebSocket will handle the status update, so no need for state here.

            } catch (error) {
                // Type guard to handle 'unknown' type
                const errorMessage = (error instanceof Error) ? error.message : "An unknown error occurred.";
                console.error(`Failed to send training request for machine ${machineId}:`, errorMessage);
                // Use a UI message instead of an alert
            } finally {
                setIsTraining(prev => ({ ...prev, [machineId]: false }));
            }
        };
        reader.readAsText(file);
    };

    const getSeverityColor = (severity: string | null) => {
        switch (severity?.toLowerCase()) {
            case 'high':
                return 'text-red-500';
            case 'medium':
                return 'text-yellow-500';
            case 'low':
                return 'text-green-500';
            case 'critical':
                return 'text-red-700';
            default:
                return 'text-gray-400';
        }
    };
    
    const getSeverityCardColor = (severity: string | null) => {
        switch (severity?.toLowerCase()) {
            case 'high':
                return 'bg-red-900 border-red-700';
            case 'medium':
                return 'bg-yellow-900 border-yellow-700';
            case 'low':
                return 'bg-green-900 border-green-700';
            case 'critical':
                return 'bg-red-950 border-red-800';
            default:
                return 'bg-gray-800 border-gray-700';
        }
    };

    return (
        <div className="p-6 bg-gray-900 min-h-screen text-gray-100 font-sans">
            <h1 className="text-4xl font-extrabold text-center mb-8 text-cyan-400">
                Machine Learning Model Training
            </h1>
            <p className="text-center mb-10 text-lg text-gray-300">
                This page displays the real-time `MachinePredictionStatus` and allows you to initiate a new training run.
            </p>
            {isLoadingData ? (
                <div className="flex justify-center items-center h-full">
                    <svg className="animate-spin h-8 w-8 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="ml-3 text-lg text-gray-400">Loading machine data...</span>
                </div>
            ) : liveMachines.length > 0 ? (
                <div className="flex flex-col items-center gap-6 max-w-4xl mx-auto">
                    {liveMachines.map((machine: any) => {
                        const status = predictionStatuses[machine.id];
                        const lastPrediction = status?.lastPrediction || 'Awaiting first prediction...';
                        const confidence = status?.confidence != null ? `${(status.confidence * 100).toFixed(2)}%` : 'N/A';
                        const isCurrentlyTraining = isTraining[machine.id] || status?.isTraining;
                        const severity = status?.severity || 'N/A';
                        const advise = status?.advise || 'No action required.';
                        const errorCode = status?.error_code || 'N/A';
                        const cardColorClasses = getSeverityCardColor(severity);

                        return (
                            <div key={machine.id} className={`${cardColorClasses} text-white rounded-xl p-6 shadow-lg border hover:scale-105 transition-transform w-full`}>
                                <h3 className="text-xl font-bold mb-2 truncate">Machine: {machine.name}</h3>
                                
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="font-semibold text-gray-300">Prediction:</span>
                                        <span className="text-right">{lastPrediction}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="font-semibold text-gray-300">Confidence:</span>
                                        <span className="text-right">{confidence}</span>
                                    </div>
                                    
                                    <div className="flex justify-between items-center">
                                        <span className="font-semibold text-gray-300">Severity:</span>
                                        <span className={`text-right font-bold ${getSeverityColor(severity)}`}>{severity}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="font-semibold text-gray-300">Error Code:</span>
                                        <span className="text-right">{errorCode}</span>
                                    </div>
                                    <div className="pt-2">
                                        <span className="font-semibold text-gray-300 block">Advise:</span>
                                        <p className="text-sm text-right mt-1">{advise}</p>
                                    </div>
                                </div>
                                <div className="mt-6 pt-4 border-t border-gray-700">
                                    <h4 className="font-bold text-lg mb-2 text-cyan-400">Train Model</h4>
                                    <input
                                        type="file"
                                        accept=".csv"
                                        onChange={(e) => handleFileChange(machine.id, e)}
                                        className="mb-4 block w-full text-sm text-gray-300
                                                    file:mr-4 file:py-2 file:px-4
                                                    file:rounded-full file:border-0
                                                    file:text-sm file:font-semibold
                                                    file:bg-cyan-500 file:text-white
                                                    hover:file:bg-cyan-600 transition-colors duration-200"
                                    />
                                    <button
                                        onClick={() => handleTrainRequest(machine.id)}
                                        disabled={isCurrentlyTraining || !trainingFile[machine.id]}
                                        className={`w-full py-2 px-4 rounded-md transition-colors duration-200 shadow-md ${isCurrentlyTraining ? 'bg-gray-500 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-700 text-white'}`}
                                    >
                                        {isCurrentlyTraining ? 'Training...' : 'Start Training'}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="text-center text-xl font-semibold text-gray-400 mt-20">No machines found.</div>
            )}
        </div>
    );
};

// Main component, which is exported. It renders the provider and the content.
const PredictionTestPage: React.FC = () => {
    return (
        <WebSocketProvider>
            <PredictionTestContent />
        </WebSocketProvider>
    );
};

export default PredictionTestPage;

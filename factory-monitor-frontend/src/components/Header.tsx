import React, { useState, useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import io from 'socket.io-client';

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
    machineName?: string;
}

export default function Header() {
    const [showNotifications, setShowNotifications] = useState(false);
    const [problemMachines, setProblemMachines] = useState<MachinePredictionStatus[]>([]);
    const bellRef = useRef<HTMLDivElement>(null);
    const socketRef = useRef<any | null>(null);

    // Function to handle clicks outside the notification dropdown
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
                setShowNotifications(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Effect to handle WebSocket connection and updates, and to manage localStorage
    useEffect(() => {
        // Retrieve initial state from localStorage
        const savedProblemMachines = localStorage.getItem('problemMachines');
        if (savedProblemMachines) {
            try {
                setProblemMachines(JSON.parse(savedProblemMachines));
            } catch (e) {
                console.error("Failed to parse problem machines from localStorage", e);
            }
        }

        // Initialize a new WebSocket connection for the header
        socketRef.current = io('http://localhost:5000');
    
        // Fetch initial list of machines to set up listeners
        fetch('http://localhost:5000/api/machines')
            .then(res => res.json())
            .then(machines => {
                machines.forEach((machine: any) => {
                    socketRef.current.on(`status-${machine.id}`, (status: MachinePredictionStatus) => {
                        setProblemMachines(prevMachines => {
                            const isProblem = status.severity && ['medium','high', 'critical'].includes(status.severity.toLowerCase());
                            const existingIndex = prevMachines.findIndex(m => m.machineId === status.machineId);

                            let newMachinesArray: MachinePredictionStatus[];

                            if (isProblem) {
                                if (existingIndex === -1) {
                                    // Add the new problem machine
                                    newMachinesArray = [...prevMachines, { ...status, machineName: machine.name }];
                                } else {
                                    // Update the existing problem machine
                                    newMachinesArray = [...prevMachines];
                                    newMachinesArray[existingIndex] = { ...status, machineName: machine.name };
                                }
                            } else {
                                if (existingIndex !== -1) {
                                    // Remove the machine if the problem is resolved
                                    newMachinesArray = prevMachines.filter(m => m.machineId !== status.machineId);
                                } else {
                                    newMachinesArray = prevMachines;
                                }
                            }
                            // Save the updated array to localStorage
                            localStorage.setItem('problemMachines', JSON.stringify(newMachinesArray));
                            return newMachinesArray;
                        });
                    });
                });
            })
            .catch(error => console.error("Failed to fetch initial machines for header notifications:", error));
    
        return () => {
            if (socketRef.current) {
                socketRef.current.disconnect();
            }
        };
    }, []);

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

    return (
        <header className="h-20 px-8 flex items-center justify-between bg-gray-900 shadow text-gray-100">
            <NavLink to="/FactoriesPage" className={({ isActive }) =>
                `block px-4 py-2 rounded hover:bg-gray-800 transition-colors ${isActive ? 'bg-gray-800 font-semibold' : ''}`
            }>
                <h1 className="text-xl font-bold tracking-wide text-cyan-400">Factory Monitor</h1>
            </NavLink>
            <div className="relative" ref={bellRef}>
                <button
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="relative p-2 rounded-full hover:bg-gray-700 transition-colors duration-200"
                    aria-label="Notifications"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.726A3.375 3.375 0 0014.625 5.25h-.105A1.375 1.375 0 0113.125 3.75h-2.25c-.777 0-1.396.602-1.47 1.376A3.375 3.375 0 006 9.024v.726c0 4.14 3.197 7.525 7.426 7.915a2.25 2.25 0 01-2.31 2.25h-1.5a1.125 1.125 0 100 2.25h5.25a1.125 1.125 0 100-2.25h-1.5a2.25 2.25 0 01-2.31-2.25z" />
                    </svg>
                    {problemMachines.length > 0 && (
                        <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-red-100 transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full">
                            {problemMachines.length}
                        </span>
                    )}
                </button>
                {showNotifications && (
                    <div className="absolute right-0 mt-2 w-72 bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-50">
                        <div className="p-4">
                            <h4 className="font-bold text-lg mb-2">Notifications</h4>
                            {problemMachines.length > 0 ? (
                                <ul className="space-y-2">
                                    {problemMachines.map(machine => (
                                        <li key={machine.machineId} className="flex justify-between items-center p-3 rounded-md bg-gray-700">
                                            <span>{machine.machineName}</span>
                                            <span className={`font-semibold ${getSeverityColor(machine.severity)}`}>{machine.severity}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-sm text-gray-400">No new notifications.</p>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
}

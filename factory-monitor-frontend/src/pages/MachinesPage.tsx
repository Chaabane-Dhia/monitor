import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';

import { Sensor, Machine, Factory, SensorReading } from '../types';
import { useWebSocket } from '../context/WebSocketContext';

// Helper function to calculate accumulation for a period for Energy, Water, Gas
const getAccumulatedSensorData = (
  currentFactorySensors: Sensor[], 
  timeFilter: string,
) => {
  const energySensors = currentFactorySensors.filter(s => s.name.includes("Active Energy Sensor"));
  const waterSensors = currentFactorySensors.filter(s => s.name.includes("Water Flow Sensor"));
  const gasSensors = currentFactorySensors.filter(s => s.name.includes("Gas Pressure Sensor"));

  if (energySensors.length === 0 && waterSensors.length === 0 && gasSensors.length === 0) {
    return { graphData: [], totalEnergy: 0, totalWater: 0, totalGas: 0 };
  }

  const now = new Date();
  let periodStart: Date;

  switch (timeFilter) {
    // case '1min': // Removed 1min filter option
    //   periodStart = new Date(now.getTime() - 60 * 1000);
    //   break;
    case '1hour':
      periodStart = new Date(now.getTime() - 60 * 60 * 1000);
      break;
    case '1day':
      periodStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case '1week':
      periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case '1month':
      periodStart = new Date(now);
      periodStart.setMonth(now.getMonth() - 1);
      break;
    default:
      periodStart = new Date(now.getTime() - 60 * 60 * 1000); // Default to 1 hour
      break;
  }

  // Filter readings based on periodStart and sort them by timestamp
  const filterAndSortReadings = (sensorList: Sensor[]) => {
    return sensorList.flatMap(s => s.readings.filter(r => r.timestamp.getTime() >= periodStart.getTime()))
                     .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  };

  const allEnergyReadings = filterAndSortReadings(energySensors);
  const allWaterReadings = filterAndSortReadings(waterSensors);
  const allGasReadings = filterAndSortReadings(gasSensors);

  const accumulatedData: any[] = [];
  let currentAccumulatedEnergy = 0;
  let currentAccumulatedWater = 0;
  let currentAccumulatedGas = 0;

  let segmentDurationMs: number;
  let segmentsCount: number;

  switch (timeFilter) {
    // case '1min': // Removed 1min filter option
    //   segmentDurationMs = 10 * 1000;
    //   segmentsCount = 6;
    //   break;
    case '1hour':
      segmentDurationMs = 5 * 60 * 1000;
      segmentsCount = 12;
      break;
    case '1day':
      segmentDurationMs = 60 * 60 * 1000;
      segmentsCount = 24;
      break;
    case '1week':
      segmentDurationMs = 24 * 60 * 60 * 1000;
      segmentsCount = 7;
      break;
    case '1month':
      segmentDurationMs = (30 * 24 * 60 * 60 * 1000) / 30;
      segmentsCount = 30;
      break;
    default:
      segmentDurationMs = 5 * 60 * 1000; // Default to 1 hour segment duration
      segmentsCount = 12; // Default to 1 hour segments
      break;
  }

  let segmentStartTime = new Date(periodStart.getTime());
  let energyReadingIndex = 0;
  let waterReadingIndex = 0;
  let gasReadingIndex = 0;

  for (let i = 0; i < segmentsCount; i++) {
    const segmentEndTime = new Date(segmentStartTime.getTime() + segmentDurationMs);

    let segmentEnergyIncrease = 0;
    let segmentWaterIncrease = 0;
    let segmentGasIncrease = 0;

    while (energyReadingIndex < allEnergyReadings.length && allEnergyReadings[energyReadingIndex].timestamp.getTime() < segmentEndTime.getTime()) {
      segmentEnergyIncrease += allEnergyReadings[energyReadingIndex].value;
      energyReadingIndex++;
    }

    while (waterReadingIndex < allWaterReadings.length && allWaterReadings[waterReadingIndex].timestamp.getTime() < segmentEndTime.getTime()) {
      segmentWaterIncrease += allWaterReadings[waterReadingIndex].value;
      waterReadingIndex++;
    }

    while (gasReadingIndex < allGasReadings.length && allGasReadings[gasReadingIndex].timestamp.getTime() < segmentEndTime.getTime()) {
      segmentGasIncrease += allGasReadings[gasReadingIndex].value;
      gasReadingIndex++;
    }

    currentAccumulatedEnergy += segmentEnergyIncrease;
    currentAccumulatedWater += segmentWaterIncrease;
    currentAccumulatedGas += segmentGasIncrease;

    accumulatedData.push({
      time: segmentEndTime,
      energy: +currentAccumulatedEnergy.toFixed(2),
      water: +currentAccumulatedWater.toFixed(2),
      gas: +currentAccumulatedGas.toFixed(2),
    });

    segmentStartTime = segmentEndTime;
  }

  const finalEnergy = currentAccumulatedEnergy;
  const finalWater = currentAccumulatedWater;
  const finalGas = currentAccumulatedGas;

  return {
    graphData: accumulatedData,
    totalEnergy: +finalEnergy.toFixed(2),
    totalWater: +finalWater.toFixed(2),
    totalGas: +finalGas.toFixed(2),
  };
};

interface SensorValueStat {
  value: number;
  timestamp: Date;
}

const getSensorValueStats = (readings: SensorValueStat[]) => {
  if (readings.length === 0) {
    return { min: null, max: null, avg: null, minTime: null, maxTime: null, total: null };
  }

  let minVal = readings[0].value;
  let maxVal = readings[0].value;
  let minTime = readings[0].timestamp;
  let maxTime = readings[0].timestamp;
  let sum = 0;

  for (const reading of readings) {
    const value = reading.value;
    sum += value;
    if (value < minVal) {
      minVal = value;
      minTime = reading.timestamp;
    }
    if (value > maxVal) {
      maxVal = value;
      maxTime = reading.timestamp;
    }
  }

  const avgVal = +(sum / readings.length).toFixed(2);
  const totalSum = +sum.toFixed(2);

  return {
    min: +minVal.toFixed(2),
    max: +maxVal.toFixed(2),
    avg: avgVal,
    minTime,
    maxTime,
    total: totalSum
  };
};

const getStatsFromAccumulatedData = (data: any[], key: string) => {
  if (data.length === 0) {
    return { min: null, max: null, avg: null, minTime: null, maxTime: null, total: null };
  }

  let minVal = data[0][key];
  let maxVal = data[0][key];
  let minTime = data[0].time;
  let maxTime = data[0].time;
  let sum = 0;

  for (const point of data) {
    const value = point[key];
    sum += value;
    if (value < minVal) {
      minVal = value;
      minTime = point.time;
    }
    if (value > maxVal) {
      maxVal = value;
      maxTime = point.time;
    }
  }

  const avgVal = +(sum / data.length).toFixed(2);
  const totalVal = data[data.length - 1]?.[key] || 0;

  return {
    min: +minVal.toFixed(2),
    max: +maxVal.toFixed(2),
    avg: avgVal,
    minTime,
    maxTime,
    total: +totalVal.toFixed(2)
  };
};


export default function MachinesPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const { liveFactories, liveMachines, liveSensors, isLoadingData } = useWebSocket();
  console.log("MP_STATUS: isLoadingData:", isLoadingData, "liveSensors count:", liveSensors.length);


  const [selectedFactoryId, setSelectedFactoryId] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState('1hour'); 

  // Refined useEffect for initial factory selection
  useEffect(() => {
    if (!isLoadingData && liveFactories.length > 0) {
      const factoryIdFromState = (location.state as { factoryId?: string })?.factoryId;

      if (factoryIdFromState && liveFactories.some(f => f.id === factoryIdFromState)) {
        if (selectedFactoryId !== factoryIdFromState) {
          setSelectedFactoryId(factoryIdFromState);
        }
      } else if (selectedFactoryId === null || !liveFactories.some(f => f.id === selectedFactoryId)) {
        setSelectedFactoryId(liveFactories[0].id);
      }
    }
  }, [isLoadingData, liveFactories, location.state, selectedFactoryId]);


  const selectedFactory = useMemo(() => {
    const factory = liveFactories.find(f => f.id === selectedFactoryId);
    return factory;
  }, [liveFactories, selectedFactoryId]);

  const machinesInSelectedFactory = useMemo(() => {
    if (!selectedFactory) {
      return [];
    }

    const machineIdsInSelectedFactory = new Set(selectedFactory.machines);
    const filteredMachines = liveMachines.filter(
      machine => machineIdsInSelectedFactory.has(machine.id)
    );
    return filteredMachines;
  }, [liveMachines, selectedFactory]);

  const sensorsInSelectedFactory = useMemo(() => {
    if (!selectedFactory || machinesInSelectedFactory.length === 0) {
      return [];
    }
    const sensorIdsInFactory = new Set<string>();
    machinesInSelectedFactory.forEach(machine => {
      machine.sensors.forEach(sensorId => sensorIdsInFactory.add(sensorId));
    });
    if (selectedFactory.greenEnergySensorId) {
      sensorIdsInFactory.add(selectedFactory.greenEnergySensorId);
    }
    const sensors = liveSensors.filter(sensor => sensorIdsInFactory.has(sensor.id));
    return sensors;
  }, [liveSensors, selectedFactory, machinesInSelectedFactory]);


  const { graphData: accumulatedSensorGraphData, totalEnergy, totalWater, totalGas } = useMemo(() => {
    return getAccumulatedSensorData(sensorsInSelectedFactory, timeFilter);
  }, [sensorsInSelectedFactory, timeFilter]);


  const greenEnergySensor = useMemo(() => {
    const sensor = liveSensors.find(s => selectedFactory?.greenEnergySensorId && s.id === selectedFactory.greenEnergySensorId);
    return sensor;
  }, [liveSensors, selectedFactory]);

  const greenEnergyStats = useMemo(() => {
    if (!greenEnergySensor || !greenEnergySensor.readings || greenEnergySensor.readings.length === 0) {
      return { min: null, max: null, avg: null, minTime: null, maxTime: null, total: null };
    }

    const now = new Date();
    let periodStart: Date;
    switch (timeFilter) {
      // case '1min': periodStart = new Date(now.getTime() - 60 * 1000); break; // Removed 1min filter option
      case '1hour': periodStart = new Date(now.getTime() - 60 * 60 * 1000); break;
      case '1day': periodStart = new Date(now.getTime() - 24 * 60 * 60 * 1000); break;
      case '1week': periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); break;
      case '1month':
        const oneMonthAgo = new Date(now);
        oneMonthAgo.setMonth(now.getMonth() - 1);
        periodStart = oneMonthAgo;
        break;
      default: periodStart = new Date(now.getTime() - 60 * 60 * 1000); break; // Default to 1 hour
    }

    const readingsInPeriod = greenEnergySensor.readings.filter(r => r.timestamp.getTime() >= periodStart.getTime());
    return getSensorValueStats(readingsInPeriod);
  }, [greenEnergySensor, timeFilter]);


  const energyStats = useMemo(() => {
    return getStatsFromAccumulatedData(accumulatedSensorGraphData, 'energy');
  }, [accumulatedSensorGraphData]);

  const waterStats = useMemo(() => {
    return getStatsFromAccumulatedData(accumulatedSensorGraphData, 'water');
  }, [accumulatedSensorGraphData]);

  const gasStats = useMemo(() => {
    return getStatsFromAccumulatedData(accumulatedSensorGraphData, 'gas');
  }, [accumulatedSensorGraphData]);


  const xAxisTickFormatter = useCallback((tick: Date | string) => {
    const date = typeof tick === 'string' ? new Date(tick) : tick;

    if (!(date instanceof Date) || isNaN(date.getTime())) {
      return String(tick);
    }

    switch (timeFilter) {
      // case '1min': // Removed 1min filter option
      //   return date.toLocaleTimeString([], { second: '2-digit' });
      case '1hour':
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      case '1day':
        return date.toLocaleTimeString([], { hour: '2-digit' });
      case '1week':
      case '1month':
        return date.toLocaleDateString([], { month: 'numeric', day: 'numeric' });
      default:
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); // Default to 1 hour format
    }
  }, [timeFilter]);

  const formatStatTime = useCallback((date: Date | null) => {
    if (!date) return 'N/A';
    switch (timeFilter) {
      
      case '1hour':
      case '1day':
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      case '1week':
      case '1month':
        return date.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' }) + ' ' +
                     date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      default:
        return date.toLocaleString(); // Default to general locale string
    }
  }, [timeFilter]);


  // Show a loading indicator while data is being fetched
  if (isLoadingData || !selectedFactoryId || !selectedFactory) {
    return (
      <div className="flex justify-center items-center h-full text-white text-xl">
        Loading machines data...
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-900 min-h-screen text-white">
      <h2 className="text-3xl font-bold mb-6">Factory & Machine Overview</h2>

      {/* Factory Selector */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <label htmlFor="factory-select" className="text-lg">Select Factory:</label>
        <select
          id="factory-select"
          className="bg-gray-800 border border-gray-700 rounded-md p-2 text-white focus:ring-blue-500 focus:border-blue-500"
          value={selectedFactoryId || ''}
          onChange={(e) => setSelectedFactoryId(e.target.value)}
        >
          {liveFactories.map(factory => (
            <option key={factory.id} value={factory.id}>
              {factory.name}
            </option>
          ))}
        </select>

        {/* Time Filter for Graphs */}
        <div className="ml-auto flex gap-2">
          {/* Removed 1 Min button */}
          <button
            onClick={() => setTimeFilter('1hour')}
            className={`px-4 py-2 rounded-md transition ${timeFilter === '1hour' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
          >
            1 Hour
          </button>
          <button
            onClick={() => setTimeFilter('1day')}
            className={`px-4 py-2 rounded-md transition ${timeFilter === '1day' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
          >
            1 Day
          </button>
          <button
            onClick={() => setTimeFilter('1week')}
            className={`px-4 py-2 rounded-md transition ${timeFilter === '1week' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
          >
            1 Week
          </button>
          <button
            onClick={() => setTimeFilter('1month')}
            className={`px-4 py-2 rounded-md transition ${timeFilter === '1month' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
          >
            1 Month
          </button>
        </div>
      </div>

      {/* Display Total Accumulated Values for Selected Factory */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card title="Total Consumed Energy" value={`${totalEnergy} kWh`} />
        <Card title="Total Water Consumption" value={`${totalWater} L`} />
        <Card title="Total Gas Consumption" value={`${totalGas} units`} />
        <Card title="Green Energy Production" value={`${greenEnergyStats.total !== null ? `${greenEnergyStats.total} kWh` : 'N/A'}`} />
      </div>


      {/* Sensor Accumulation Graph */}
      <div className="bg-gray-900 rounded-xl p-6 shadow mb-6">
        <h3 className="text-lg font-semibold mb-4">Accumulation Over Time for {selectedFactory.name}</h3>

        <div className="w-full h-72">
          <ResponsiveContainer>
            <LineChart data={accumulatedSensorGraphData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#444" />
              <XAxis dataKey="time" tickFormatter={xAxisTickFormatter} stroke="#999" />

              <YAxis yAxisId="energy" orientation="left" stroke="#00C49F" />
              <YAxis yAxisId="water" orientation="right" stroke="#FFBB28" />
              <YAxis yAxisId="gas" orientation="right" stroke="#FF8042" width={80} />

              <Tooltip
                  labelFormatter={(label) => {
                    if (label instanceof Date) {
                        // Removed 1min condition
                        if (timeFilter === '1hour' || timeFilter === '1day') {
                            return label.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                        } else {
                            return label.toLocaleDateString();
                        }
                    }
                    return String(label);
                  }}
                  contentStyle={{ backgroundColor: '#333', border: 'none', borderRadius: '8px' }}
                  itemStyle={{ color: '#fff' }}
              />
              <Legend />
              <Line yAxisId="energy" type="monotone" dataKey="energy" name="Accumulated Energy (kWh)" stroke="#00C49F" />
              <Line yAxisId="water" type="monotone" dataKey="water" name="Accumulated Water (L)" stroke="#FFBB28" />
              <Line yAxisId="gas" type="monotone" dataKey="gas" name="Accumulated Gas (units)" stroke="#FF8042" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-gray-800 rounded-xl p-6 shadow mt-4">
          <h4 className="text-lg font-semibold mb-3">Consumption Statistics ({timeFilter.replace('1', 'Last 1 ').replace('hour', 'Hour').replace('day', 'Day').replace('week', 'Week').replace('month', 'Month')})</h4> {/* Adjusted text */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <h5 className="text-base font-semibold text-gray-300 mb-1">Energy (kWh)</h5>
              <p className="text-sm text-gray-400">Min: <span className="font-bold">{energyStats.min !== null ? `${energyStats.min} kWh` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(energyStats.minTime)}</span></p>
              <p className="text-sm text-gray-400">Max: <span className="font-bold">{energyStats.max !== null ? `${energyStats.max} kWh` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(energyStats.maxTime)}</span></p>
              <p className="text-sm text-gray-400">Avg: <span className="font-bold">{energyStats.avg !== null ? `${energyStats.avg} kWh` : 'N/A'}</span></p>
              <p className="text-sm text-gray-400">Total: <span className="font-bold">{energyStats.total !== null ? `${energyStats.total} kWh` : 'N/A'}</span></p>
            </div>
            <div>
              <h5 className="text-base font-semibold text-gray-300 mb-1">Water (L)</h5>
              <p className="text-sm text-gray-400">Min: <span className="font-bold">{waterStats.min !== null ? `${waterStats.min} L` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(waterStats.minTime)}</span></p>
              <p className="text-sm text-gray-400">Max: <span className="font-bold">{waterStats.max !== null ? `${waterStats.max} L` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(waterStats.maxTime)}</span></p>
              <p className="text-sm text-gray-400">Avg: <span className="font-bold">{waterStats.avg !== null ? `${waterStats.avg} L` : 'N/A'}</span></p>
              <p className="text-sm text-gray-400">Total: <span className="font-bold">{waterStats.total !== null ? `${waterStats.total} L` : 'N/A'}</span></p>
            </div>
            <div>
              <h5 className="text-base font-semibold text-gray-300 mb-1">Gas (units)</h5>
              <p className="text-sm text-gray-400">Min: <span className="font-bold">{gasStats.min !== null ? `${gasStats.min} units` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(gasStats.minTime)}</span></p>
              <p className="text-sm text-gray-400">Max: <span className="font-bold">{gasStats.max !== null ? `${gasStats.max} units` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(gasStats.maxTime)}</span></p>
              <p className="text-sm text-gray-400">Avg: <span className="font-bold">{gasStats.avg !== null ? `${gasStats.avg} units` : 'N/A'}</span></p>
              <p className="text-sm text-gray-400">Total: <span className="font-bold">{gasStats.total !== null ? `${gasStats.total} units` : 'N/A'}</span></p>
            </div>
          </div>
        </div>

        <div className="bg-gray-800 rounded-xl p-6 shadow mt-4">
          <h4 className="text-lg font-semibold mb-3">Green Energy Production Statistics ({timeFilter.replace('1', 'Last 1 ').replace('hour', 'Hour').replace('day', 'Day').replace('week', 'Week').replace('month', 'Month')})</h4> {/* Adjusted text */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <h5 className="text-base font-semibold text-gray-300 mb-1">Production (kWh)</h5>
              <p className="text-sm text-gray-400">Min: <span className="font-bold">{greenEnergyStats.min !== null ? `${greenEnergyStats.min} kWh` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(greenEnergyStats.minTime)}</span></p>
              <p className="text-sm text-gray-400">Max: <span className="font-bold">{greenEnergyStats.max !== null ? `${greenEnergyStats.max} kWh` : 'N/A'}</span> <span className="text-xs text-gray-500">at {formatStatTime(greenEnergyStats.maxTime)}</span></p>
              <p className="text-sm text-gray-400">Avg: <span className="font-bold">{greenEnergyStats.avg !== null ? `${greenEnergyStats.avg} kWh` : 'N/A'}</span></p>
              <p className="text-sm text-gray-400">Total: <span className="font-bold">{greenEnergyStats.total !== null ? `${greenEnergyStats.total} kWh` : 'N/A'}</span></p>
            </div>
          </div>
        </div>

      </div>

      {/* NEW: Machines in Selected Factory Section */}
      <div className="space-y-4 mt-6">
        <h3 className="text-xl font-bold">Machines in {selectedFactory.name}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {machinesInSelectedFactory.map(machine => (
            <div
              key={machine.id}
              onClick={() => navigate('/sensors', { state: { machineId: machine.id } })}
              className="bg-gray-900 rounded-xl p-4 shadow cursor-pointer hover:ring-2 hover:ring-blue-500 transition"
            >
              <h4 className="text-lg font-semibold">{machine.name}</h4>
              <p className="text-sm text-gray-400 mt-1">ID: {machine.id}</p>
              <p className="text-sm text-blue-400 mt-2">View Sensors →</p>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}

function Card({ title, value }: { title: string; value: string }) {
  return (
    <div className="bg-gray-900 rounded-xl p-4 shadow flex flex-col justify-between">
      <h4 className="text-sm text-gray-400">{title}</h4>
      <p className="text-lg font-semibold mt-2">{value}</p>
    </div>
  );
}

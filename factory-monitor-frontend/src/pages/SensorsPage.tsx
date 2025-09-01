import { useEffect, useState, useMemo, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useWebSocket } from '../context/WebSocketContext';
import { Sensor, Machine, Factory, SensorReading } from '../types';

// Make isOutOfRange robust to handle null/undefined sensor input AND missing sensor.name
function isOutOfRange(sensor: Sensor | null | undefined): boolean {
  if (!sensor || typeof sensor.name !== 'string') {
    return false; // If sensor is null/undefined or name is not a string, it cannot be out of range
  }
  if (sensor.name.includes('Temperature')) return sensor.value > 35 || sensor.value < 10;
  if (sensor.name.includes('Flow')) return sensor.value > 80 || sensor.value < 5;
  if (sensor.name.includes('Pressure')) return sensor.value > 7 || sensor.value < 1;
  if (sensor.name.includes('Voltage')) return sensor.value > 240 || sensor.value < 210;
  if (sensor.name.includes('Current')) return sensor.value > 25 || sensor.value < 1;
  if (sensor.name.includes('Humidity')) return sensor.value > 90 || sensor.value < 30;
  if (sensor.name.includes('Energy')) return sensor.value < 0 || sensor.value > 2000;
  return false;
}

const calculateAverage = (readings: SensorReading[]) => {
  if (readings.length === 0) return 0;
  const sum = readings.reduce((acc, r) => acc + r.value, 0);
  return +(sum / readings.length).toFixed(1);
};

const calculateMin = (readings: SensorReading[]) => {
  if (readings.length === 0) return 0;
  return +Math.min(...readings.map(r => r.value)).toFixed(2);
};

const calculateMax = (readings: SensorReading[]) => {
  if (readings.length === 0) return 0;
  return +Math.max(...readings.map(r => r.value)).toFixed(2);
};

const calculateTotal = (readings: SensorReading[]) => {
  if (readings.length === 0) return 0;
  return +readings.reduce((acc, r) => acc + r.value, 0).toFixed(2);
};

// Max readings to display for the small sensor charts on this page
const MAX_SMALL_SENSOR_READINGS = 60; // Max readings for small sensors (e.g., 10 minutes at 10s interval)
const MAX_LARGE_SENSOR_READINGS = 72; // For long-period sensors, e.g., 24 hours of 20-min readings (72 readings)

// Helper to determine if a sensor is a "long-period" sensor based on its type/name
function isLongPeriodSensor(sensor: Sensor | null | undefined): boolean {
  if (!sensor || typeof sensor.type !== 'string') {
    return false;
  }
  return sensor.type === 'energy' || sensor.type === 'water' || sensor.type === 'gas';
}

export default function SensorsPage() {
  const location = useLocation();
  // Use data from WebSocketContext
  const { liveFactories, liveMachines, liveSensors, isLoadingData } = useWebSocket();

  const [machineId, setMachineId] = useState<string | null>(null);
  const [mainSensor, setMainSensor] = useState<Sensor | null>(null);
  const [timeFilter, setTimeFilter] = useState('1hour'); // Default to '1hour'

  // Effect to extract machineId from URL state on component mount/update
  useEffect(() => {
    if (location.state && (location.state as { machineId?: string }).machineId) {
      setMachineId((location.state as { machineId: string }).machineId);
    }
  }, [location.state]);

  const selectedMachine = useMemo(() => {
    return liveMachines.find(m => m.id === machineId);
  }, [liveMachines, machineId]);

  const selectedFactory = useMemo(() => {
    return selectedMachine ? liveFactories.find(f => f.machines.includes(selectedMachine.id)) : null;
  }, [selectedMachine, liveFactories]);

  const sensorsForSelectedMachine = useMemo(() => {
    if (!selectedMachine) return [];
    const sensorIdsInMachine = new Set(selectedMachine.sensors);
    const filteredSensors = liveSensors.filter(sensor => sensorIdsInMachine.has(sensor.id));
    return filteredSensors;
  }, [liveSensors, selectedMachine]);

  // EFFECT: Manage mainSensor state
  useEffect(() => {
    // Only attempt to set mainSensor if data is loaded, a machine is selected, and there are sensors for it
    if (!isLoadingData && selectedMachine && sensorsForSelectedMachine.length > 0) {
      // If mainSensor is currently null, or if the current mainSensor is not among the sensors
      // for the newly selected machine (e.g., switched machine), then pick a new default.
      if (!mainSensor || !sensorsForSelectedMachine.some(s => s.id === mainSensor.id)) {
        const defaultMain = sensorsForSelectedMachine.find(s => s.name.includes("Active Energy Sensor")) || sensorsForSelectedMachine[0];
        setMainSensor(defaultMain);
      }
    } else if (!selectedMachine || sensorsForSelectedMachine.length === 0) {
      // If no machine is selected or no sensors for the machine, clear mainSensor
      setMainSensor(null);
    }
  }, [isLoadingData, selectedMachine, sensorsForSelectedMachine, mainSensor]);

  const currentMainSensor = useMemo(() => {
    // Always try to find the latest version of the main sensor from liveSensors
    // This ensures we have the most up-to-date readings and value for the main sensor display
    return liveSensors.find(s => s.id === mainSensor?.id) || mainSensor;
  }, [liveSensors, mainSensor]);

  // Helper functions using useCallback for memoization
  const getMachineNameForSensor = useCallback((sensorId: string) => {
    const sensor = liveSensors.find(s => s.id === sensorId);
    if (sensor && sensor.machineId) {
      const machine = liveMachines.find(m => m.id === sensor.machineId);
      return machine ? machine.name : 'Unknown Machine';
    }
    return 'N/A';
  }, [liveSensors, liveMachines]);

  const getFactoryNameForMachine = useCallback((machineId: string) => {
    const machine = liveMachines.find(m => m.id === machineId);
    if (machine) {
      const factory = liveFactories.find(f => f.machines.includes(machine.id));
      return factory ? factory.name : 'Unknown Factory';
    }
    return "Unknown Factory";
  }, [liveMachines, liveFactories]);

  const filteredMainSensorReadings = useMemo(() => {
    if (!currentMainSensor || !currentMainSensor.readings || currentMainSensor.readings.length === 0) return [];

    const now = new Date();
    let periodStart: Date;
    let filteredData: { timestamp: Date; value: number }[] = [];
    const rawReadings = currentMainSensor.readings;

    switch (timeFilter) {
      case '1hour':
        periodStart = new Date(now.getTime() - 60 * 60 * 1000);
        const readingsInLastHour = rawReadings.filter(r => r.timestamp.getTime() >= periodStart.getTime());

        // Aggregate data into 5-minute segments for 1 hour
        for (let i = 0; i < 12; i++) { // 12 segments of 5 minutes in an hour
          const segmentStart = new Date(periodStart.getTime() + i * 5 * 60 * 1000);
          const segmentEnd = new Date(periodStart.getTime() + (i + 1) * 5 * 60 * 1000);

          const segmentReadings = readingsInLastHour.filter(
            r => r.timestamp.getTime() >= segmentStart.getTime() && r.timestamp.getTime() < segmentEnd.getTime()
          );

          filteredData.push({
            timestamp: segmentEnd,
            value: calculateAverage(segmentReadings),
          });
        }
        break;

      case '1day':
        periodStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const readingsInLastDay = rawReadings.filter(r => r.timestamp.getTime() >= periodStart.getTime());

        // Aggregate data into hourly segments for 1 day
        for (let i = 0; i < 24; i++) { // 24 segments of 1 hour in a day
          const segmentStart = new Date(periodStart.getTime() + i * 60 * 60 * 1000);
          const segmentEnd = new Date(periodStart.getTime() + (i + 1) * 60 * 60 * 1000);

          const segmentReadings = readingsInLastDay.filter(
            r => r.timestamp.getTime() >= segmentStart.getTime() && r.timestamp.getTime() < segmentEnd.getTime()
          );

          filteredData.push({
            timestamp: segmentEnd,
            value: calculateAverage(segmentReadings),
          });
        }
        break;

      case '1week':
        periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const readingsInLastWeek = rawReadings.filter(r => r.timestamp.getTime() >= periodStart.getTime());

        // Aggregate data into daily segments for 1 week
        for (let i = 0; i < 7; i++) { // 7 segments of 1 day in a week
          const segmentStart = new Date(periodStart.getTime() + i * 24 * 60 * 60 * 1000);
          const segmentEnd = new Date(periodStart.getTime() + (i + 1) * 24 * 60 * 60 * 1000);

          const segmentReadings = readingsInLastWeek.filter(
            r => r.timestamp.getTime() >= segmentStart.getTime() && r.timestamp.getTime() < segmentEnd.getTime()
          );

          filteredData.push({
            timestamp: segmentEnd,
            value: calculateAverage(segmentReadings),
          });
        }
        break;

      case '1month':
        periodStart = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds());
        const readingsInLastMonth = rawReadings.filter(r => r.timestamp.getTime() >= periodStart.getTime());

        // Aggregate data into daily segments for 1 month (approx 30 days)
        for (let i = 0; i < 30; i++) {
          const segmentStart = new Date(periodStart);
          segmentStart.setDate(periodStart.getDate() + i);
          const segmentEnd = new Date(periodStart);
          segmentEnd.setDate(periodStart.getDate() + i + 1);

          const segmentReadings = readingsInLastMonth.filter(
            r => r.timestamp.getTime() >= segmentStart.getTime() && r.timestamp.getTime() < segmentEnd.getTime()
          );

          filteredData.push({
            timestamp: segmentEnd,
            value: calculateAverage(segmentReadings),
          });
        }
        break;

      default:
        // Default to 1 hour aggregation if timeFilter is unrecognized or not provided
        periodStart = new Date(now.getTime() - 60 * 60 * 1000);
        const defaultReadings = rawReadings.filter(r => r.timestamp.getTime() >= periodStart.getTime());
        for (let i = 0; i < 12; i++) {
          const segmentStart = new Date(periodStart.getTime() + i * 5 * 60 * 1000);
          const segmentEnd = new Date(periodStart.getTime() + (i + 1) * 5 * 60 * 1000);
          const segmentReadings = defaultReadings.filter(
            r => r.timestamp.getTime() >= segmentStart.getTime() && r.timestamp.getTime() < segmentEnd.getTime()
          );
          filteredData.push({ timestamp: segmentEnd, value: calculateAverage(segmentReadings) });
        }
        break;
    }
    return filteredData;
  }, [currentMainSensor?.readings, timeFilter]);

  const mainSensorStats = useMemo(() => {
    if (!currentMainSensor || !currentMainSensor.readings || currentMainSensor.readings.length === 0) {
      return { min: null, max: null, avg: null, minTime: null, maxTime: null };
    }

    const now = new Date();
    let periodStart: Date;

    switch (timeFilter) {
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
        periodStart = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds());
        break;
      default:
        // Default to 1 hour if timeFilter is unrecognized
        periodStart = new Date(now.getTime() - 60 * 60 * 1000);
        break;
    }

    const readingsInPeriod = currentMainSensor.readings.filter(r => r.timestamp.getTime() >= periodStart.getTime());

    if (readingsInPeriod.length === 0) {
      return { min: null, max: null, avg: null, minTime: null, maxTime: null };
    }

    let minVal = readingsInPeriod[0].value;
    let maxVal = readingsInPeriod[0].value;
    let minTime = readingsInPeriod[0].timestamp;
    let maxTime = readingsInPeriod[0].timestamp;
    let sum = 0;

    for (const reading of readingsInPeriod) {
      sum += reading.value;
      if (reading.value < minVal) {
        minVal = reading.value;
        minTime = reading.timestamp;
      }
      if (reading.value > maxVal) {
        maxVal = reading.value;
        maxTime = reading.timestamp;
      }
    }

    const avgVal = +(sum / readingsInPeriod.length).toFixed(1);

    return { min: minVal, max: maxVal, avg: avgVal, minTime, maxTime };
  }, [currentMainSensor?.readings, timeFilter]);

  const xAxisTickFormatter = useCallback((tick: Date | string) => {
    const date = typeof tick === 'string' ? new Date(tick) : tick;

    if (!(date instanceof Date) || isNaN(date.getTime())) {
      return String(tick);
    }

    switch (timeFilter) {
      case '1hour':
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      case '1day':
        return date.toLocaleTimeString([], { hour: '2-digit' });
      case '1week':
      case '1month':
        return date.toLocaleDateString([], { month: 'numeric', day: 'numeric' });
      default:
        // Default for unrecognized or '1hour'
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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
        // Default for unrecognized or '1hour'
        return date.toLocaleString();
    }
  }, [timeFilter]);

  // Show a loading indicator while data is being fetched or if no machine/main sensor is selected yet
  if (isLoadingData || !machineId || !selectedMachine || !currentMainSensor) {
    return (
      <div className="flex justify-center items-center h-full text-white text-xl">
        Loading sensor data...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 bg-gray-900 min-h-screen text-white">
      <h2 className="text-3xl font-bold mb-2">
        {selectedMachine ? `Sensors for ${selectedMachine.name}` : 'All Individual Sensors'}
      </h2>
      {selectedFactory && (
        <p className="text-lg text-gray-400 -mt-2 mb-6">
          Factory: {selectedFactory.name}
        </p>
      )}

      <div className="flex flex-col xl:flex-row gap-6 h-[calc(100vh-10rem)] min-h-0 overflow-hidden">
        {/* === LEFT: Main Large Graph === */}
        <div className="flex-1 bg-gray-900 rounded-xl p-4 shadow space-y-4 flex flex-col">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">
              {currentMainSensor.name}
            </h3>
            <span className={`text-xl font-semibold ${isOutOfRange(currentMainSensor) ? 'text-red-400' : 'text-gray-400'}`}>
              {currentMainSensor.value.toFixed(2)} {currentMainSensor.unit} {isOutOfRange(currentMainSensor) && '⚠️'}
            </span>
          </div>

          {/* Time Filter Dropdown */}
          <div className="flex justify-end">
            <select
              className="bg-gray-800 text-white p-2 rounded"
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value)}
            >
              {/* Removed the 1min option */}
              <option value="1hour">Last 1 Hour</option>
              <option value="1day">Last 1 Day</option>
              <option value="1week">Last 1 Week</option>
              <option value="1month">Last 1 Month</option>
            </select>
          </div>

          {/* Main Chart */}
          <div className="w-full flex-1 min-h-0">
            <div style={{ height: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={filteredMainSensorReadings}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="timestamp"
                    minTickGap={5}
                    tickFormatter={xAxisTickFormatter}
                  />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(label) => {
                      if (label instanceof Date) {
                        if (timeFilter === '1hour' || timeFilter === '1day') { // Removed '1min'
                          return label.toLocaleString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                        } else {
                          return label.toLocaleDateString();
                        }
                      }
                      return String(label);
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={isOutOfRange(currentMainSensor) ? '#FF4444' : '#00C49F'}
                    strokeWidth={3}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Main Sensor Statistics */}
          <div className="bg-gray-800 rounded-lg p-3 text-white text-sm mt-4">
            <h4 className="font-semibold text-base mb-2">Period Statistics</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <p className="text-gray-400">Min Value:</p>
                <p className="font-bold">{mainSensorStats.min !== null ? `${mainSensorStats.min} ${currentMainSensor.unit}` : 'N/A'}</p>
              </div>
              <div>
                <p className="text-gray-400">Max Value:</p>
                <p className="font-bold">{mainSensorStats.max !== null ? `${mainSensorStats.max} ${currentMainSensor.unit}` : 'N/A'}</p>
              </div>
              <div>
                <p className="text-gray-400">Average Value:</p>
                <p className="font-bold">{mainSensorStats.avg !== null ? `${mainSensorStats.avg} ${currentMainSensor.unit}` : 'N/A'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* === RIGHT: Smaller Sensor Graphs (list all sensors and allow selection) === */}
        <div className="flex flex-col gap-4 w-full xl:w-1/3 min-h-0 overflow-y-auto hide-scrollbar">
          {sensorsForSelectedMachine.map(sensor => (
            <div
              key={sensor.id}
              onClick={() => setMainSensor(sensor)}
              className={`bg-gray-900 rounded-xl p-4 shadow space-y-2 transition cursor-pointer ${
                isOutOfRange(sensor) ? 'ring-2 ring-red-500 bg-red-900/80' : ''
              } ${sensor.id === currentMainSensor?.id ? 'ring-2 ring-cyan-500' : 'opacity-70 hover:opacity-100'}`}
            >
              <div className="flex justify-between items-center">
                <h4 className="text-sm font-semibold">{sensor.name}</h4>
                <span className={`text-sm font-semibold ${isOutOfRange(sensor) ? 'text-red-400' : 'text-gray-400'}`}>
                  {sensor.value.toFixed(2)} {sensor.unit} {isOutOfRange(sensor) && '⚠️'}
                </span>
              </div>
              <p className="text-xs text-gray-500 -mt-1 mb-2">
                Machine: {getMachineNameForSensor(sensor.id)} | Factory: {getFactoryNameForMachine(sensor.machineId || '')}
              </p>

              {/* Small sensor chart */}
              <div className="w-full">
                <div style={{ height: '100px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sensor.readings.slice(- (isLongPeriodSensor(sensor) ? MAX_LARGE_SENSOR_READINGS : MAX_SMALL_SENSOR_READINGS))}>
                      <XAxis hide dataKey="timestamp" />
                      <YAxis hide />
                      <Tooltip
                        labelFormatter={(label) => {
                          if (label instanceof Date) {
                            return label.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                          }
                          return String(label);
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke={isOutOfRange(sensor) ? '#FF4444' : '#00C49F'}
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
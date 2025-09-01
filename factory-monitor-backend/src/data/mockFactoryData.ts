import { Factory, Machine, Sensor, SensorReading } from '../domain/entities';

// Constants for data generation
const SIMULATION_INTERVAL_SECONDS = 15; // Default interval for smaller graphs/sensors
const LONG_INTERVAL_SECONDS = 10 * 60; // 5 minutes in seconds (Updated comment)
// Calculate reading count for ~1 month at 20-minute intervals
const LONG_READING_COUNT = Math.ceil(1 * 8 * 24 * 60 * 60 / LONG_INTERVAL_SECONDS);
const MAX_SMALL_SENSOR_READINGS = 60; // Max readings for small sensors (e.g., 10 minutes at 10s interval)


const createMockSensor = (
  id: string,
  name: string,
  unit: string,
  initialValue: number,
  readingCount: number,
  simulationIntervalSeconds: number,
  machineId: string | null = null,
  factoryId: string
): Sensor => {
  const readings: SensorReading[] = [];
  let currentValue = initialValue;
  const now = new Date();

  for (let i = 0; i < readingCount; i++) {
    const time = new Date(now.getTime() - (readingCount - 1 - i) * simulationIntervalSeconds * 1000);
    const delta = (Math.random() - 0.5) * 2;
    currentValue = +(currentValue + delta).toFixed(2);

    if (currentValue < 0 && !name.includes("Temperature") && !name.includes("Energy")) {
        currentValue = 0;
    }
    if (name.includes("Temperature")) {
        if (currentValue < -10) currentValue = -10;
        if (currentValue > 40) currentValue = 40;
    } else if (name.includes("Flow")) {
        if (currentValue < 0) currentValue = 0;
        if (currentValue > 100) currentValue = 100;
    } else if (name.includes("Pressure")) {
        if (currentValue < 0) currentValue = 0;
        if (currentValue > 10) currentValue = 10;
    } else if (name.includes("Humidity")) {
        if (currentValue < 0) currentValue = 0;
        if (currentValue > 100) currentValue = 100;
    } else if (name.includes("Voltage")) {
        if (currentValue < 200) currentValue = 200;
        if (currentValue > 240) currentValue = 240;
    } else if (currentValue < 0) {
        currentValue = 0;
    }

    readings.push({ sensorId: id, value: currentValue, timestamp: time });
  }

  return {
    id,
    name,
    unit,
    // The 'value' property is not part of the backend Sensor entity,
    // but the frontend Sensor type has it. For backend seeding, we don't include it here.
    readings, // This array contains the historical readings for seeding
    type: name.includes("Energy") ? "energy" :
          name.includes("Flow") ? "water" :
          name.includes("Pressure") ? "gas" :
          name.includes("Temperature") ? "temperature" :
          name.includes("Humidity") ? "humidity" :
          name.includes("Voltage") ? "voltage" :
          name.includes("Current") ? "current" : "unknown",
    minThreshold: null,
    maxThreshold: null,
    machineId,
    factoryId,
    simulationIntervalSeconds,
  };
};

// --- Define Factories ---
export const factoriesData: Factory[] = [
  { 
    id: "F1", 
    name: "Alpha Industrial Co.", 
    greenEnergySensorId: "GE1", 
    machines: ["M1", "M2", "M3"],
    latitude: 40.7128,
    longitude: -74.0060,
    description: "Acme Manufacturing is a leader in advanced fabrication and assembly, specializing in large-scale industrial components and rapid prototyping. We utilize a state-of-the-art facility with cutting-edge robotics and sustainable practices to deliver high-quality products to clients worldwide. \n\n For business inquiries, please contact our team at: \n Email: info@acmemanufacturing.com \n Phone: +1 (555) 123-4567"
,
    imageUrl: "https://t3.ftcdn.net/jpg/01/02/59/14/360_F_102591496_V9eadDA5IvkpHcX5T5xxjeal4HbvM57i.jpg",
    vehicleIds: ["V1", "V2"],
  },
  { 
    id: "F2", 
    name: "Beta Manufacturing Ltd.", 
    greenEnergySensorId: "GE2", 
    machines: ["M4", "M5", "M6"],
    latitude: 34.0522,
    longitude: -118.2437,
    description: "Acme Manufacturing is a leader in advanced fabrication and assembly, specializing in large-scale industrial components and rapid prototyping. We utilize a state-of-the-art facility with cutting-edge robotics and sustainable practices to deliver high-quality products to clients worldwide. \n\n For business inquiries, please contact our team at: \n Email: info@acmemanufacturing.com \n Phone: +1 (555) 123-4567"
,
    imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQv0v15p7ir2dHmNithECf37L0Sts-ppCN8YA&s",
    vehicleIds: ["V3", "V4"],
  },
];

// --- Define Machines ---
// Updated machinesData to include all relevant sensor IDs
export const machinesData: Machine[] = [
  { id: "M1", name: "Assembly Line 1", factoryId: "F1", sensors: ["AE1-F1-M1", "RE1-F1-M1", "WS1-F1-M1", "GS1-F1-M1"] },
  { id: "M2", name: "Welding Robot", factoryId: "F1", sensors: ["TMP1-F1-M2", "HUM1-F1-M2", "AE1-F1-M2", "RE1-F1-M2", "WS1-F1-M2", "GS1-F1-M2"] }, // Added long-period sensors
  { id: "M3", name: "Packaging Bot", factoryId: "F1", sensors: ["VOL1-F1-M3", "CUR1-F1-M3", "AE1-F1-M3", "RE1-F1-M3", "WS1-F1-M3", "GS1-F1-M3"] }, // Added long-period sensors
  { id: "M4", name: "CNC Machine", factoryId: "F2", sensors: ["AE2-F2-M4", "WS2-F2-M4"] },
  { id: "M5", name: "3D Printer", factoryId: "F2", sensors: ["TMP2-F2-M5", "VOL2-F2-M5", "AE2-F2-M5", "RE2-F2-M5", "WS2-F2-M5", "GS2-F2-M5"] }, // Added long-period sensors
  { id: "M6", name: "Quality Control", factoryId: "F2", sensors: ["CUR2-F2-M6", "HUM2-F2-M6", "AE2-F2-M6", "RE2-F2-M6", "WS2-F2-M6", "GS2-F2-M6"] }, // Added long-period sensors
];

// --- Define Sensors ---
export const sensorsData: Sensor[] = [];

// Generate sensors for M1 (Factory 1)
sensorsData.push(createMockSensor("AE1-F1-M1", "Active Energy Sensor (AL1)", "kWh", 980, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M1", "F1"));
sensorsData.push(createMockSensor("RE1-F1-M1", "Reactive Energy Sensor (AL1)", "kVARh", 200, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M1", "F1"));
sensorsData.push(createMockSensor("WS1-F1-M1", "Water Flow Sensor (AL1)", "L/min", 50, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M1", "F1"));
sensorsData.push(createMockSensor("GS1-F1-M1", "Gas Pressure Sensor (AL1)", "bar", 5, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M1", "F1"));

// Generate sensors for M2 (Factory 1)
sensorsData.push(createMockSensor("TMP1-F1-M2", "Temperature Sensor (WR)", "°C", 25, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M2", "F1"));
sensorsData.push(createMockSensor("HUM1-F1-M2", "Humidity Sensor (WR)", "%", 60, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M2", "F1"));
sensorsData.push(createMockSensor("AE1-F1-M2", "Active Energy Sensor (WR)", "kWh", 990, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M2", "F1")); // New
sensorsData.push(createMockSensor("RE1-F1-M2", "Reactive Energy Sensor (WR)", "kVARh", 210, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M2", "F1")); // New
sensorsData.push(createMockSensor("WS1-F1-M2", "Water Flow Sensor (WR)", "L/min", 52, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M2", "F1")); // New
sensorsData.push(createMockSensor("GS1-F1-M2", "Gas Pressure Sensor (WR)", "bar", 5.2, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M2", "F1")); // New

// Generate sensors for M3 (Factory 1)
sensorsData.push(createMockSensor("VOL1-F1-M3", "Voltage Sensor (PB)", "V", 220, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M3", "F1"));
sensorsData.push(createMockSensor("CUR1-F1-M3", "Current Sensor (PB)", "A", 10, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M3", "F1"));
sensorsData.push(createMockSensor("AE1-F1-M3", "Active Energy Sensor (PB)", "kWh", 970, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M3", "F1")); // New
sensorsData.push(createMockSensor("RE1-F1-M3", "Reactive Energy Sensor (PB)", "kVARh", 195, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M3", "F1")); // New
sensorsData.push(createMockSensor("WS1-F1-M3", "Water Flow Sensor (PB)", "L/min", 48, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M3", "F1")); // New
sensorsData.push(createMockSensor("GS1-F1-M3", "Gas Pressure Sensor (PB)", "bar", 4.9, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M3", "F1")); // New

// Generate sensors for M4 (Factory 2)
sensorsData.push(createMockSensor("AE2-F2-M4", "Active Energy Sensor (CNC)", "kWh", 1050, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M4", "F2"));
sensorsData.push(createMockSensor("WS2-F2-M4", "Water Flow Sensor (CNC)", "L/min", 55, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M4", "F2"));
sensorsData.push(createMockSensor("RE2-F2-M4", "Reactive Energy Sensor (CNC)", "kVARh", 220, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M4", "F2")); // New
sensorsData.push(createMockSensor("GS2-F2-M4", "Gas Pressure Sensor (CNC)", "bar", 6, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M4", "F2")); // New

// Generate sensors for M5 (Factory 2)
sensorsData.push(createMockSensor("TMP2-F2-M5", "Temperature Sensor (3DP)", "°C", 26, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M5", "F2"));
sensorsData.push(createMockSensor("VOL2-F2-M5", "Voltage Sensor (3DP)", "V", 225, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M5", "F2"));
sensorsData.push(createMockSensor("AE2-F2-M5", "Active Energy Sensor (3DP)", "kWh", 1030, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M5", "F2")); // New
sensorsData.push(createMockSensor("RE2-F2-M5", "Reactive Energy Sensor (3DP)", "kVARh", 215, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M5", "F2")); // New
sensorsData.push(createMockSensor("WS2-F2-M5", "Water Flow Sensor (3DP)", "L/min", 53, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M5", "F2")); // New
sensorsData.push(createMockSensor("GS2-F2-M5", "Gas Pressure Sensor (3DP)", "bar", 5.8, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M5", "F2")); // New

// Generate sensors for M6 (Factory 2)
sensorsData.push(createMockSensor("CUR2-F2-M6", "Current Sensor (QC)", "A", 12, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M6", "F2"));
sensorsData.push(createMockSensor("HUM2-F2-M6", "Humidity Sensor (QC)", "%", 65, MAX_SMALL_SENSOR_READINGS, SIMULATION_INTERVAL_SECONDS, "M6", "F2"));
sensorsData.push(createMockSensor("AE2-F2-M6", "Active Energy Sensor (QC)", "kWh", 1010, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M6", "F2")); // New
sensorsData.push(createMockSensor("RE2-F2-M6", "Reactive Energy Sensor (QC)", "kVARh", 205, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M6", "F2")); // New
sensorsData.push(createMockSensor("WS2-F2-M6", "Water Flow Sensor (QC)", "L/min", 50, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M6", "F2")); // New
sensorsData.push(createMockSensor("GS2-F2-M6", "Gas Pressure Sensor (QC)", "bar", 5.5, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, "M6", "F2")); // New


// Generate green energy sensors (factory-level)
sensorsData.push(createMockSensor("GE1", "Green Energy Production (F1)", "kWh", 450, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, null, "F1"));
sensorsData.push(createMockSensor("GE2", "Green Energy Production (F2)", "kWh", 350, LONG_READING_COUNT, LONG_INTERVAL_SECONDS, null, "F2"));

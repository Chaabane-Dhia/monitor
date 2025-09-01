import { Sensor, SensorReading } from '../entities';

export class SensorDataGeneratorService {
  private sensors: Sensor[]; // The list of sensor definitions this generator will simulate readings for
  private lastReadingValues: Map<string, number>; // Stores the last generated value for each sensor to ensure smooth, continuous simulation

  constructor(initialSensors: Sensor[]) {
    this.sensors = initialSensors;
    this.lastReadingValues = new Map();
    // Initialize the 'lastReadingValues' map for each sensor with a sensible starting value.
    // This ensures that when simulation begins, readings start from a realistic point.
    this.sensors.forEach(s => {
      this.lastReadingValues.set(s.id, this.getInitialSensorValue(s.type));
    });
  }

  /**
   * Provides a reasonable initial value for a sensor based on its type.
   * This is used when a sensor starts generating readings for the first time or after a reset.
   */
  private getInitialSensorValue(type: string): number {
    // These values are chosen to provide a realistic starting point for the simulation.
    // Random offsets are added to ensure variety across different sensor instances of the same type.
    switch (type) {
      case 'active_energy': return 1000 + (Math.random() * 100 - 50); // Kilowatt-hours (kWh)
      case 'reactive_energy': return 200 + (Math.random() * 20 - 10); // Kilovolt-ampere reactive-hours (kVARh)
      case 'water_flow': return 50 + (Math.random() * 10 - 5);      // Liters per minute (L/min)
      case 'gas_pressure': return 5 + (Math.random() * 1 - 0.5);    // Bar (pressure unit)
      case 'temperature': return 25 + (Math.random() * 5 - 2.5);    // Degrees Celsius (°C)
      case 'humidity': return 60 + (Math.random() * 10 - 5);       // Percentage (%)
      case 'voltage': return 220 + (Math.random() * 5 - 2.5);       // Volts (V)
      case 'current': return 10 + (Math.random() * 2 - 1);         // Amperes (A)
      case 'green_energy_production': return 450 + (Math.random() * 50 - 25); // Kilowatt-hours (kWh)
      default: return 10 + (Math.random() * 2 - 1); // Default value for any unhandled sensor types
    }
  }

  /**
   * Generates a single new mock reading for a given sensor.
   * The new value is based on the sensor's last reading, with a small random fluctuation.
   * It also enforces min/max thresholds if they are defined for the sensor.
   */
  public generateNewReading(sensor: Sensor): SensorReading {
    // Retrieve the last recorded value for the sensor to maintain continuity in the simulation.
    // If no previous value exists (e.g., first reading), use an initial value.
    let lastValue = this.lastReadingValues.get(sensor.id) || this.getInitialSensorValue(sensor.type);

    // Generate a random delta (change) to simulate fluctuations.
    // This will be a value between -1 and +1.
    const delta = (Math.random() - 0.5) * 2;

    // Calculate the new value and round it to one decimal place for consistency.
    let newValue = +(lastValue + delta).toFixed(1);

    // Apply specific constraints (min/max thresholds) based on the sensor's type.
    // This ensures that simulated readings stay within realistic operational bounds.
    switch (sensor.type) {
      case 'temperature':
        // Ensure temperature stays within defined thresholds, or default range if not specified.
        if (newValue < (sensor.minThreshold ?? -10)) newValue = (sensor.minThreshold ?? -10);
        if (newValue > (sensor.maxThreshold ?? 40)) newValue = (sensor.maxThreshold ?? 40);
        break;
      case 'water_flow':
        // Water flow should not be negative and stay within a typical operational range.
        if (newValue < (sensor.minThreshold ?? 0)) newValue = (sensor.minThreshold ?? 0);
        if (newValue > (sensor.maxThreshold ?? 100)) newValue = (sensor.maxThreshold ?? 100);
        break;
      case 'gas_pressure':
        // Gas pressure should not be negative and stay within a typical operational range.
        if (newValue < (sensor.minThreshold ?? 0)) newValue = (sensor.minThreshold ?? 0);
        if (newValue > (sensor.maxThreshold ?? 10)) newValue = (sensor.maxThreshold ?? 10);
        break;
      case 'active_energy':
      case 'reactive_energy':
      case 'green_energy_production':
        // Energy values typically do not go below zero.
        if (newValue < (sensor.minThreshold ?? 0)) newValue = (sensor.minThreshold ?? 0);
        break;
      case 'humidity':
        // Humidity values are percentages, so they should be between 0 and 100.
        if (newValue < (sensor.minThreshold ?? 0)) newValue = (sensor.minThreshold ?? 0);
        if (newValue > (sensor.maxThreshold ?? 100)) newValue = (sensor.maxThreshold ?? 100);
        break;
      case 'voltage':
        // Voltage should stay within a typical operating range.
        if (newValue < (sensor.minThreshold ?? 200)) newValue = (sensor.minThreshold ?? 200);
        if (newValue > (sensor.maxThreshold ?? 240)) newValue = (sensor.maxThreshold ?? 240);
        break;
      case 'current':
        // Current should not be negative and stay within a typical operating range.
        if (newValue < (sensor.minThreshold ?? 0)) newValue = (sensor.minThreshold ?? 0);
        if (newValue > (sensor.maxThreshold ?? 30)) newValue = (sensor.maxThreshold ?? 30);
        break;
    }

    // Update the last recorded value for this sensor, ensuring continuity for the next reading.
    this.lastReadingValues.set(sensor.id, newValue);

    // Return the newly generated sensor reading entity.
    return {
      sensorId: sensor.id,
      value: newValue,
      timestamp: new Date(), // Set the timestamp to the current time
    };
  }

  /**
   * Updates the internal list of sensors that this generator is simulating.
   * This is crucial when sensors are loaded from a persistent store (like a database)
   * after the initial construction of the service.
   */
  public updateSensors(newSensors: Sensor[]): void {
    this.sensors = newSensors;
    // For any sensors newly added to the list, ensure their 'lastReadingValues' are initialized.
    newSensors.forEach(s => {
      if (!this.lastReadingValues.has(s.id)) {
        this.lastReadingValues.set(s.id, this.getInitialSensorValue(s.type));
      }
    });
  }

  /**
   * Returns the current list of sensor definitions managed by this generator.
   */
  public getSensors(): Sensor[] {
    return this.sensors;
  }
}
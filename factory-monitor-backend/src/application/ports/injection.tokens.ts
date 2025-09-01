
// Define unique string tokens for each repository and service interface.
// These strings will be used at runtime by NestJS's DI container.
export const FACTORY_REPOSITORY_TOKEN = 'IFactoryRepository';
export const MACHINE_REPOSITORY_TOKEN = 'IMachineRepository';
export const SENSOR_REPOSITORY_TOKEN = 'ISensorRepository';
export const VEHICLE_REPOSITORY_TOKEN = 'IVehicleRepository'; 
export const MILEAGE_RECORD_REPOSITORY_TOKEN = 'IMileageRecordRepository'; 
export const WEBSOCKET_SERVICE_TOKEN = 'IWebSocketService';
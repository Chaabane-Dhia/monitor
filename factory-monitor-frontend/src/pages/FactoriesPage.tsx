import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Factory, Vehicle, MileageRecord } from '../types';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { motion, AnimatePresence } from 'framer-motion';

// Fix for default marker icon not showing (Leaflet quirk)
const markerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41],
});

const API_URL = 'http://localhost:5000/api/factories';

// Reusable Modal Component with explicit types and visual enhancements
interface ModalProps {
  children: React.ReactNode;
  onClose: () => void;
  title: string;
}

const Modal: React.FC<ModalProps> = ({ children, onClose, title }) => (
  <AnimatePresence>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[1000] p-4"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-gray-800 p-8 rounded-2xl shadow-2xl w-full max-w-lg relative border border-gray-700"
      >
        <h3 className="text-2xl font-bold mb-6 text-white">{title}</h3>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors duration-200"
          aria-label="Close modal"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        {children}
      </motion.div>
    </motion.div>
  </AnimatePresence>
);

const FactoriesPage = () => {
  const [factories, setFactories] = useState<Factory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFactory, setSelectedFactory] = useState<Factory | null>(null);
  const [markerPosition, setMarkerPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [showMileageModal, setShowMileageModal] = useState(false);
  const [currentVehicle, setCurrentVehicle] = useState<Partial<Vehicle> | null>(null);
  const [newMileageRecord, setNewMileageRecord] = useState<Partial<MileageRecord>>({ operator: 'Dhia' });
  const [isEditingLocation, setIsEditingLocation] = useState(false);

  useEffect(() => {
    fetchFactories();
  }, []);

  const fetchFactories = async () => {
    try {
      const response = await axios.get<Factory[]>(API_URL);
      setFactories(response.data);
      if (response.data.length > 0) {
        handleSelectFactory(response.data[0]);
      }
    } catch (err) {
      setError('Failed to fetch factories.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchVehicles = async (factoryId: string) => {
    try {
      const response = await axios.get<Vehicle[]>(`${API_URL}/${factoryId}/vehicles`);
      setVehicles(response.data);
    } catch (err) {
      setError('Failed to fetch vehicles.');
      console.error(err);
    }
  };

  const handleSelectFactory = (factory: Factory) => {
    setSelectedFactory(factory);
    if (factory.latitude && factory.longitude) {
      setMarkerPosition({ lat: factory.latitude, lng: factory.longitude });
    } else {
      setMarkerPosition(null);
    }
    fetchVehicles(factory.id);
    setIsEditingLocation(false);
  };

  const handleSaveCoordinates = async () => {
    if (!selectedFactory || !markerPosition) return;

    setLoading(true);
    try {
      await axios.put(`${API_URL}/${selectedFactory.id}`, {
        ...selectedFactory,
        latitude: markerPosition.lat,
        longitude: markerPosition.lng,
      });
      fetchFactories();
      setSelectedFactory((prev) => prev ? { ...prev, latitude: markerPosition.lat, longitude: markerPosition.lng } : null);
    } catch (err) {
      setError('Failed to save coordinates.');
      console.error(err);
    } finally {
      setLoading(false);
      setIsEditingLocation(false);
    }
  };

  const handleCreateVehicleClick = () => {
    setCurrentVehicle({ gasConsumptionPerKm: 0 });
    setShowVehicleModal(true);
  };

  const handleEditVehicleClick = (vehicle: Vehicle) => {
    setCurrentVehicle(vehicle);
    setShowVehicleModal(true);
  };

  const handleSaveVehicle = async () => {
    if (!selectedFactory || !currentVehicle) return;
  
    try {
      if (currentVehicle.id) {
        const response = await axios.put(`${API_URL}/${selectedFactory.id}/vehicles/${currentVehicle.id}`, currentVehicle);
        setVehicles(prevVehicles =>
          prevVehicles.map(v => (v.id === currentVehicle.id ? response.data : v))
        );
      } else {
        const response = await axios.post<Vehicle>(`${API_URL}/${selectedFactory.id}/vehicles`, currentVehicle);
        const newVehicle = response.data;
        setVehicles(prevVehicles => [...prevVehicles, newVehicle]);
      }
      setShowVehicleModal(false);
    } catch (err) {
      setError('Failed to save vehicle.');
      console.error('Error saving vehicle:', err);
    }
  };

  const handleAddMileageClick = (vehicle: Vehicle) => {
    setCurrentVehicle(vehicle);
    setShowMileageModal(true);
  };

  const handleSaveMileage = async () => {
    if (!selectedFactory || !currentVehicle || !currentVehicle.id || !newMileageRecord.distance || !newMileageRecord.operator) {
      setError('Please fill in all mileage fields and ensure a valid vehicle is selected.');
      return;
    }

    try {
      await axios.post(`${API_URL}/${selectedFactory.id}/vehicles/${currentVehicle.id}/mileage`, {
        ...newMileageRecord,
        date: new Date().toISOString(),
      });
      fetchVehicles(selectedFactory.id);
      setShowMileageModal(false);
      setNewMileageRecord({ operator: 'Dhia' });
    } catch (err) {
      setError('Failed to add mileage.');
      console.error('Error adding mileage:', err);
    }
  };

  const MapClickEvents = () => {
    const map = useMapEvents({
      click(e) {
        if (isEditingLocation) {
          setMarkerPosition(e.latlng);
          map.setView(e.latlng, map.getZoom());
        }
      },
    });
    return null;
  };

  // Helper function to handle multiline descriptions
  const renderDescription = (description?: string | null) => {
    if (!description) {
      return 'No description provided.';
    }
    const html = description.replace(/\n/g, '<br />');
    return <span dangerouslySetInnerHTML={{ __html: html }} />;
  };

  if (loading) return <div className="flex justify-center items-center h-screen text-xl text-gray-400 bg-gray-900">Loading factories...</div>;
  if (error) return <div className="flex justify-center items-center h-screen text-xl text-red-500 bg-gray-900">Error: {error}</div>;

  return (
    <div className="p-8 bg-gray-900 text-gray-100 min-h-screen font-sans">
      <div className="container mx-auto">
        <h2 className="text-4xl font-extrabold mb-8 text-cyan-400 border-b border-gray-700 pb-4">Factories Dashboard</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-12">
          {factories.map((factory) => (
            <motion.div
              key={factory.id}
              onClick={() => handleSelectFactory(factory)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className={`bg-gray-800 rounded-xl p-6 shadow-xl cursor-pointer transition-all duration-300
                ${selectedFactory?.id === factory.id ? 'ring-2 ring-blue-500 transform scale-105' : 'hover:ring-2 hover:ring-blue-500'}
                hover:shadow-2xl hover:bg-gray-700`}
            >
              <h3 className="text-2xl font-semibold text-white truncate">{factory.name}</h3>
              
              <div className="mt-4 flex justify-end">
                <Link to={`/machines`} state={{ factoryId: factory.id }} className="text-blue-400 hover:text-blue-300 font-medium transition-colors duration-200">
                  <span>View Details</span> →
                </Link>
              </div>
            </motion.div>
          ))}
        </div>

        {selectedFactory && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-8 flex flex-col space-y-8"
          >
            {/* Factory Info Card */}
            <div
              className="relative p-8 rounded-2xl shadow-xl border border-gray-700 overflow-hidden text-white"
              style={{
                backgroundImage: selectedFactory?.imageUrl ? `url(${selectedFactory.imageUrl})` : 'none',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div className="absolute inset-0 bg-gray-900 opacity-70"></div>
              <div className="relative z-10">
                <h3 className="text-4xl font-extrabold mb-2 text-cyan-400">{selectedFactory.name}</h3>
                <p className="text-lg text-gray-300">{renderDescription(selectedFactory.description)}</p>
              </div>
            </div>

            {/* Map Card */}
            <div className="p-8 bg-gray-800 rounded-2xl shadow-xl border border-gray-700">
              <h3 className="text-2xl font-bold mb-4 text-white">{selectedFactory.name} Location</h3>
              
              <div className="w-full h-96 rounded-lg overflow-hidden border border-gray-700 shadow-inner">
                <MapContainer
                  key={selectedFactory.id}
                  center={markerPosition || [36.8189, 10.1657]}
                  zoom={markerPosition ? 13 : 8}
                  scrollWheelZoom={true}
                  style={{ height: '100%', width: '100%' }}
                >
                  <MapClickEvents />
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors'
                  />
                  {markerPosition && (
                    <Marker position={markerPosition} icon={markerIcon} />
                  )}
                </MapContainer>
              </div>
              <div className="flex flex-col sm:flex-row justify-between items-center mt-4 space-y-2 sm:space-y-0 sm:space-x-4">
                <p className="text-sm text-gray-400">
                  
                </p>
                <div className="flex space-x-2">
                  {isEditingLocation ? (
                    <>
                      <button
                        onClick={() => {
                          setIsEditingLocation(false);
                          if (selectedFactory.latitude && selectedFactory.longitude) {
                            setMarkerPosition({ lat: selectedFactory.latitude, lng: selectedFactory.longitude });
                          }
                        }}
                        className="px-4 py-2 rounded-lg border border-gray-600 bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors duration-200"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveCoordinates}
                        disabled={loading || !markerPosition || (markerPosition.lat === selectedFactory.latitude && markerPosition.lng === selectedFactory.longitude)}
                        className="bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white font-bold py-2 px-6 rounded-lg transition duration-300 disabled:bg-gray-700 disabled:border-gray-700 disabled:cursor-not-allowed"
                      >
                        {loading ? 'Saving...' : 'Save New Location'}
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setIsEditingLocation(true)}
                      className="bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white font-bold py-2 px-6 rounded-lg transition duration-300"
                    >
                      Change Location
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Vehicles Card */}
            <div className="p-8 bg-gray-800 rounded-2xl shadow-xl border border-gray-700">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-white">Vehicles</h3>
                <button
                  onClick={handleCreateVehicleClick}
                  className="bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white font-bold py-2 px-6 rounded-lg transition-colors duration-200"
                >
                  <span>Create Vehicle</span>
                </button>
              </div>
              <div className="flex overflow-x-auto space-x-6 pb-4 -mx-4 px-4 custom-scrollbar">
                {vehicles.length > 0 ? (
                  vehicles.map((vehicle) => (
                    <motion.div
                      key={vehicle.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex-shrink-0 w-80 bg-gray-700 rounded-xl p-6 shadow-md border border-gray-600 hover:bg-gray-600 transition-colors duration-200"
                    >
                      <h4 className="text-2xl font-semibold text-white truncate">{vehicle.name}</h4>
                      <p className="text-sm text-gray-400 mt-2">Number: <span className="text-gray-200 font-mono">{vehicle.number}</span></p>
                      <p className="text-sm text-gray-400">Gas Consumption: <span className="text-gray-200">{vehicle.gasConsumptionPerKm} km/L</span></p>
                      <div className="mt-6 flex space-x-2">
                        <button
                          onClick={() => handleAddMileageClick(vehicle)}
                          className="flex-grow flex items-center justify-center space-x-1 bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white text-sm py-2 px-4 rounded-lg transition-colors duration-200"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2.586L7.707 9.293a1 1 0 00-1.414 1.414L9.586 13a1 1 0 001.414 0l3.293-3.293a1 1 0 00-1.414-1.414L11 9.586V7z" clipRule="evenodd" />
                          </svg>
                          <span>Add Mileage</span>
                        </button>
                        <button
                          onClick={() => handleEditVehicleClick(vehicle)}
                          className="bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white text-sm py-2 px-4 rounded-lg transition-colors duration-200"
                        >
                          Edit
                        </button>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <p className="text-gray-400 text-center py-8">No vehicles found for this factory.</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <AnimatePresence>
        {showVehicleModal && (
          <Modal onClose={() => setShowVehicleModal(false)} title={currentVehicle?.id ? 'Edit Vehicle' : 'Create New Vehicle'}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveVehicle();
              }}
              className="space-y-6"
            >
              <div>
                <label className="block text-sm font-medium text-gray-300">Name</label>
                <input
                  type="text"
                  value={currentVehicle?.name || ''}
                  onChange={(e) => setCurrentVehicle({ ...currentVehicle, name: e.target.value })}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300">Number</label>
                <input
                  type="text"
                  value={currentVehicle?.number || ''}
                  onChange={(e) => setCurrentVehicle({ ...currentVehicle, number: e.target.value })}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300">Gas Consumption (L/km)</label>
                <input
                  type="number"
                  step="0.01"
                  value={currentVehicle?.gasConsumptionPerKm || ''}
                  onChange={(e) => setCurrentVehicle({ ...currentVehicle, gasConsumptionPerKm: parseFloat(e.target.value) })}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => setShowVehicleModal(false)}
                  className="px-6 py-2 rounded-lg text-gray-300 border border-gray-600 hover:bg-gray-700 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-lg bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white transition-colors duration-200"
                >
                  Save
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMileageModal && currentVehicle && (
          <Modal onClose={() => setShowMileageModal(false)} title={`Add Mileage for ${currentVehicle.name}`}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveMileage();
              }}
              className="space-y-6"
            >
              <div>
                <label className="block text-sm font-medium text-gray-300">Distance Traveled (km)</label>
                <input
                  type="number"
                  step="0.1"
                  value={newMileageRecord?.distance || ''}
                  onChange={(e) => setNewMileageRecord({ ...newMileageRecord, distance: parseFloat(e.target.value) })}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300">Operator</label>
                <input
                  type="text"
                  value={newMileageRecord?.operator || ''}
                  onChange={(e) => setNewMileageRecord({ ...newMileageRecord, operator: e.target.value })}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => setShowMileageModal(false)}
                  className="px-6 py-2 rounded-lg text-gray-300 border border-gray-600 hover:bg-gray-700 transition-colors duration-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-lg bg-gray-800 border border-cyan-400 hover:bg-gray-700 hover:border-white text-white transition-colors duration-200"
                >
                  Save Mileage
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FactoriesPage;
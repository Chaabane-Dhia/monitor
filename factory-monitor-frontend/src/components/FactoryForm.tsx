import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Factory } from '../types';

const API_URL = 'http://localhost:5000/api/factories';

const FactoryForm = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [formData, setFormData] = useState<Partial<Factory>>({
    name: '',
    latitude: null,
    longitude: null,
    description: null,
    imageUrl: null,
    vehicleIds: [],
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      const fetchFactory = async () => {
        try {
          setLoading(true);
          const response = await axios.get<Factory>(`${API_URL}/${id}`);
          setFormData(response.data);
        } catch (err) {
          setError('Failed to fetch factory data for editing.');
        } finally {
          setLoading(false);
        }
      };
      fetchFactory();
    }
  }, [id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleVehicleIdsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const idsArray = value.split(',').map((item) => item.trim());
    setFormData((prevData) => ({
      ...prevData,
      vehicleIds: idsArray,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (id) {
        // Update an existing factory
        await axios.put(`${API_URL}/${id}`, formData);
      } else {
        // Create a new factory
        await axios.post(API_URL, formData);
      }
      navigate('/factories'); // Redirect to the factories list after success
    } catch (err) {
      setError('Failed to save factory. Please check the data.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>{id ? 'Edit Factory' : 'Create New Factory'}</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Name:
          <input type="text" name="name" value={formData.name || ''} onChange={handleChange} required />
        </label>
        <label>
          Latitude:
          <input type="number" name="latitude" value={formData.latitude || ''} onChange={handleChange} />
        </label>
        <label>
          Longitude:
          <input type="number" name="longitude" value={formData.longitude || ''} onChange={handleChange} />
        </label>
        <label>
          Description:
          <textarea name="description" value={formData.description || ''} onChange={handleChange} />
        </label>
        <label>
          Image URL:
          <input type="text" name="imageUrl" value={formData.imageUrl || ''} onChange={handleChange} />
        </label>
        <label>
          Vehicle IDs (comma-separated):
          <input type="text" name="vehicleIds" value={formData.vehicleIds?.join(', ') || ''} onChange={handleVehicleIdsChange} />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Saving...' : 'Save Factory'}
        </button>
      </form>
      {error && <p style={{ color: 'red' }}>{error}</p>}
    </div>
  );
};

export default FactoryForm;
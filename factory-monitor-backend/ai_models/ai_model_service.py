import warnings
warnings.filterwarnings("ignore", category=UserWarning, message=".*protobuf gencode version.*")

import sys
import os
import json
import logging
import numpy as np
from tensorflow.keras.models import load_model, Sequential
from tensorflow.keras.layers import LSTM, Dense
from sklearn.preprocessing import StandardScaler, LabelEncoder
from joblib import dump, load
import time

# Setup logging to write to stderr
logging.basicConfig(stream=sys.stderr, level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

MODEL_DIR = 'ai_models'

def create_and_train_model(X_train, y_train):
    """
    Creates and trains an LSTM model.
    """
    
    model = Sequential([
        LSTM(64, input_shape=(X_train.shape[1], X_train.shape[2])),
        Dense(len(np.unique(y_train)), activation='softmax')
    ])
    model.compile(optimizer='adam', loss='sparse_categorical_crossentropy', metrics=['accuracy'])
    logging.info("Starting model training...")
    # Suppress training progress bar by setting verbose=0
    history = model.fit(X_train, y_train, epochs=10, batch_size=32, verbose=0)
    logging.info(f"Model training finished. Final accuracy: {history.history['accuracy'][-1]:.4f}")
    return model

def train_machine_model(machine_id, training_data_path, labels_path):
    """
    Loads data from file paths, trains a new LSTM model, and saves it.
    Includes a retry mechanism for file saving.
    """
    logging.info(f"Starting training for machine {machine_id}")

    try:
        # Load training data and labels from the provided file paths
        
        with open(training_data_path, 'r') as f:
            training_matrices = json.load(f)
        with open(labels_path, 'r') as f:
            labels = json.load(f)
        
    except Exception as e:
        logging.error(f"Failed to load data from temporary files: {e}")
        sys.exit(1)

    # Convert to numpy arrays
    training_matrices = np.array(training_matrices)
    labels = np.array(labels)
    logging.info(f"Loaded {training_matrices.shape[0]} training samples.")

    # Preprocessing
   
    # Reshape data for StandardScaler (2D)
    n_samples, n_timesteps, n_features = training_matrices.shape
    reshaped_data = training_matrices.reshape(-1, n_features)

    scaler = StandardScaler()
    scaled_data = scaler.fit_transform(reshaped_data)

    # Reshape back to 3D for LSTM
    X_train = scaled_data.reshape(n_samples, n_timesteps, n_features)

    # Encode labels
    label_encoder = LabelEncoder()
    y_train = label_encoder.fit_transform(labels)
    logging.info("Data preprocessing finished. Data is ready for training.")
    logging.info(f"Training data shape: {X_train.shape}, Labels shape: {y_train.shape}")

    # Create and train the model
    model = create_and_train_model(X_train, y_train)

    # Save the trained model and preprocessors
    logging.info("Saving trained model and preprocessors...")
    if not os.path.exists(MODEL_DIR):
        os.makedirs(MODEL_DIR)

    # Retry saving the model in case of file lock issues
    retries = 5
    for i in range(retries):
        try:
            model.save(os.path.join(MODEL_DIR, f'model_{machine_id}.h5'))
            dump(scaler, os.path.join(MODEL_DIR, f'scaler_{machine_id}.joblib'))
            dump(label_encoder, os.path.join(MODEL_DIR, f'encoder_{machine_id}.joblib'))
            logging.info(f"Training for machine {machine_id} completed and model saved successfully.")
            return # Exit successfully
        except OSError as e:
            logging.warning(f"Attempt {i+1}/{retries} to save model failed: {e}")
            if i < retries - 1:
                time.sleep(2) # Wait 2 seconds before retrying
            else:
                logging.error(f"Failed to save model for machine {machine_id} after {retries} attempts.")
                sys.exit(1) # Exit with error code

def predict_machine_status_from_file(machine_id, data_path):
    """
    Loads data from a file, uses a trained model to make a prediction, and returns the result as JSON.
    """
    try:
        with open(data_path, 'r') as f:
            live_sensor_data = json.load(f)
    except Exception as e:
        logging.error(f"Failed to load data for prediction: {e}")
        return {'status': 'error', 'message': 'Failed to load live sensor data.'}

    try:
        model = load_model(os.path.join(MODEL_DIR, f'model_{machine_id}.h5'))
        scaler = load(os.path.join(MODEL_DIR, f'scaler_{machine_id}.joblib'))
        label_encoder = load(os.path.join(MODEL_DIR, f'encoder_{machine_id}.joblib'))
    except FileNotFoundError:
        logging.error(f"Model files for machine {machine_id} not found.")
        return {'status': 'error', 'message': f"Model files for machine {machine_id} not found."}

    # The incoming data is a dictionary of lists; we need to convert it to a 3D numpy array.
    # The shape should be (1, 60, num_sensors)
    try:
        # Get sensor names to maintain order
        sensor_names = sorted(live_sensor_data.keys())
        data_matrix = [live_sensor_data[name] for name in sensor_names]
        # Transpose the matrix to get a list of readings per timestamp
        data_matrix_transposed = np.array(data_matrix).T
        # Reshape for the model: (1, timesteps, features)
        processed_data = data_matrix_transposed.reshape(1, data_matrix_transposed.shape[0], data_matrix_transposed.shape[1])

        # Preprocess the data using the loaded scaler
        scaled_data = scaler.transform(processed_data.reshape(-1, processed_data.shape[-1]))
        processed_data = scaled_data.reshape(processed_data.shape)

    except Exception as e:
        logging.error(f"Failed to preprocess live data: {e}")
        return {'status': 'error', 'message': 'Failed to preprocess live sensor data.'}

    # Make a prediction and suppress the progress bar by setting verbose=0
    prediction = model.predict(processed_data, verbose=0)
    predicted_class_index = np.argmax(prediction)
    confidence = float(np.max(prediction))

    # Decode the prediction
    predicted_label = label_encoder.inverse_transform([predicted_class_index])[0]

    # The final JSON object is the only thing printed to stdout
    result = {'status': 'success', 'prediction': predicted_label, 'confidence': confidence}
    
    return result

if __name__ == "__main__":
    if len(sys.argv) < 3:
        logging.error("Usage: python ai_model_service.py <command> <machine_id> [args...]")
        sys.exit(1)

    command = sys.argv[1]
    machine_id = sys.argv[2]

    if command == 'train':
        if len(sys.argv) != 5:
            logging.error("Usage: python ai_model_service.py train <machine_id> <training_data_path> <labels_path>")
            sys.exit(1)
        training_data_path = sys.argv[3]
        labels_path = sys.argv[4]
        train_machine_model(machine_id, training_data_path, labels_path)
    elif command == 'predict':
        if len(sys.argv) != 4:
            logging.error("Usage: python ai_model_service.py predict <machine_id> <data_path>")
            sys.exit(1)
        data_path = sys.argv[3]
        result = predict_machine_status_from_file(machine_id, data_path)
        print(json.dumps(result))
    else:
        logging.error(f"Unknown command: {command}")
        sys.exit(1)
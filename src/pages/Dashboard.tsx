import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Smartphone, Battery, LogOut, Activity, Camera, Trash2, HardDrive, Folder, File as FileIcon, Bell, List } from 'lucide-react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { io } from 'socket.io-client';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface Device {
  id: string;
  deviceName: string;
  androidVersion: string;
  battery: string;
  latitude: number | null;
  longitude: number | null;
  status: string | null;
}

interface FileData {
  name: string;
  size: string;
  isDirectory: boolean;
}

interface NotificationData {
  packageName: string;
  title: string;
  text: string;
}

interface ActivityLogData {
  action: string;
  details: string;
  timestamp: string;
}

export default function Dashboard() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');
  
  const [photos, setPhotos] = useState<string[]>([]);
  const [syncedFiles, setSyncedFiles] = useState<FileData[]>([]);
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  
  const [activityLogs, setActivityLogs] = useState<ActivityLogData[]>([]);
  
  const navigate = useNavigate();

  useEffect(() => {
    const userStr = localStorage.getItem('jam_user');
    if (!userStr) {
      navigate('/login');
      return;
    }

    const user = JSON.parse(userStr);
    setUserName(user.name);

    const fetchDevices = async () => {
      try {
        const response = await axios.get(`https://jam-shield-backend.onrender.com/devices/${user.id}`);
        if (response.data.success) {
          setDevices(response.data.devices);
        }
      } catch (error) {
        console.error("Error fetching devices:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDevices();

    // 🚀 FIXED: Updated Localhost to Live Render URL for Socket.io
    const socket = io('https://jam-shield-backend.onrender.com');
    
    socket.on('device_updated', (data) => {
      if (data.userId === user.id) {
        fetchDevices();
      }
    });

    socket.on('new_photo_received', (data) => {
      if (data.userId === user.id) {
        setPhotos((prevPhotos) => [data.photoUrl, ...prevPhotos]);
      }
    });

    socket.on('photo_deleted', (data) => {
      if (data.userId === user.id) {
        setPhotos((prevPhotos) => prevPhotos.filter((photo) => photo !== data.photoUrl));
      }
    });

    socket.on('files_updated', (data) => {
      if (data.userId === user.id) {
        setSyncedFiles(data.files);
      }
    });

    socket.on('notification_received', (data) => {
      if (data.userId === user.id) {
        setNotifications((prev) => [
          { packageName: data.packageName, title: data.title, text: data.text },
          ...prev
        ]);
      }
    });

    socket.on('activity_log_received', (data) => {
      if (data.userId === user.id) {
        setActivityLogs((prev) => [
          { action: data.action, details: data.details, timestamp: data.timestamp },
          ...prev
        ]);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('jam_token');
    localStorage.removeItem('jam_user');
    navigate('/login');
  };

  const handleDeletePhoto = async (photoUrl: string) => {
    const confirmDelete = window.confirm("Are you sure you want to permanently delete this photo?");
    if (!confirmDelete) return;

    const userStr = localStorage.getItem('jam_user');
    if (!userStr) return;
    const user = JSON.parse(userStr);

    try {
      // 🚀 FIXED: Updated Localhost to Live Render URL for delete-photo API
      const response = await axios.post('https://jam-shield-backend.onrender.com/delete-photo', {
        userId: user.id,
        photoUrl: photoUrl
      });
      
      if (response.data.success) {
        setPhotos((prev) => prev.filter((photo) => photo !== photoUrl));
      }
    } catch (error) {
      console.error("Error deleting photo:", error);
      alert("Failed to delete photo from server.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
  <Activity className="text-blue-600" size={28} />
  <div className="flex flex-col">
    <h1 className="text-2xl font-bold text-gray-800 leading-none mt-1">JAM Shield Dashboard</h1>
    <span className="text-xs text-gray-500 font-medium tracking-wide">Journey & Activity Monitor</span>
  </div>
</div>
        <div className="flex items-center space-x-6">
          <span className="text-gray-600 font-medium">Welcome, {userName}</span>
          <button 
            onClick={handleLogout}
            className="flex items-center space-x-2 bg-red-50 text-red-600 px-4 py-2 rounded-lg hover:bg-red-100 transition"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto p-6 mt-8">
        <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-800">Connected Devices & Live Tracking</h2>
            <div className="flex items-center space-x-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
                <span className="text-sm font-semibold text-green-600">Live Sync Active</span>
            </div>
        </div>

        {/* 📊 NEW Section: Live Activity Logs Viewer */}
        {activityLogs.length > 0 && (
          <div className="mb-8 bg-white p-4 rounded-xl shadow-md border border-purple-100">
            <div className="flex items-center space-x-2 mb-4 text-purple-600 font-bold">
              <List size={22} />
              <h3 className="text-lg">Live Activity Logs ({activityLogs.length})</h3>
              <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse ml-2">LIVE</span>
            </div>
            
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="min-w-full text-left text-sm whitespace-nowrap">
                <thead className="uppercase tracking-wider border-b-2 border-gray-200 bg-gray-50 sticky top-0">
                  <tr>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Time</th>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Action Type</th>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {activityLogs.map((log, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="px-6 py-4 font-bold text-gray-900">
                        <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded-md text-xs">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-700">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Live Notifications Viewer */}
        {notifications.length > 0 && (
          <div className="mb-8 bg-white p-4 rounded-xl shadow-md border border-red-100">
            <div className="flex items-center space-x-2 mb-4 text-red-600 font-bold">
              <Bell size={22} />
              <h3 className="text-lg">Live App Notifications ({notifications.length})</h3>
              <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse ml-2">LIVE</span>
            </div>
            
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="min-w-full text-left text-sm whitespace-nowrap">
                <thead className="uppercase tracking-wider border-b-2 border-gray-200 bg-gray-50 sticky top-0">
                  <tr>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">App Package</th>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Title</th>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {notifications.map((notif, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">{notif.packageName}</td>
                      <td className="px-6 py-4 font-bold text-gray-900">{notif.title}</td>
                      <td className="px-6 py-4 text-gray-700">{notif.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* File Browser Viewer */}
        {syncedFiles.length > 0 && (
          <div className="mb-8 bg-white p-4 rounded-xl shadow-md border border-blue-100">
            <div className="flex items-center space-x-2 mb-4 text-blue-600 font-bold">
              <HardDrive size={22} />
              <h3 className="text-lg">Remote File Browser (Downloads)</h3>
              <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse ml-2">LIVE</span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm whitespace-nowrap">
                <thead className="uppercase tracking-wider border-b-2 border-gray-200 bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Type</th>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">File Name</th>
                    <th scope="col" className="px-6 py-3 font-medium text-gray-700">Size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {syncedFiles.map((file, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        {file.isDirectory ? <Folder className="text-yellow-500" size={20} /> : <FileIcon className="text-blue-500" size={20} />}
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-900">{file.name}</td>
                      <td className="px-6 py-4 text-gray-500">{file.size}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Photo Gallery Viewer */}
        {photos.length > 0 && (
          <div className="mb-8 bg-white p-4 rounded-xl shadow-md border border-blue-100">
            <div className="flex items-center space-x-2 mb-4 text-blue-600 font-bold">
              <Camera size={22} />
              <h3 className="text-lg">Captured Photos ({photos.length})</h3>
              <span className="bg-red-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse ml-2">LIVE</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {photos.map((photo, index) => (
                <div key={index} className="relative bg-gray-900 rounded-lg overflow-hidden flex flex-col shadow-inner group">
                  <div className="h-56 flex items-center justify-center p-2">
                     <img src={photo} alt={`Captured ${index + 1}`} className="object-contain h-full w-full" />
                  </div>
                  <div className="bg-gray-800 p-2 flex justify-end">
                    <button 
                      onClick={() => handleDeletePhoto(photo)}
                      className="flex items-center space-x-1 bg-red-600/90 hover:bg-red-700 text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors"
                    >
                      <Trash2 size={16} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Device Information & Live Location */}
        {loading ? (
          <div className="text-center text-gray-500 mt-10">Loading device data...</div>
        ) : devices.length === 0 ? (
          <div className="bg-white p-10 rounded-xl shadow-sm text-center border border-gray-100">
            <Smartphone className="mx-auto text-gray-300 mb-4" size={48} />
            <h3 className="text-lg font-medium text-gray-900">No devices connected</h3>
            <p className="text-gray-500 mt-2">Log in from the JAM Android app to register your device.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {devices.map((device) => (
              <div key={device.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="bg-blue-600 p-4 flex justify-between items-center">
                  <div className="flex items-center space-x-2 text-white">
                    <Smartphone size={20} />
                    <h3 className="font-semibold">{device.deviceName}</h3>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className="flex items-center text-xs bg-green-500 text-white px-3 py-1 rounded-full shadow-sm">
                      <span className="w-2 h-2 bg-white rounded-full mr-2 animate-pulse"></span>
                      {device.status?.toUpperCase() || 'ONLINE'}
                    </span>
                    
                    <span className="bg-blue-500 text-white text-xs px-3 py-1 rounded-full border border-blue-400 flex items-center">
                      <Battery size={14} className="mr-1"/> {device.battery} 
                    </span>
                    
                    <span className="bg-blue-500 text-white text-xs px-3 py-1 rounded-full border border-blue-400">
                      Android {device.androidVersion}
                    </span>
                  </div>
                </div>
                
                <div className="h-[400px] w-full bg-gray-100">
                  {device.latitude && device.longitude ? (
                    <MapContainer 
                      center={[device.latitude, device.longitude]} 
                      zoom={15} 
                      style={{ height: '100%', width: '100%' }}
                    >
                      <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      />
                      <Marker position={[device.latitude, device.longitude]}>
                        <Popup>
                          <b>{device.deviceName}</b> <br /> Live tracking active.
                        </Popup>
                      </Marker>
                    </MapContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      Location not synced yet. Fetch from Android App.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
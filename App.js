import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StyleSheet, Text, View, TouchableOpacity, FlatList, Modal, TextInput, Platform, useWindowDimensions } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, createContext, useContext } from 'react';
import { useSafeAreaInsets, SafeAreaProvider } from 'react-native-safe-area-context';

const PlacesContext = createContext(null);

function PlacesProvider({ children }) {
  const [places, setPlaces] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem('@places');
      if (saved) setPlaces(JSON.parse(saved));
    })();
  }, []);
  useEffect(() => {
    AsyncStorage.setItem('@places', JSON.stringify(places)).catch(() => {});
  }, [places]);
  return (
    <PlacesContext.Provider value={{ places, setPlaces, currentLocation, setCurrentLocation }}>
      {children}
    </PlacesContext.Provider>
  );
}

function MapScreen({ route }) {
  const { places, setPlaces, currentLocation, setCurrentLocation } = useContext(PlacesContext);
  const [region, setRegion] = useState({
    latitude: 13.736717,
    longitude: 100.523186,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });
  const [savingModal, setSavingModal] = useState(false);
  const [placeName, setPlaceName] = useState('');
  const [placeDesc, setPlaceDesc] = useState('');
  const mapRef = useRef(null);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  // No web Google Maps script — native-only maps

  useEffect(() => {
    const target = route?.params?.target;
    if (target) {
      const next = { latitude: target.latitude, longitude: target.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 };
      setRegion(next);
      mapRef.current?.animateToRegion(next, 600);
    }
  }, [route?.params?.target]);

  const requestAndLocate = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude, longitude } = loc.coords;
    const next = { latitude, longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 };
    setRegion(next);
    setCurrentLocation({ latitude, longitude });
    mapRef.current?.animateToRegion(next, 600);
  };

  const savePlace = () => {
    if (!currentLocation) return;
    const newPlace = {
      id: Date.now().toString(),
      name: placeName || 'สถานที่ของฉัน',
      description: placeDesc || '',
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      createdAt: new Date().toISOString(),
    };
    setPlaces([newPlace, ...places]);
    setSavingModal(false);
    setPlaceName('');
    setPlaceDesc('');
  };

  return (
    <View style={{ flex: 1 }}>
      {Platform.OS === 'web' ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 16 }]}>
          <Text style={{ textAlign: 'center' }}>
            แผนที่บนเว็บถูกปิดการใช้งาน (ไม่ใช้ Google Maps). โปรดใช้งานบน Android/iOS
          </Text>
        </View>
      ) : (
        <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        onRegionChangeComplete={setRegion}
      >
        {currentLocation && (
          <Marker coordinate={currentLocation} title="ตำแหน่งปัจจุบัน" pinColor="#0066ff" />
        )}
        </MapView>
      )}
      <View
        style={[
          styles.fabRow,
          {
            bottom: insets.bottom + 12,
            right: 12,
            flexDirection: isLandscape || width >= 600 ? 'row' : 'column',
          },
        ]}
      >
        <TouchableOpacity style={[styles.fab, { backgroundColor: '#2563eb' }]} onPress={requestAndLocate}>
          <Text style={styles.fabText}>หาตำแหน่ง</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: currentLocation ? '#22c55e' : '#9ca3af' }]}
          onPress={() => setSavingModal(true)}
          disabled={!currentLocation}
        >
          <Text style={styles.fabText}>บันทึกสถานที่</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={savingModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>บันทึกสถานที่</Text>
            <TextInput placeholder="ชื่อสถานที่" value={placeName} onChangeText={setPlaceName} style={styles.input} />
            <TextInput
              placeholder="คำอธิบาย"
              value={placeDesc}
              onChangeText={setPlaceDesc}
              style={[styles.input, { height: 80 }]}
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#e5e7eb' }]} onPress={() => setSavingModal(false)}>
                <Text>ยกเลิก</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#22c55e' }]} onPress={savePlace}>
                <Text style={{ color: '#fff' }}>บันทึก</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SavedScreen({ navigation }) {
  const { places } = useContext(PlacesContext);
  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.item} onPress={() => navigation.navigate('แผนที่', { target: { latitude: item.latitude, longitude: item.longitude } })}>
      <Text style={styles.placeName}>{item.name}</Text>
      {!!item.description && <Text style={styles.placeDesc}>{item.description}</Text>}
      <Text style={styles.coords}>{item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={{ flex: 1, padding: 12 }}>
      <FlatList
        data={places}
        keyExtractor={(it) => it.id}
        ListEmptyComponent={<Text style={{ color: '#6b7280' }}>ยังไม่มีสถานที่ที่บันทึก</Text>}
        renderItem={renderItem}
      />
    </View>
  );
}

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <PlacesProvider>
        <NavigationContainer>
          <Tab.Navigator screenOptions={{ headerTitle: 'Metagorn Location' }}>
            <Tab.Screen name="แผนที่" component={MapScreen} />
            <Tab.Screen name="บันทึก" component={SavedScreen} />
          </Tab.Navigator>
        </NavigationContainer>
        <StatusBar style="auto" />
      </PlacesProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fabRow: { position: 'absolute', right: 16, top: 16, gap: 12 },
  fab: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  fabText: { color: '#fff', fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: '#0006', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { width: '100%', backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, padding: 10, marginBottom: 10 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 6 },
  actionBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  item: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#e5e7eb' },
  placeName: { fontWeight: '600' },
  placeDesc: { color: '#374151', marginTop: 2 },
  coords: { color: '#6b7280', marginTop: 2, fontSize: 12 },
});

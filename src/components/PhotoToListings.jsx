import React, { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Alert, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { AntDesign } from '@expo/vector-icons';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

import Button from './Button';
import { store } from '../../firebase.js';
import { detectDonationItems } from '../utils/detectDonationItems';

async function uploadPhoto(uri, mimeType) {
  const blob = await (await fetch(uri)).blob();
  const storageRef = ref(store, `images/IMG${Date.now()}-${Math.round(Math.random() * 100000)}`);
  await uploadBytes(storageRef, blob, { contentType: mimeType || blob.type || 'image/jpeg' });
  return getDownloadURL(storageRef);
}

// "Take one photo, get several listings." The photo goes to Gemini, which
// returns the items it sees; the donor reviews/edits them here, then
// onAddItems(items, pictureURL) hands them to the screen, which fills in the
// shared fields (address, phone, dates, deliverable) from its own form.
export default function PhotoToListings({ kind, types, conditions, onAddItems }) {
  const [photo, setPhoto] = useState(null);
  const [pictureURL, setPictureURL] = useState('');
  const [busy, setBusy] = useState(false);
  const [detected, setDetected] = useState([]);

  const typeValues = types.map((t) => t.value);
  const conditionValues = conditions.map((c) => c.value);

  async function pick(fromCamera) {
    if (fromCamera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera access needed', 'Please allow camera access in your device settings to take a photo.');
        return;
      }
    }
    const options = { mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.6, base64: true };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    setPhoto(asset.uri);
    setDetected([]);
    setPictureURL('');
    setBusy(true);
    try {
      // Upload is best-effort: listings are still useful without a picture.
      const [items, url] = await Promise.all([
        detectDonationItems(kind, asset.base64, asset.mimeType, typeValues, conditionValues),
        uploadPhoto(asset.uri, asset.mimeType).catch((e) => {
          console.error('Photo upload failed:', e);
          return '';
        }),
      ]);
      setPictureURL(url);
      setDetected(items);
      if (items.length === 0) {
        Alert.alert('No items found', "We couldn't spot any items in that photo. Try a clearer photo or add items manually below.");
      }
    } catch (e) {
      console.error('Gemini item detection failed:', e);
      Alert.alert('Scan failed', "Couldn't analyze the photo right now. Please try again or add items manually below.");
    } finally {
      setBusy(false);
    }
  }

  function updateItem(index, field, value) {
    setDetected((list) => list.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  function removeItem(index) {
    setDetected((list) => list.filter((_, i) => i !== index));
  }

  function addAll() {
    const missing = detected.find((item) => !item.title.trim() || !String(item.quantity).trim());
    if (missing) {
      Alert.alert('Incomplete item', 'Every item needs a title and a quantity.');
      return;
    }
    if (onAddItems(detected, pictureURL)) {
      setDetected([]);
      setPhoto(null);
      setPictureURL('');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Quick add from a photo</Text>
      <Text style={styles.helper}>
        Snap one photo of everything you're donating and we'll create a listing for each item. The location,
        phone number, dates and comments you entered above are applied to every item.
      </Text>
      <View style={styles.buttonRow}>
        <Button mode="outlined" color="black" onPress={() => pick(true)} disabled={busy}>Take Photo</Button>
        <Button mode="outlined" color="black" onPress={() => pick(false)} disabled={busy}>Choose from Library</Button>
      </View>

      {photo ? <Image source={{ uri: photo }} style={styles.preview} /> : null}
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator />
          <Text>Finding items in your photo...</Text>
        </View>
      ) : null}

      {detected.map((item, index) => (
        <View key={index} style={styles.item}>
          <View style={styles.itemRow}>
            <TextInput
              label="Title"
              dense
              style={styles.titleInput}
              value={item.title}
              onChangeText={(text) => updateItem(index, 'title', text)}
            />
            <TextInput
              label="Qty"
              dense
              style={styles.qtyInput}
              keyboardType="numeric"
              value={item.quantity}
              onChangeText={(text) => updateItem(index, 'quantity', text.replace(/[^0-9]/g, ''))}
            />
            <TouchableOpacity onPress={() => removeItem(index)} accessibilityLabel="Remove item" style={styles.remove}>
              <AntDesign name="close" size={22} color="black" />
            </TouchableOpacity>
          </View>
          <Text style={styles.meta}>
            {[item.type, item.condition && `${item.condition} condition`].filter(Boolean).join(' · ')}
          </Text>
        </View>
      ))}

      {detected.length > 0 ? (
        <Button mode="contained" onPress={addAll} style={styles.addButton}>
          + Add {detected.length} {detected.length === 1 ? 'Item' : 'Items'}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 15,
    gap: 8,
  },
  heading: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  helper: {
    fontStyle: 'italic',
    color: '#555',
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  preview: {
    width: 200,
    height: 150,
    alignSelf: 'center',
    resizeMode: 'cover',
  },
  busy: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  item: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleInput: {
    flex: 1,
  },
  qtyInput: {
    width: 70,
  },
  remove: {
    padding: 4,
  },
  meta: {
    marginTop: 4,
    color: '#555',
  },
  addButton: {
    backgroundColor: 'green',
    alignSelf: 'center',
  },
});

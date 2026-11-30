import React, { createRef, useRef, useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, writeBatch } from "firebase/firestore";
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { Text, TextInput, RadioButton } from 'react-native-paper';
import { TouchableOpacity, StyleSheet, View, Switch, Image, Dimensions, FlatList, Alert } from 'react-native';

import CalendarPicker from 'react-native-calendar-picker';

import { firestore } from '../../firebase.js';

import Button from '../components/Button';
import ImageDropper from '../components/ImageDropper';
import SearchLocationInput from '../components/SearchLocationInput';
import Select from '../components/Select';
import PhotoToListings from '../components/PhotoToListings';

export default function ShareClothes(props) {
  const selectREF1 = useRef(null)
  const selectREF2 = useRef(null)
  const imageDropperRef = useRef(null)

  const navigation = useNavigation();

  const [LIST, setLIST] = useState([]);
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [LatLng, setLatLng] = useState({});

  const [location, setLocation] = useState('');
  const [imageURL, setImageURL] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState({ value: '', error: '' });
  const [quantity, setQuantity] = useState({ value: '', error: '' });
  const [comments, setComments] = useState({ value: '', error: '' });
  const [phoneNumber, setPhoneNumber] = useState({ value: '', error: '' });

  const [selectedtype, setSelectedType] = React.useState([]);
  const [selectedcondition, setSelectedCondition] = React.useState([]);

  const [isEnabled, setIsEnabled] = useState(false);

  const [groupID, setGroupID] = React.useState();

  useEffect(() => {
    setGroupID(Math.round(Math.random()*1000000000))
  },[])

  const toggleSwitch = () => setIsEnabled(previousState => !previousState);

   const empty = () => {
    return <View style={styles.empty}>
        <Text></Text>
      </View>
  }

  const Item = ({title, quantity, picture, index}) => <View style={styles.item} key={index}>
      <Image source={{uri: picture}}
        style={styles.icon}
      />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.quantity}>{quantity}</Text>
    </View>

  const [items, setItems] = useState([
    { label: 'Polo Shirt', value: 'Polo Shirt' },
    { label: 'Dress', value: 'Dress' },
    { label: 'Sweater', value: 'Sweater' },
    { label: 'T-Shirt', value: 'T-Shirt' },
    { label: 'Hoodie', value: 'Hoodie' },
    { label: 'Coat', value: 'Coat' },
    { label: 'Swimsuit', value: 'Swimsuit' },
    { label: 'Scarf', value: 'Scarf' },
    { label: 'Gym Clothes', value: 'Gym Clothes' },
    { label: 'Hat', value: 'Hat' },
    { label: 'Boots', value: 'Boots' },
    { label: 'Sneakers', value: 'Sneakers' },
    { label: 'Dress Shoes', value: 'Dress Shoes' },
    { label: 'Flip Flops', value: 'Flip Flops' },
  ]);

  const [condition, setCondition] = useState([
    { label: 'Good', value: 'Good' },
    { label: 'Mediocre', value: 'Mediocre' },
    { label: 'Bad', value: 'Bad' },
  ]);

  const [selected1, setSelected1] = React.useState("");
  const [selected2, setSelected2] = React.useState("");
  const [selectedStartDate, setSelectedStartDate] = React.useState(null);
  const [selectedEndDate, setSelectedEndDate] = React.useState(null);
  const minDate = new Date(); // Today
  // A year out from today, computed dynamically so the picker doesn't end up
  // with a maxDate in the past (and every day disabled) once a hardcoded
  // date rolls by.
  const maxDate = new Date(minDate.getFullYear() + 1, minDate.getMonth(), minDate.getDate());

  function onDateChange(date, type) {
    if (type === 'END_DATE') {
      setSelectedEndDate(date)
    } else {
      setSelectedStartDate(date)
      setSelectedEndDate(null)
    }
  }

  function onAddItem() {
    if (!selectedStartDate) {
      Alert.alert('Missing date', 'Please select an availability date on the calendar.');
      return;
    }
    if (!title.value.trim()) {
      setTitle(title => ({ ...title, error: 'Title is required' }));
      Alert.alert('Missing title', 'Please enter a title before adding this item.');
      return;
    }
    if (!quantity.value.trim()) {
      setQuantity(quantity => ({ ...quantity, error: 'Quantity is required' }));
      Alert.alert('Missing quantity', 'Please enter a quantity before adding this item.');
      return;
    }

    // A title can contain characters like "/" that are invalid inside a
    // Firestore document path, so derive the id from Firestore's own
    // collision-free generator instead of the user-entered title.
    const docId = doc(collection(firestore, "clothing")).id;
    const item = {
      docId,
      title: title.value,
      groupID: groupID,
      picture: imageURL,
      quantity: quantity.value,
      address: location,
      phoneNumber: phoneNumber.value,
      email: props.route.params.user.email,
      comments: comments.value,
      startDate: selectedStartDate.toDate(),
      endDate: (selectedEndDate || selectedStartDate).toDate(),
      dateCreated: new Date(),
      deliverable: isEnabled,
      type: selected1,
      condition: selected2,
    }
    setLIST(LIST => [...LIST, item])
    setTitle({ value: '', error: '' })
    setQuantity({ value: '', error: '' })
    setPhoneNumber({ value: '', error: '' })
    setComments({ value: '', error: '' })
    setImageURL('')
    imageDropperRef?.current?.reset();
  }

  // Adds every item Gemini found in a donation photo (after the donor has
  // reviewed them), sharing this form's address, phone, dates and comments.
  function onAddDetectedItems(detected, pictureURL) {
    if (!selectedStartDate) {
      Alert.alert('Missing date', 'Please select an availability date on the calendar first.');
      return false;
    }
    const newItems = detected.map((d) => ({
      docId: doc(collection(firestore, "clothing")).id,
      title: d.title.trim(),
      groupID: groupID,
      picture: pictureURL,
      quantity: d.quantity,
      address: location,
      phoneNumber: phoneNumber.value,
      email: props.route.params.user.email,
      comments: comments.value,
      startDate: selectedStartDate.toDate(),
      endDate: (selectedEndDate || selectedStartDate).toDate(),
      dateCreated: new Date(),
      deliverable: isEnabled,
      type: d.type,
      condition: d.condition,
    }));
    setLIST(LIST => [...LIST, ...newItems]);
    return true;
  }

  async function onSubmitItems() {
    if (LIST.length === 0) {
      Alert.alert('No items to submit', 'Add at least one item to your donation before submitting.');
      return;
    }
    try {
      const batch = writeBatch(firestore);
      LIST.forEach(({ docId, ...data }) => {
        batch.set(doc(firestore, "clothing", docId), data);
      });
      await batch.commit();
    } catch (e) {
      console.error('Failed to submit clothing donation:', e);
      Alert.alert("Couldn't submit", 'Something went wrong submitting your donation. Please try again.');
      return;
    }
    setLIST([]);
    setGroupID(Math.round(Math.random() * 1000000000));
    Alert.alert('Donation submitted', 'Your clothing donation was submitted successfully.');
    navigation.navigate('Accept Clothes');
  }

  const handlePhoneNumberChange = (text) => {
    const numericValue = text.replace(/[^0-9]/g, '');

    setPhoneNumber({value: numericValue})
  }

  return (
    <FlatList
      style={styles.container}
      data={LIST}
      ListEmptyComponent={empty}
      renderItem={({ item, index }) => (
        <Item title={item.title} quantity={item.quantity} picture={item.picture} index={index} />
      )}
      keyExtractor={(item, index) => index.toString()}
      ListFooterComponent={
        <View style={{ gap: 12, maxWidth: 650, width: "100%", marginHorizontal: "auto" }}>
          <View>
            <Text style={styles.formheading}>Donate Clothes</Text>
            <Text style={styles.formintro}>Happiness doesn’t result from what we get, but from what we give.</Text>
            <Text style={styles.helperText}>Donating more than one item? Use Quick add from a photo to list several items at once, or add each item individually below. Tap Submit Items once you've added everything.</Text>
          </View>
          <View style={styles.switchContainer}>
            <View style={{flexDirection: "row", gap: 5}}>
              <Text>Deliverable?</Text>
              <Text style={styles.deliverable}>{isEnabled ? "YES" : "NO"}</Text>
            </View>
              <Switch
                  trackColor={{ false: '#767577', true: 'green' }}
                  ios_backgroundColor="#3e3e3e"
                  onValueChange={toggleSwitch}
                  value={isEnabled}
                  style={styles.switch}
                />
            </View>
          <TextInput
            label="Title"
            returnKeyType="next"
            theme={{ colors: { primary: 'blue', underlineColor: 'transparent', } }}
            style={styles.forminputs}
            value={title.value}
            onChangeText={(text) => setTitle({ value: text, error: '' })}
            error={!!title.error}
            errorText={title.error}
            autoCapitalize="none"
          />

          <SearchLocationInput style={{width: "100%", height: 60}} location={location} setlatLng={(val) => {setLatLng(val)}} setLocation={setLocation} />

          <Select
            ref={selectREF1}
            setSelected={(val) => setSelected1(val)}
            data={items}
            placeholder="select type"
            boxStyles={{ width:"100%", marginBottom: 10 }}/>

          <Select
            ref={selectREF2}
            setSelected={(val) => setSelected2(val)}
            data={condition}
            placeholder="select condition"
            boxStyles={{ width:"100%", marginBottom: 10 }}/>

          <TextInput
            label="Quantity"
            returnKeyType="next"
            theme={{ colors: { primary: 'blue', underlineColor: 'transparent', } }}
            value={quantity.value}
            onChangeText={(text) => setQuantity({ value: text, error: '' })}
            error={!!quantity.error}
            errorText={quantity.error}
            autoCapitalize="none"
            style={styles.forminputs}
          />
          <TextInput
            label="Phone Number"
            returnKeyType="next"
            theme={{ colors: { primary: 'blue', underlineColor: 'transparent', } }}
            style={styles.forminputs}
            value={phoneNumber.value}
            onChangeText={handlePhoneNumberChange}
            error={!!phoneNumber.error}
            errorText={phoneNumber.error}
            autoCapitalize="none"
            keyboardType='numeric'
          />
          <CalendarPicker
            startFromMonday={true}
            allowRangeSelection={true}
            minDate={minDate}
            maxDate={maxDate}
            todayBackgroundColor="#f2e6ff"
            selectedDayColor="#7300e6"
            selectedDayTextColor="#FFFFFF"
            onDateChange={onDateChange}
          />
          <TextInput
            label="Comments"
            returnKeyType="next"
            theme={{ colors: { primary: 'blue', underlineColor: 'transparent', } }}
            style={styles.forminputs}
            value={comments.value}
            onChangeText={(text) => setComments({ value: text, error: '' })}
            error={!!comments.error}
            errorText={comments.error}
            autoCapitalize="none"
          />
          <PhotoToListings
            kind="clothing"
            types={items}
            conditions={condition}
            onAddItems={onAddDetectedItems}
          />
          <ImageDropper ref={imageDropperRef} setImageURL={setImageURL} onUploadingChange={setImageUploading} />
          <View style={styles.centered}>
            <Button mode="contained" onPress={onAddItem} style={styles.defaultsave} disabled={imageUploading}>
              + Save Item
            </Button>
            <Button mode="contained" onPress={onSubmitItems} style={styles.submitbutton} labelStyle={{ color: 'white' }} disabled={LIST.length === 0}>
              Submit Items
            </Button>
          </View>
        </View>
      }
    />
  )
}

const styles = StyleSheet.create({
  empty: {
    height: 20,
  },
  icon: {
    width: 36,
    height: 38,
  },
  centered: {
    alignItems: "center",
  },
  forgotPassword: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 24,
  },
  row: {
    flexDirection: 'column',
    marginTop: 4,
    alignItems: 'center',
  },
  forgot: {
    fontSize: 13,
    color: "red",
  },
  link: {
    fontWeight: 'bold',
  },
  form: {
    alignItems: 'center',
    padding: 0,
    marginLeft: 20,
    marginRight: 120
  },
  deliverable: {
  },
  defaultsave: {
    backgroundColor: 'green',
    width: 300,
    alignItems: "center",
  },
  submitbutton: {
    backgroundColor: 'blue',
    width: 300,
    alignItems: "center",
    marginBottom: 100,
  },
  helperText: {
    marginTop: 8,
    fontStyle: 'italic',
    color: '#555',
  },
  container: {
    flex: 1,
    backgroundColor: 'white',
    padding: 30,
    paddingBottom: 140,
  },
  item: {
    flexDirection: "row",
    backgroundColor: '#d3d3d3',
    padding: 15,
    marginVertical: 4,
    marginHorizontal: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 20,
    paddingLeft: 15,
  },
  quantity: {
    fontSize: 20,
    marginLeft: 'auto'
  },
  switch: {
    marginRight: 20,
  },
  switchContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  forminputs: {
    width: "100%",
    zIndex: 2
  },
  formheading: {
    marginTop: 20,
    fontSize: 30,
  }
})
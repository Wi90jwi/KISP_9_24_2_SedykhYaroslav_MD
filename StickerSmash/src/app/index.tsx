import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Link } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { captureRef } from 'react-native-view-shot';
import domtoimage from 'dom-to-image';

import Button from '@/components/Button';
import CircleButton from '@/components/CircleButton';
import IconButton from '@/components/IconButton';
import PhotoEditor from '@/components/PhotoEditor';
import EmojiPicker from '@/components/EmojiPicker';
import EmojiList from '@/components/EmojiList';
import EmojiSticker from '@/components/EmojiSticker';

export default function Index() {
  const [selectedImage, setSelectedImage] = useState<string | undefined>(undefined);
  const [showAppOptions, setShowAppOptions] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [pickedEmoji, setPickedEmoji] = useState<string | undefined>(undefined);
  const [status, requestPermission] = MediaLibrary.usePermissions();
  const imageRef = useRef<View>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' && status === null) requestPermission();
  }, [status, requestPermission]);

  const pickImageAsync = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 1 });
    if (!result.canceled) { setSelectedImage(result.assets[0].uri); setShowAppOptions(true); }
    else alert('Ты не выбрал изображение.');
  };
  const onReset = () => { setShowAppOptions(false); setPickedEmoji(undefined); setSelectedImage(undefined); };
  const onAddSticker = () => setIsModalVisible(true);
  const onModalClose = () => setIsModalVisible(false);

  const onSaveImageAsync = async () => {
    if (Platform.OS !== 'web') {
      try {
        const localUri = await captureRef(imageRef, { height: 440, quality: 1 });
        await MediaLibrary.saveToLibraryAsync(localUri);
        if (localUri) alert('Сохранено!');
      } catch (e) { console.log(e); }
    } else {
      try {
        const dataUrl = await domtoimage.toJpeg(imageRef.current, { quality: 0.95, width: 340, height: 425 });
        const link = document.createElement('a');
        link.download = 'sticker-smash.jpeg';
        link.href = dataUrl;
        link.click();
      } catch (e) { console.log(e); }
    }
  };

  return (
    <GestureHandlerRootView style={s.root}>
      <ScrollView contentContainerStyle={s.page}>
        <PhotoEditor key={selectedImage ?? 'placeholder'} frameRef={imageRef} selectedImage={selectedImage} onSave={onSaveImageAsync}>
          {pickedEmoji ? <EmojiSticker imageSize={40} stickerSource={pickedEmoji} /> : null}
        </PhotoEditor>
        {showAppOptions ? (
          <View style={s.optionsRow}>
            <IconButton icon="refresh" label="Сброс" onPress={onReset} />
            <CircleButton onPress={onAddSticker} />
            <IconButton icon="save-alt" label="Сохранить" onPress={onSaveImageAsync} />
          </View>
        ) : (
          <View style={s.footer}>
            <Button theme="primary" label="Выбрать фото" onPress={pickImageAsync} />
            <Button label="Использовать это фото" onPress={() => setShowAppOptions(true)} />
          </View>
        )}
        <Link href="/about" style={s.aboutLink}>О приложении</Link>
      </ScrollView>
      <EmojiPicker isVisible={isModalVisible} onClose={onModalClose}>
        <EmojiList onSelect={setPickedEmoji} onCloseModal={onModalClose} />
      </EmojiPicker>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#25292e' },
  page: { alignItems: 'center', paddingTop: 24, paddingBottom: 40, paddingHorizontal: 16 },
  optionsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  footer: { alignItems: 'center', marginTop: 18 },
  aboutLink: { color: '#ffd33d', marginTop: 18, fontSize: 14 },
});
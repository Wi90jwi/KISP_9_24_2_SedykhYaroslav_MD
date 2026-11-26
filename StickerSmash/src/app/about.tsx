import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

export default function AboutScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>StickerSmash — учебный проект по туториалу Expo.</Text>
      <Link href="/" style={styles.link}>← Назад на главную</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#25292e', justifyContent: 'center', alignItems: 'center', padding: 24 },
  text: { color: '#fff', fontSize: 16, textAlign: 'center', marginBottom: 20 },
  link: { color: '#ffd33d', fontSize: 16 },
});
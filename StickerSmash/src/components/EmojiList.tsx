import { useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text } from 'react-native';

type Props = { onSelect: (emoji: string) => void; onCloseModal: () => void };

export default function EmojiList({ onSelect, onCloseModal }: Props) {
  const [emoji] = useState<string[]>(['😍', '🔥', '⭐', '😎', '', '🎉']);

  return (
    <FlatList
      horizontal
      showsHorizontalScrollIndicator={Platform.OS === 'web'}
      data={emoji}
      contentContainerStyle={styles.listContainer}
      renderItem={({ item, index }) => (
        <Pressable key={index} onPress={() => { onSelect(item); onCloseModal(); }}>
          <Text style={styles.emoji}>{item}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContainer: { alignItems: 'center', flexDirection: 'row', paddingHorizontal: 20 },
  emoji: { fontSize: 64, marginRight: 24 },
});
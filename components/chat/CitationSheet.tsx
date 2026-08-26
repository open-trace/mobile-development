import * as WebBrowser from 'expo-web-browser';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { domainFromUrl, iconForKind, labelForKind, searchUrlFor } from '@/lib/chat/citationDisplay';
import type { Citation } from '@/lib/types/api';

interface CitationSheetProps {
  visible: boolean;
  citations: Citation[];
  onClose: () => void;
}

export function CitationSheet({ visible, citations, onClose }: CitationSheetProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close citations" accessibilityRole="button">
        <Pressable style={[styles.sheet, { backgroundColor: colors.paper }]} onPress={(e) => e.stopPropagation()}>
          <Text style={[styles.heading, { color: colors.ink, fontFamily: Fonts.display }]}>Sources</Text>
          <Text style={[styles.subheading, { color: colors.icon }]}>
            {citations.length} {citations.length === 1 ? 'source' : 'sources'} referenced in this answer
          </Text>
          <FlatList
            data={citations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const hasDirectLink = !!item.url;
              const domain = item.url ? domainFromUrl(item.url) : null;
              const targetUrl = item.url ?? searchUrlFor(item.text);
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: colors.paperMuted, borderColor: colors.border },
                    pressed && styles.rowPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    hasDirectLink ? `Open source ${item.id}: ${domain}` : `Search the web for source ${item.id}: ${item.text}`
                  }
                  onPress={() => WebBrowser.openBrowserAsync(targetUrl)}
                >
                  <Badge>{item.id}</Badge>
                  <View style={styles.rowBody}>
                    <View style={styles.kindRow}>
                      <IconSymbol name={iconForKind(item.kind)} size={13} color={colors.icon} />
                      <Text style={[styles.kind, { color: colors.icon }]}>{labelForKind(item.kind)}</Text>
                    </View>
                    <Text style={[styles.text, { color: colors.ink }]}>{item.text}</Text>
                    <View style={styles.linkRow}>
                      <IconSymbol name={hasDirectLink ? 'arrow.up.right' : 'magnifyingglass'} size={13} color={colors.ledger} />
                      <Text style={[styles.link, { color: colors.ledger }]} numberOfLines={1}>
                        {hasDirectLink ? domain : 'Search for this source'}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            }}
            ListEmptyComponent={<Text style={{ color: colors.icon }}>No sources for this message.</Text>}
          />
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Text style={{ color: colors.field, fontWeight: '700', fontSize: 17 }}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    padding: Spacing.lg,
    maxHeight: '75%',
  },
  heading: {
    fontSize: 20,
    marginBottom: 2,
  },
  subheading: {
    fontSize: 13,
    marginBottom: Spacing.md,
  },
  list: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  rowPressed: {
    opacity: 0.7,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  kindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kind: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  link: {
    fontSize: 13,
    flexShrink: 1,
  },
  closeButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
  },
});

import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type ErrorBannerProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 10,
        backgroundColor: colors.dangerSoft,
        borderWidth: 1,
        borderColor: colors.danger,
        marginBottom: 14,
      }}
    >
      <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
      <Text style={{ color: colors.danger, flex: 1, fontSize: 13 }}>{message}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 6,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.danger,
          }}
        >
          <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

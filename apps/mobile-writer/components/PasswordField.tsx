import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type PasswordFieldProps = Omit<TextInputProps, 'secureTextEntry'> & {
  containerStyle?: ViewStyle;
  backgroundColor?: string;
};

export function PasswordField({
  containerStyle,
  backgroundColor = colors.surface,
  style,
  placeholderTextColor = colors.iconMuted,
  ...rest
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <View
      style={[
        {
          height: 50,
          backgroundColor,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 10,
          flexDirection: 'row',
          alignItems: 'center',
        },
        containerStyle,
      ]}
    >
      <TextInput
        {...rest}
        secureTextEntry={!visible}
        placeholderTextColor={placeholderTextColor}
        style={[
          {
            flex: 1,
            height: '100%',
            color: colors.text,
            paddingHorizontal: 14,
          },
          style,
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        onPress={() => setVisible((current) => !current)}
        hitSlop={10}
        style={{ paddingHorizontal: 12, height: '100%', justifyContent: 'center' }}
      >
        <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

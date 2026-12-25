import type { ComponentRef, Ref } from 'react';
import { TextInput as NativeTextInput, type TextInputProps } from 'react-native';

import { fieldStart } from '@/lib/i18n';

/** Every text field in the app is this one, so in Arabic and Urdu they all start on the right. */
export function TextInput({ style, ...rest }: TextInputProps & { ref?: Ref<ComponentRef<typeof NativeTextInput>> }) {
  return <NativeTextInput {...rest} style={[fieldStart(), style]} />;
}

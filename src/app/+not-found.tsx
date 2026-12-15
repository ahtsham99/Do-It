import { Redirect } from 'expo-router';

/** A link to a page that doesn't exist (an old widget or notification) opens Today. */
export default function NotFound() {
  return <Redirect href="/" />;
}

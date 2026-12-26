import { Redirect } from 'expo-router';

/** Expo Router puts a page for developers at this address, which lists the app's files. This opens Today instead. */
export default function Sitemap() {
  return <Redirect href="/" />;
}

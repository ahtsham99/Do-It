import ExpoModulesCore
import UIKit

/**
 Picking a shortcut opens its link, exactly as if it had come from a widget.
 */
public class IconShortcutsAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    guard let link = shortcutItem.userInfo?["link"] as? String, let url = URL(string: link) else {
      completionHandler(false)
      return
    }
    // The app was closed: expo-linking keeps the link, and the app starts on that page.
    _ = ExpoAppDelegateSubscriberManager.application(application, open: url, options: [:])
    // The app was already running: this is how React Native hears of a link (expo-router does the same for Siri and Spotlight).
    NotificationCenter.default.post(name: Notification.Name("RCTOpenURLNotification"), object: self, userInfo: ["url": link])
    completionHandler(true)
  }
}

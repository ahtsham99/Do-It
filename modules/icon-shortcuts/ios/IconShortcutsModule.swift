import ExpoModulesCore
import UIKit

struct IconShortcut: Record {
  @Field var id: String = ""
  @Field var title: String = ""
  @Field var subtitle: String?
  /// An SF Symbol.
  @Field var symbol: String = ""
  /// The page of the app it opens.
  @Field var link: String = ""
}

/**
 The menu you get by holding the Do It icon on the Home Screen. iPhone keeps
 the last list it was given, also while the app is closed.
 */
public class IconShortcutsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("IconShortcuts")

    AsyncFunction("set") { (shortcuts: [IconShortcut]) in
      UIApplication.shared.shortcutItems = shortcuts.map {
        UIApplicationShortcutItem(
          type: $0.id,
          localizedTitle: $0.title,
          localizedSubtitle: $0.subtitle,
          icon: UIApplicationShortcutIcon(systemImageName: $0.symbol),
          userInfo: ["link": $0.link as NSString]
        )
      }
    }.runOnQueue(.main)
  }
}

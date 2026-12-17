import ExpoModulesCore
import UIKit

/**
 iOS's colour picker (the one SwiftUI's ColorPicker opens) is a half-height
 sheet that leaves the app behind it usable, so a tap on the app doesn't close
 it. This lets Do It close it when you tap anywhere else, keeping the colour
 you picked (the picker reports every change as you make it).
 */
public class ColorPickerDismissModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ColorPickerDismiss")

    // True when a colour picker was open and is now closing.
    AsyncFunction("dismiss") { () -> Bool in
      return ColorPickerDismissModule.dismissOpenPicker()
    }.runOnQueue(.main)
  }

  private static func dismissOpenPicker() -> Bool {
    for scene in UIApplication.shared.connectedScenes {
      guard let windowScene = scene as? UIWindowScene else { continue }
      for window in windowScene.windows {
        var controller = window.rootViewController
        while let current = controller {
          if current is UIColorPickerViewController {
            if !current.isBeingDismissed {
              current.dismiss(animated: true)
            }
            return true
          }
          controller = current.presentedViewController
        }
      }
    }
    return false
  }
}

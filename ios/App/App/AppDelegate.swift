import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?
    private var privacyOverlay: UIView?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Cover the UI before the OS captures a snapshot for the app switcher,
        // preventing wallet secrets from appearing in recent-app thumbnails.
        guard let window = window else { return }
        let overlay = UIView(frame: window.bounds)
        overlay.backgroundColor = UIColor.black
        overlay.tag = 0xDEAD
        window.addSubview(overlay)
        privacyOverlay = overlay
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Nothing additional needed — overlay is already in place from
        // applicationWillResignActive.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Nothing additional needed — overlay is removed once active.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Remove the privacy overlay now that the OS snapshot window has passed.
        privacyOverlay?.removeFromSuperview()
        privacyOverlay = nil
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

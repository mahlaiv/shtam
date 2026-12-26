import UIKit
import Capacitor
import AuthenticationServices
import CryptoKit
import Security

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = ShtamViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Екран гри з власним плагіном хмари
class ShtamViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ShtamCloud())
    }
}

/// Хмара на iPhone та iPad.
/// iCloud: вхід уже зроблено в налаштуваннях системи, прогрес лежить у сховищі ключів iCloud цього гравця.
/// Google Диск: вхід у системному вікні (OAuth з PKCE), доступ лише до прихованої теки гри; ключ лежить у Keychain.
@objc(ShtamCloud)
class ShtamCloud: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    let identifier = "ShtamCloud"
    let jsName = "ShtamCloud"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "put", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "googleToken", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "googleOff", returnType: CAPPluginReturnPromise),
    ]
    private let store = NSUbiquitousKeyValueStore.default
    private let key = "progress"
    private var session: ASWebAuthenticationSession?

    @objc func info(_ call: CAPPluginCall) {
        // без iCloud у збірці чи без входу synchronize() повертає false
        call.resolve(["k": "icloud", "ok": store.synchronize() && FileManager.default.ubiquityIdentityToken != nil, "google": false])
    }

    @objc func get(_ call: CAPPluginCall) {
        store.synchronize()
        if let d = store.data(forKey: key), let s = String(data: d, encoding: .utf8) { call.resolve(["data": s]) } else { call.resolve([:]) }
    }

    @objc func put(_ call: CAPPluginCall) {
        guard let s = call.getString("data"), let d = s.data(using: .utf8), d.count < 900_000 else { call.reject("big"); return }
        store.set(d, forKey: key)
        store.synchronize()
        call.resolve()
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    private func random(_ n: Int) -> String {
        var b = [UInt8](repeating: 0, count: n)
        _ = SecRandomCopyBytes(kSecRandomDefault, n, &b)
        return url64(Data(b))
    }

    private func url64(_ d: Data) -> String {
        return d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    private let item: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "shtam.google", kSecAttrAccount as String: "drive"]

    private func keep(_ t: String?) {
        SecItemDelete(item as CFDictionary)
        guard let d = t?.data(using: .utf8) else { return }
        var q = item
        q[kSecValueData as String] = d
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(q as CFDictionary, nil)
    }

    private func kept() -> String? {
        var q = item
        q[kSecReturnData as String] = true
        var r: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }

    private func exchange(_ p: [String: String], _ done: @escaping ([String: Any]?, Bool) -> Void) {
        var r = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        r.httpMethod = "POST"
        r.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        var c = URLComponents()
        c.queryItems = p.map { URLQueryItem(name: $0.key, value: $0.value) }
        r.httpBody = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B").data(using: .utf8)
        URLSession(configuration: .ephemeral).dataTask(with: r) { d, res, _ in
            let j = d.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            let ok = (res as? HTTPURLResponse)?.statusCode == 200
            done(ok ? j : nil, j?["error"] as? String == "invalid_grant")
        }.resume()
    }

    private func give(_ call: CAPPluginCall, _ j: [String: Any]) {
        if let t = j["refresh_token"] as? String { keep(t) }
        guard let a = j["access_token"] as? String else { call.reject("deny"); return }
        call.resolve(["token": a, "exp": j["expires_in"] as? Int ?? 3000])
    }

    @objc func googleToken(_ call: CAPPluginCall) {
        guard let id = call.getString("clientId"), id.hasSuffix(".apps.googleusercontent.com") else { call.resolve([:]); return }
        let ask = call.getBool("interactive") ?? false
        if let t = kept() {
            exchange(["client_id": id, "grant_type": "refresh_token", "refresh_token": t]) { j, dead in
                if let j = j { self.give(call, j); return }
                if dead { self.keep(nil) }
                if ask && dead { self.signIn(call, id) } else { call.reject("net") }
            }
        } else if ask { signIn(call, id) } else { call.resolve([:]) }
    }

    private func signIn(_ call: CAPPluginCall, _ id: String) {
        let ver = random(48), state = random(24), ch = url64(Data(SHA256.hash(data: Data(ver.utf8))))
        let scheme = id.split(separator: ".").reversed().joined(separator: "."), back = scheme + ":/oauth2redirect"
        var c = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        c.queryItems = ["client_id": id, "redirect_uri": back, "response_type": "code", "scope": "https://www.googleapis.com/auth/drive.appdata", "code_challenge": ch, "code_challenge_method": "S256", "state": state].map { URLQueryItem(name: $0.key, value: $0.value) }
        DispatchQueue.main.async {
            let s = ASWebAuthenticationSession(url: c.url!, callbackURLScheme: scheme) { u, _ in
                self.session = nil
                let q = u.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems } ?? []
                guard q.first(where: { $0.name == "state" })?.value == state, let code = q.first(where: { $0.name == "code" })?.value else { call.reject("deny"); return }
                self.exchange(["client_id": id, "grant_type": "authorization_code", "code": code, "code_verifier": ver, "redirect_uri": back]) { j, _ in
                    if let j = j { self.give(call, j) } else { call.reject("net") }
                }
            }
            s.presentationContextProvider = self
            self.session = s
            s.start()
        }
    }

    @objc func googleOff(_ call: CAPPluginCall) {
        keep(nil)
        call.resolve()
    }
}

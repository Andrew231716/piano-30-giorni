import Capacitor
import Foundation
import HealthKit

final class PulzViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PulzHealthPlugin())
    }
}

// Read-only snapshots are kept in process memory. HealthKit remains the durable source.
@MainActor
final class HealthSync {
    static let shared = HealthSync()
    let store = HKHealthStore()
    let types: [HKSampleType] = [
        HKCategoryType.categoryType(forIdentifier: .sleepAnalysis)!,
        HKQuantityType.quantityType(forIdentifier: .restingHeartRate)!,
        HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN)!,
        HKQuantityType.quantityType(forIdentifier: .respiratoryRate)!,
        HKQuantityType.quantityType(forIdentifier: .oxygenSaturation)!,
        HKQuantityType.quantityType(forIdentifier: .vo2Max)!,
        HKObjectType.workoutType()
    ]
    private var observers: [HKObserverQuery] = []
    private var generation = 0
    private var refreshing = false
    private var callbacks: [() -> Void] = []
    private let preference = "pulz.health.enabled"
    var enabled: Bool { UserDefaults.standard.bool(forKey: preference) }
    var xml = "<HealthData/>"
    var updated = ""
    var issue = ""
    var changed: (() -> Void)?

    func connect() async throws {
        guard HKHealthStore.isHealthDataAvailable() else {
            throw NSError(domain: "PULZ", code: 1, userInfo: [NSLocalizedDescriptionKey: "Salute non disponibile su questo dispositivo."])
        }
        try await store.requestAuthorization(toShare: [], read: Set<HKObjectType>(types))
        UserDefaults.standard.set(true, forKey: preference)
        observe()
        refresh()
    }

    func disconnect() {
        generation += 1
        UserDefaults.standard.removeObject(forKey: preference)
        for query in observers { store.stop(query) }
        observers.removeAll()
        store.disableAllBackgroundDelivery { _, _ in }
        xml = "<HealthData/>"
        updated = ""
        issue = ""
        changed?()
    }

    func observe() {
        guard enabled, observers.isEmpty else { return }
        for type in types {
            let query = HKObserverQuery(sampleType: type, predicate: nil) { _, done, error in
                guard error == nil else { done(); return }
                Task { @MainActor in self.refresh(done) }
            }
            observers.append(query)
            store.execute(query)
            store.enableBackgroundDelivery(for: type, frequency: .hourly) { _, _ in }
        }
    }

    func refresh(_ done: @escaping () -> Void = {}) {
        guard enabled else { done(); return }
        callbacks.append(done)
        guard !refreshing else { return }
        refreshing = true
        Task {
            while !callbacks.isEmpty {
                let pending = callbacks
                callbacks.removeAll()
                let token = generation
                do {
                    if enabled {
                        let snapshot = try await collect()
                        if token == generation {
                            xml = snapshot
                            updated = ISO8601DateFormatter().string(from: Date())
                            issue = ""
                            changed?()
                        }
                    }
                } catch {
                    if token == generation {
                        issue = "Lettura sospesa. Sblocca iPhone e riprova."
                        changed?()
                    }
                }
                for callback in pending { callback() }
            }
            refreshing = false
        }
    }

    private func collect() async throws -> String {
        let now = Date()
        let start = Calendar.current.date(byAdding: .day, value: -90, to: Calendar.current.startOfDay(for: now))!
        let predicate = HKQuery.predicateForSamples(withStart: start, end: now)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = .current
        formatter.dateFormat = "yyyy-MM-dd HH:mm:ss Z"
        var records = ["<HealthData>"]
        for type in types {
            let samples: [HKSample] = try await withCheckedThrowingContinuation { continuation in
                let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
                    if let error = error { continuation.resume(throwing: error) }
                    else { continuation.resume(returning: samples ?? []) }
                }
                store.execute(query)
            }
            for sample in samples {
                let name = sample.sourceRevision.source.name
                    .replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
                    .replacingOccurrences(of: "\"", with: "&quot;")
                let common = "sourceName=\"\(name)\" startDate=\"\(formatter.string(from: sample.startDate))\" endDate=\"\(formatter.string(from: sample.endDate))\""
                if let workout = sample as? HKWorkout {
                    records.append("<Workout \(common) workoutActivityType=\"\(workout.workoutActivityType.rawValue)\"/>")
                } else if let category = sample as? HKCategorySample {
                    // Apple sleep values 1, 3, 4 and 5 are asleep (unspecified, core, deep, REM).
                    if [1, 3, 4, 5].contains(category.value) {
                        let stage = [1: "", 3: "Core", 4: "Deep", 5: "REM"][category.value] ?? ""
                        records.append("<Record \(common) type=\"\(type.identifier)\" value=\"HKCategoryValueSleepAnalysisAsleep\(stage)\"/>")
                    }
                } else if let measurement = sample as? HKQuantitySample {
                    let unit: HKUnit
                    let label: String
                    switch type.identifier {
                    case HKQuantityTypeIdentifier.restingHeartRate.rawValue, HKQuantityTypeIdentifier.respiratoryRate.rawValue:
                        unit = HKUnit.count().unitDivided(by: .minute()); label = "count/min"
                    case HKQuantityTypeIdentifier.oxygenSaturation.rawValue:
                        unit = HKUnit.percent(); label = "%"
                    case HKQuantityTypeIdentifier.vo2Max.rawValue:
                        unit = HKUnit.literUnit(with: .milli).unitDivided(by: HKUnit.minute().unitMultiplied(by: HKUnit.gramUnit(with: .kilo))); label = "mL/min·kg"
                    default:
                        unit = HKUnit.secondUnit(with: .milli); label = "ms"
                    }
                    records.append("<Record \(common) type=\"\(type.identifier)\" value=\"\(measurement.quantity.doubleValue(for: unit))\" unit=\"\(label)\"/>")
                }
            }
        }
        records.append("</HealthData>")
        return records.joined()
    }
}

@objc(PulzHealthPlugin)
final class PulzHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PulzHealthPlugin"
    let jsName = "PulzHealth"
    let pluginMethods: [CAPPluginMethod] = ["connect", "disconnect", "snapshot", "refresh"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    override func load() {
        Task { @MainActor in
            HealthSync.shared.changed = { [weak self] in self?.notifyListeners("updated", data: [:]) }
        }
    }
    @objc func connect(_ call: CAPPluginCall) {
        Task { @MainActor in
            do { try await HealthSync.shared.connect(); call.resolve() }
            catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func disconnect(_ call: CAPPluginCall) {
        Task { @MainActor in HealthSync.shared.disconnect(); call.resolve() }
    }
    @objc func refresh(_ call: CAPPluginCall) {
        Task { @MainActor in HealthSync.shared.refresh { call.resolve() } }
    }
    @objc func snapshot(_ call: CAPPluginCall) {
        Task { @MainActor in
            let sync = HealthSync.shared
            call.resolve(["enabled": sync.enabled, "xml": sync.xml, "updated": sync.updated, "issue": sync.issue])
        }
    }
}

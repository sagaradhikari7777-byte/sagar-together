import SwiftUI

/// One round button at the top of a page, as the web app describes it.
struct TopButton: Identifiable, Equatable {
    let id: String
    let isLeading: Bool
    let symbol: String
    let label: String
    let text: String
    let isEnabled: Bool

    init?(_ value: [String: Any]) {
        guard let id = value["id"] as? String, let symbol = value["symbol"] as? String else { return nil }
        self.id = id
        self.symbol = symbol
        isLeading = value["side"] as? String == "left"
        label = value["label"] as? String ?? ""
        text = value["text"] as? String ?? ""
        isEnabled = value["enabled"] as? Bool ?? true
    }
}

@Observable
final class TopButtonsModel {
    var buttons: [TopButton] = []
    @ObservationIgnored var press: (String) -> Void = { _ in }
    /// Where each button is, so touches between them reach the page.
    @ObservationIgnored var frames: [String: CGRect] = [:]

    func isButton(at point: CGPoint) -> Bool {
        buttons.contains { frames[$0.id]?.insetBy(dx: -4, dy: -4).contains(point) ?? false }
    }
}

/// Back on the left and a page's actions on the right, in Liquid Glass. They stay
/// put while pages slide beneath, and melt from one page's set into the next.
struct GlassTopButtons: View {
    static let height: CGFloat = 44
    let model: TopButtonsModel

    var body: some View {
        GlassGroup(spacing: 8) {
            HStack(spacing: 8) {
                ForEach(model.buttons.filter(\.isLeading)) { button($0) }
                Spacer(minLength: 0)
                ForEach(model.buttons.filter { !$0.isLeading }) { button($0) }
            }
            .padding(.horizontal, 16)
            .frame(height: Self.height)
        }
        .coordinateSpace(.named("top"))
    }

    private func button(_ item: TopButton) -> some View {
        Button { model.press(item.id) } label: {
            HStack(spacing: 6) {
                Image(systemName: item.symbol)
                    .font(.system(size: item.text.isEmpty ? 18 : 16, weight: .semibold))
                    .contentTransition(.symbolEffect(.replace))
                if !item.text.isEmpty { Text(item.text).font(.system(size: 15, weight: .semibold)) }
            }
            .foregroundStyle(.primary)
            .opacity(item.isEnabled ? 1 : 0.45)
            .padding(.horizontal, item.text.isEmpty ? 0 : 15)
            .frame(minWidth: Self.height)
            .frame(height: Self.height)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .disabled(!item.isEnabled)
        .glass(in: .capsule)
        .fixedSize()
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .named("top")) } action: { model.frames[item.id] = $0 }
        .accessibilityLabel(item.label)
        .accessibilityShowsLargeContentViewer { Label(item.label, systemImage: item.symbol) }
        .transition(.opacity)
    }
}

/// Holds the buttons and lets every touch outside them through to the page.
final class TopButtonsHolder: UIView {
    var isButton: (CGPoint) -> Bool = { _ in false }
    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool { isButton(point) }
}

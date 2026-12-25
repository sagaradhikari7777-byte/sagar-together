import SwiftUI

/// The tabs, named as the web app names them.
enum AppTab: String, CaseIterable {
    case home, activity, sheets, household

    var title: String { rawValue.capitalized }
    var symbol: String {
        switch self {
        case .home: "house"
        case .activity: "list.bullet"
        case .sheets: "folder"
        case .household: "person.2"
        }
    }
}

@Observable
final class TabBarModel {
    var tab = AppTab.home
    @ObservationIgnored var select: (AppTab) -> Void = { _ in }
    @ObservationIgnored var add: () -> Void = {}
}

/// The main navigation in Liquid Glass: a pill with the four tabs, and Add beside
/// it. A tap opens a tab; sliding along the pill carries the highlight, and
/// letting go opens the tab beneath it.
struct GlassTabBar: View {
    static let height: CGFloat = 64
    private static let inset: CGFloat = 5

    let model: TabBarModel
    /// Where a sliding finger holds the highlight, measured from its first position.
    @State private var held: CGFloat?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GlassGroup(spacing: 10) {
            HStack(spacing: 10) {
                pill
                Button(action: model.add) {
                    Image(systemName: "plus")
                        .font(.system(size: 25, weight: .medium))
                        .foregroundStyle(.white)
                        .frame(width: Self.height, height: Self.height)
                        .contentShape(.circle)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Add expense")
                .glass(in: .circle, tint: .add)
            }
        }
        .frame(height: Self.height)
    }

    private var pill: some View {
        GeometryReader { space in
            let width = (space.size.width - Self.inset * 2) / CGFloat(AppTab.allCases.count)
            let near = held.map { AppTab.allCases[Int(($0 / width).rounded())] } ?? model.tab
            HStack(spacing: 0) {
                ForEach(AppTab.allCases, id: \.self) { tab in item(tab, isNear: tab == near) }
            }
            .background(alignment: .leading) {
                Capsule()
                    .fill(Color(.systemFill))
                    .frame(width: width)
                    .scaleEffect(held == nil ? 1 : 1.06)
                    .offset(x: held ?? CGFloat(AppTab.allCases.firstIndex(of: model.tab)!) * width)
            }
            .padding(Self.inset)
            .contentShape(.capsule)
            .highPriorityGesture(slide(width: width))
            .animation(reduceMotion ? nil : .spring(duration: 0.4, bounce: 0.2), value: model.tab)
            .animation(reduceMotion ? nil : .spring(duration: 0.3, bounce: 0.2), value: held == nil)
        }
        .glass(in: .capsule)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Main navigation")
    }

    private func item(_ tab: AppTab, isNear: Bool) -> some View {
        Button { model.select(tab) } label: {
            VStack(spacing: 3) {
                Image(systemName: tab.symbol)
                    .symbolVariant(isNear ? .fill : .none)
                    .font(.system(size: 20, weight: .medium))
                    .frame(height: 24)
                Text(tab.title).font(.system(size: 11, weight: .semibold))
            }
            .foregroundStyle(isNear ? Color.chosen : Color.primary)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(tab == model.tab ? .isSelected : [])
        .accessibilityShowsLargeContentViewer { Label(tab.title, systemImage: tab.symbol) }
    }

    private func slide(width: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 8)
            .onChanged { held = clamped($0.location.x, width) }
            .onEnded { end in
                let tab = AppTab.allCases[Int((clamped(end.location.x, width) / width).rounded())]
                held = nil
                if tab != model.tab { model.select(tab) }
            }
    }

    private func clamped(_ x: CGFloat, _ width: CGFloat) -> CGFloat {
        min(max(0, x - Self.inset - width / 2), width * CGFloat(AppTab.allCases.count - 1))
    }
}

// MARK: - Glass

/// Liquid Glass on iOS 26 and later, a blurred material before that, and a solid
/// surface for anyone who asks for less transparency or more contrast.
private struct GlassSurface<S: Shape>: ViewModifier {
    let shape: S
    let tint: Color?
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast

    func body(content: Content) -> some View {
        if reduceTransparency || contrast == .increased {
            content
                .background(tint ?? Color(.secondarySystemGroupedBackground), in: shape)
                .overlay { shape.stroke(Color(.separator), lineWidth: 1) }
        } else if #available(iOS 26, *), !Self.showsFallback {
            content.glassEffect(.regular.tint(tint).interactive(), in: shape)
        } else if let tint {
            content.background(tint, in: shape)
        } else {
            content
                .background(.ultraThinMaterial, in: shape)
                .overlay { shape.stroke(.white.opacity(0.25), lineWidth: 0.5) }
                .shadow(color: .black.opacity(0.14), radius: 14, y: 6)
        }
    }

    /// Pass `-OlderGlass YES` in a debug build to see what iOS 17 to 25 show.
    private static var showsFallback: Bool {
        #if DEBUG
        UserDefaults.standard.bool(forKey: "OlderGlass")
        #else
        false
        #endif
    }
}

/// Lets neighbouring glass blend and be drawn together where iOS supports it.
private struct GlassGroup<Content: View>: View {
    let spacing: CGFloat
    @ViewBuilder let content: Content

    var body: some View {
        if #available(iOS 26, *) { GlassEffectContainer(spacing: spacing) { content } } else { content }
    }
}

private extension View {
    /// Apply after everything that sets the view's size and padding.
    func glass(in shape: some Shape, tint: Color? = nil) -> some View { modifier(GlassSurface(shape: shape, tint: tint)) }
}

/// The web app's own blues, so both halves of the app match.
private extension Color {
    static let add = Color(light: 0x007AFF, dark: 0x0A84FF)
    static let chosen = Color(light: 0x0052B3, dark: 0x7DBDFF)

    init(light: UInt32, dark: UInt32) {
        self.init(uiColor: UIColor { traits in
            let hex = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
        })
    }
}
